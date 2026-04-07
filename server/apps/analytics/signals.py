"""
server/apps/analytics/signals.py

Django signals that automatically write AuditLog entries
whenever important model events occur across the platform.

Wire these up in AppConfig.ready().
"""
import logging
from django.db.models.signals import post_save, post_delete, pre_save
from django.dispatch import receiver
from django.contrib.auth import get_user_model

logger = logging.getLogger('apps.analytics')
User = get_user_model()

def _safe_log(actor, action, category, resource_type, resource_id, details=None):
    """
    Wrap AuditService.log to avoid breaking the main request on failures.
    """
    try:
        from .services import AuditService

        AuditService.log(
            actor=actor,
            action=action,
            category=category,
            resource_type=resource_type,
            resource_id=str(resource_id),
            details=details or {},
        )
    except Exception as exc:
        logger.warning(f"Audit log write failed: {exc}")


# ─── User signals ─────────────────────────────────────────────────────────────

@receiver(pre_save, sender=User)
def track_user_changes_before_save(sender, instance, **kwargs):
    """
    Capture old state for role and active status so the post_save handler
    can detect changes.
    """
    if instance.pk:
        try:
            old = User.objects.get(pk=instance.pk)
            if old.role != instance.role:
                instance._old_role = old.role
            if old.is_active != instance.is_active:
                instance._old_is_active = old.is_active
        except User.DoesNotExist:
            pass


@receiver(post_save, sender=User)
def audit_user_created_or_updated(sender, instance, created, **kwargs):
    """
    Log user creation, role changes, and activation/suspension.
    """
    from apps.analytics.models import AuditLog

    if created:
        _safe_log(
            actor=None,
            action="user.created",
            category=AuditLog.ActionCategory.USER,
            resource_type="User",
            resource_id=instance.pk,
            details={"email": instance.email, "role": instance.role},
        )
        return

    if hasattr(instance, "_old_role"):
        _safe_log(
            actor=None,
            action="user.role_updated",
            category=AuditLog.ActionCategory.USER,
            resource_type="User",
            resource_id=instance.pk,
            details={
                "from": instance._old_role,
                "to": instance.role,
                "email": instance.email,
            },
        )

    if hasattr(instance, "_old_is_active"):
        action = "user.activated" if instance.is_active else "user.suspended"
        _safe_log(
            actor=None,
            action=action,
            category=AuditLog.ActionCategory.USER,
            resource_type="User",
            resource_id=instance.pk,
            details={"email": instance.email, "is_active": instance.is_active},
        )



@receiver(post_delete, sender=User)
def audit_user_deleted(sender, instance, **kwargs):
    """Log when a user is deleted."""
    from apps.analytics.models import AuditLog

    _safe_log(
        actor=None,
        action="user.deleted",
        category=AuditLog.ActionCategory.USER,
        resource_type="User",
        resource_id=instance.pk,
        details={"email": instance.email},
    )


# ─── APPLICATION EVENTS ───────────────────────────────────────────────────────

@receiver(post_save, sender="applications.ApplicationStageLog")
def audit_application_stage_advanced(sender, instance, created, **kwargs):
    """
    Log when an application advances a stage.
    """
    if not created:
        return

    from apps.analytics.models import AuditLog

    _safe_log(
        actor=instance.changed_by,
        action="application.stage_advanced",
        category=AuditLog.ActionCategory.APPLICATION,
        resource_type="Application",
        resource_id=instance.application_id,
        details={
            "from_stage": instance.from_stage,
            "to_stage": instance.to_stage,
            "notes": instance.notes,
        },
    )


@receiver(post_save, sender="applications.RecruiterApproval")
def audit_recruiter_decision(sender, instance, **kwargs):
    """
    Log when a recruiter decision transitions from 'pending' to approved/rejected.
    """
    if instance.decision == "pending":
        return

    from apps.analytics.models import AuditLog

    _safe_log(
        actor=instance.recruiter,
        action=f"application.recruiter_{instance.decision}",
        category=AuditLog.ActionCategory.APPLICATION,
        resource_type="Application",
        resource_id=instance.application_id,
        details={"decision": instance.decision, "notes": instance.notes},
    )


# ─── JOB EVENTS ───────────────────────────────────────────────────────────────

@receiver(post_save, sender="jobs.JobPost")
def audit_job_created_or_updated(sender, instance, created, **kwargs):
    """
    Log job creation or update.
    """
    from apps.analytics.models import AuditLog

    action = "job.created" if created else "job.updated"
    _safe_log(
        actor=instance.recruiter,
        action=action,
        category=AuditLog.ActionCategory.JOB,
        resource_type="JobPost",
        resource_id=instance.pk,
        details={
            "title": instance.title,
            "is_active": instance.is_active,
            "is_published": getattr(instance, "is_published", None),
        },
    )


@receiver(post_delete, sender="jobs.JobPost")
def audit_job_deleted(sender, instance, **kwargs):
    """Log when a job is deleted."""
    from apps.analytics.models import AuditLog

    _safe_log(
        actor=instance.recruiter,
        action="job.deleted",
        category=AuditLog.ActionCategory.JOB,
        resource_type="JobPost",
        resource_id=instance.pk,
        details={"title": instance.title},
    )


# ─── INTERVIEW EVENTS ─────────────────────────────────────────────────────────

@receiver(post_save, sender="interviews.LiveInterview")
def audit_interview_scheduled(sender, instance, created, **kwargs):
    """Log when an interview is scheduled."""
    if not created:
        return

    from apps.analytics.models import AuditLog

    _safe_log(
        actor=None,
        action="interview.scheduled",
        category=AuditLog.ActionCategory.INTERVIEW,
        resource_type="LiveInterview",
        resource_id=instance.pk,
        details={
            "status": instance.status,
            "scheduled_at": str(instance.scheduled_at),
        },
    )


# ─── ONBOARDING EVENTS ─────────────────────────────────────────────────────────

@receiver(post_save, sender="onboarding.OnboardingProcess")
def audit_onboarding_initiated(sender, instance, created, **kwargs):
    """Log onboarding initiation."""
    if not created:
        return

    from apps.analytics.models import AuditLog

    _safe_log(
        actor=None,
        action="onboarding.initiated",
        category=AuditLog.ActionCategory.ONBOARDING,
        resource_type="OnboardingProcess",
        resource_id=instance.pk,
        details={"status": instance.status},
    )


# ─── BOARD REPORT EVENTS ──────────────────────────────────────────────────────

@receiver(post_save, sender="analytics.BoardReport")
def audit_board_report_requested(sender, instance, created, **kwargs):
    """Log when a board report is requested."""
    if not created:
        return

    from apps.analytics.models import AuditLog

    _safe_log(
        actor=instance.requested_by,
        action="analytics.board_report_requested",
        category=AuditLog.ActionCategory.ANALYTICS,
        resource_type="BoardReport",
        resource_id=instance.pk,
        details={"title": instance.title, "period": instance.period},
    )

