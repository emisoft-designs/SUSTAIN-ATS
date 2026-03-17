"""
apps/users/tasks.py — Celery tasks for user account lifecycle management
"""
import logging
from celery import shared_task
from django.utils import timezone

logger = logging.getLogger('apps.users')


@shared_task(name='apps.users.tasks.cleanup_pending_deletions', bind=True, max_retries=3)
def cleanup_pending_deletions(self):
    """
    Scheduled daily task: find all accounts whose 30-day grace period has expired
    and execute the permanent anonymisation.

    Called by Celery Beat (see config/celery_beat_schedule.py).
    Safe to re-run — accounts that have already been executed
    (is_pending_deletion=False, deletion_executed_at set) are skipped.
    """
    from django.contrib.auth import get_user_model
    from .services import AccountDeletionService

    User = get_user_model()
    now  = timezone.now()

    # Only target accounts whose grace period has elapsed
    due_for_deletion = User.objects.filter(
        is_pending_deletion=True,
        deletion_scheduled_at__lte=now,
    )

    count = due_for_deletion.count()
    if not count:
        logger.info("cleanup_pending_deletions: no accounts due for deletion.")
        return

    logger.info(f"cleanup_pending_deletions: processing {count} account(s).")
    success = 0
    failed  = 0

    for user in due_for_deletion.iterator():
        try:
            AccountDeletionService.execute_deletion(user)
            success += 1
        except Exception as exc:
            failed += 1
            logger.error(
                f"cleanup_pending_deletions: failed for user {user.id}: {exc}",
                exc_info=True,
            )

    logger.info(
        f"cleanup_pending_deletions: completed — success={success}, failed={failed}."
    )
