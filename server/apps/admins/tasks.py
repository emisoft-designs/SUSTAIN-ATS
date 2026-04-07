"""
server/apps/admin_app/tasks.py

Celery tasks for admin operations.
"""
import logging
from celery import shared_task
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone

logger = logging.getLogger('apps.admin_app')


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def deliver_admin_email(self, log_id: str):
    """Deliver a single queued admin email."""
    from .models import AdminEmailLog

    try:
        log = AdminEmailLog.objects.get(id=log_id)
        if log.status == AdminEmailLog.Status.SENT:
            return  # already delivered

        msg = EmailMultiAlternatives(
            subject=log.subject,
            body=log.body_text or 'Please view this email in an HTML-capable client.',
            to=[log.recipient_email],
        )
        msg.attach_alternative(log.body_html, 'text/html')
        msg.send(fail_silently=False)

        log.status  = AdminEmailLog.Status.SENT
        log.sent_at = timezone.now()
        log.save(update_fields=['status', 'sent_at'])
        logger.info(f"Admin email {log_id} delivered to {log.recipient_email}")

    except AdminEmailLog.DoesNotExist:
        logger.error(f"AdminEmailLog {log_id} not found.")
    except Exception as exc:
        logger.error(f"Email delivery failed for {log_id}: {exc}", exc_info=True)
        try:
            log = AdminEmailLog.objects.get(id=log_id)
            log.status        = AdminEmailLog.Status.FAILED
            log.error_message = str(exc)
            log.save(update_fields=['status', 'error_message'])
        except Exception:
            pass
        self.retry(exc=exc)


@shared_task(bind=True, max_retries=3)
def deliver_bulk_email(self, bulk_send_id: str):
    """Deliver all queued emails for a bulk send."""
    from .models import AdminEmailLog

    logs = AdminEmailLog.objects.filter(
        bulk_send_id=bulk_send_id,
        status=AdminEmailLog.Status.QUEUED,
    )
    total = logs.count()
    sent  = 0

    for log in logs:
        try:
            msg = EmailMultiAlternatives(
                subject=log.subject,
                body=log.body_text or '',
                to=[log.recipient_email],
            )
            msg.attach_alternative(log.body_html, 'text/html')
            msg.send(fail_silently=False)

            log.status  = AdminEmailLog.Status.SENT
            log.sent_at = timezone.now()
            log.save(update_fields=['status', 'sent_at'])
            sent += 1
        except Exception as exc:
            log.status        = AdminEmailLog.Status.FAILED
            log.error_message = str(exc)
            log.save(update_fields=['status', 'error_message'])
            logger.warning(f"Bulk email failed for {log.recipient_email}: {exc}")

    logger.info(f"Bulk send {bulk_send_id}: {sent}/{total} delivered.")