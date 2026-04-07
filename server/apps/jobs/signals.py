"""
apps/jobs/signals.py
"""
import logging
from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import JobPost

logger = logging.getLogger('apps.jobs')


@receiver(post_save, sender=JobPost)
def trigger_job_embedding(sender, instance, created, **kwargs):
    """Queue embedding generation and match computation on job save."""
    try:
        from apps.matching.tasks import generate_job_embedding
        generate_job_embedding.delay(str(instance.id))
        if created:
            logger.info(f"[Signal] New JobPost {instance.id} — embedding queued.")
        else:
            logger.debug(f"[Signal] JobPost {instance.id} updated — embedding re-queued.")
    except Exception as exc:
        logger.error(f"[Signal] Failed to queue embedding for JobPost {instance.id}: {exc}")