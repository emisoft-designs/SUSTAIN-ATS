"""
apps/users/tasks.py — Celery tasks for user account lifecycle management
"""
import logging
import secrets
import string

from celery import shared_task
from django.utils import timezone

logger = logging.getLogger('apps.users')


@shared_task(
    name='apps.users.tasks.provision_supabase_user',
    bind=True,
    max_retries=5,
    default_retry_delay=10,         # seconds between retries (Celery doubles with backoff)
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=120,
    retry_jitter=True,
    acks_late=True,                 # re-queue if worker crashes mid-task
)
def provision_supabase_user(self, user_id: str, password: str | None, is_verified: bool):
    """
    Asynchronously provision a Supabase Auth user for a newly created Django Account.

    Offloaded from the post_save signal so that the HTTP call to Supabase
    does not block the web request thread during registration.

    Retries automatically on any exception (network timeouts, rate limits, etc.)
    with exponential backoff up to 5 attempts.

    On persistent failure the task is logged as an error — the Django account
    exists without a supabase_uid and can be repaired via the admin panel or
    by calling _create_supabase_auth() manually.
    """
    from django.contrib.auth import get_user_model
    from .supabase_client import get_supabase_client, get_supabase_admin_client

    User = get_user_model()

    try:
        user = User.objects.only(
            "id", "email", "first_name", "last_name", "role",
            "is_verified", "supabase_uid",
        ).get(id=user_id)
    except User.DoesNotExist:
        logger.error("provision_supabase_user_no_django_user", extra={"user_id": user_id})
        return  # Nothing to provision — don't retry

    # Skip if a previous attempt already set the uid (task ran twice / retry race)
    if user.supabase_uid:
        logger.info("provision_supabase_user_already_provisioned", extra={
            "user_id": user_id, "supabase_uid": str(user.supabase_uid),
        })
        return

    # Resolve the password: use the one forwarded from the signal, or generate a
    # cryptographically strong random one.  The account can always be accessed
    # via the password-reset email flow if no password was forwarded.
    if not password:
        alphabet = string.ascii_letters + string.digits + string.punctuation
        password = ''.join(secrets.choice(alphabet) for _ in range(24))

    if is_verified:
        admin_client = get_supabase_admin_client()
        response = admin_client.auth.admin.create_user({
            "email":         user.email,
            "password":      password,
            "email_confirm": True,
            "user_metadata": {
                "first_name": user.first_name,
                "last_name":  user.last_name,
                "role":       user.role,
            },
        })
    else:
        supabase = get_supabase_client()
        response = supabase.auth.sign_up({
            "email":    user.email,
            "password": password,
            "options": {
                "data": {
                    "first_name": user.first_name,
                    "last_name":  user.last_name,
                    "role":       user.role,
                }
            },
        })

    if not response.user:
        raise ValueError("Supabase returned no user object.")

    supabase_uid = str(response.user.id)
    User.objects.filter(pk=user.pk).update(supabase_uid=supabase_uid)

    logger.info("supabase_user_provisioned_async", extra={
        "user_id":      user_id,
        "supabase_uid": supabase_uid,
        "is_verified":  is_verified,
    })


@shared_task(
    name='apps.users.tasks.cleanup_pending_deletions',
    bind=True,
    max_retries=3,
    autoretry_for=(Exception,),
    retry_backoff=True,
    acks_late=True,
)
def cleanup_pending_deletions(self):
    """
    Scheduled daily task: find all accounts whose 30-day grace period has expired
    and execute the permanent anonymisation.

    Called by Celery Beat (see config/celery_beat_schedule.py).
    Safe to re-run — accounts already executed (is_pending_deletion=False,
    deletion_executed_at set) are skipped by the queryset filter.
    """
    from django.contrib.auth import get_user_model
    from .services import AccountDeletionService

    User = get_user_model()
    now  = timezone.now()

    due_for_deletion = User.objects.filter(
        is_pending_deletion=True,
        deletion_scheduled_at__lte=now,
    )

    # Use exists() for the early-exit check — no COUNT(*) round-trip needed
    if not due_for_deletion.exists():
        logger.info("cleanup_pending_deletions_none_due")
        return

    success = 0
    failed  = 0

    # chunk_size keeps memory flat for large deletion batches
    for user in due_for_deletion.iterator(chunk_size=100):
        try:
            AccountDeletionService.execute_deletion(user)
            success += 1
        except Exception as exc:
            failed += 1
            logger.error("cleanup_pending_deletions_failed", extra={
                "user_id": str(user.id), "error": str(exc),
            }, exc_info=True)

    logger.info("cleanup_pending_deletions_completed", extra={
        "success": success, "failed": failed,
    })
