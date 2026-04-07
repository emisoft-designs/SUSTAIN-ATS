"""
apps/assistant/tasks.py

Celery tasks for the assistant app.

  embed_knowledge_document
    Triggered on document activation.  Runs the full RAG ingestion pipeline:
    fetch → parse → chunk → embed → store in pgvector.

  prune_visitor_sessions
    Scheduled task (Celery beat).  Deletes expired visitor sessions and their
    messages.  Auth-user sessions are never deleted here — only ended on
    sign-out.

  end_auth_session
    Called explicitly from the sign-out view.  Marks the session as ended,
    sends a SESSION_ENDED notification to the user, and soft-deletes visitor
    messages.
"""
import logging
from celery import shared_task
from django.utils import timezone
from datetime import timedelta

logger = logging.getLogger("apps.assistant")

# Visitor sessions older than this are pruned (hours)
SESSION_VISITOR_TTL_HOURS = 4


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def embed_knowledge_document(self, doc_id: str):
    """
    Full ingestion pipeline for a KnowledgeDocument.
    Retried up to 3 times on failure (exponential backoff handled by Celery).
    """
    try:
        from .knowledge import KnowledgeService
        KnowledgeService.ingest_document(doc_id)
        logger.info(f"embed_knowledge_document: completed for doc {doc_id}")
    except Exception as exc:
        logger.error(f"embed_knowledge_document: failed for doc {doc_id}: {exc}")
        raise self.retry(exc=exc)


@shared_task
def prune_visitor_sessions():
    """
    Deletes visitor session rows (and their messages) that have exceeded
    SESSION_VISITOR_TTL_HOURS without activity.

    Run on Celery beat schedule — suggested: every 30 minutes.

    Beat config example (settings.py):
        from celery.schedules import crontab
        CELERY_BEAT_SCHEDULE = {
            "prune-visitor-sessions": {
                "task": "apps.assistant.tasks.prune_visitor_sessions",
                "schedule": crontab(minute="*/30"),
            },
        }
    """
    from .models import AssistantSession

    cutoff = timezone.now() - timedelta(hours=SESSION_VISITOR_TTL_HOURS)

    expired_qs = AssistantSession.objects.filter(
        user__isnull=True,          # visitors only
        is_active=True,
        updated_at__lt=cutoff,
    )
    count = expired_qs.count()
    # CASCADE deletes AssistantMessage rows automatically
    expired_qs.delete()

    logger.info(f"prune_visitor_sessions: deleted {count} expired visitor session(s).")
    return count


@shared_task
def end_auth_session(session_id: str, user_id: str):
    """
    Called from the sign-out view to explicitly end an authenticated session.

    1. Sets ended_at + is_active=False on the AssistantSession.
    2. Sends a SESSION_ENDED in-app notification to the user.

    This is a lightweight task — fire-and-forget from the sign-out endpoint.
    """
    from .models import AssistantSession

    try:
        session = AssistantSession.objects.filter(
            session_id=session_id,
            user_id=user_id,
            is_active=True,
        ).first()

        if not session:
            logger.debug(f"end_auth_session: session {session_id} not found or already ended.")
            return

        session.is_active = False
        session.ended_at  = timezone.now()
        session.save(update_fields=["is_active", "ended_at", "updated_at"])

        # Notify the user that their assistant session has ended
        _send_session_ended_notification(user_id, session)

        logger.info(f"end_auth_session: ended session {session_id} for user {user_id}.")

    except Exception as exc:
        logger.error(f"end_auth_session: error for session {session_id}: {exc}", exc_info=True)


def _send_session_ended_notification(user_id: str, session):
    """Send a lightweight in-app notification informing the user their session ended."""
    try:
        from apps.notifications.services import NotificationService
        NotificationService.send(
            user_id=user_id,
            notification_type="admin_message",
            title="Your assistant session has ended",
            message=(
                "Your AI assistant session has been closed as part of your sign-out. "
                "Sign in again to start a new session and access your conversation history."
            ),
            data={
                "session_id":    str(session.session_id),
                "message_count": session.message_count,
            },
            priority="low",
        )
    except Exception as exc:
        logger.warning(f"_send_session_ended_notification: failed: {exc}")