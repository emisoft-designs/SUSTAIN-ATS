"""
server/apps/notifications/models.py

Notification system models:
  - Notification        : persisted notification record per user
  - NotificationPreference : per-user channel preferences
  - NotificationTemplate   : reusable notification content templates
  - PushSubscription       : Web Push API subscriptions (browser push)
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class Notification(models.Model):
    """
    A single notification sent to a user.
    Delivered via WebSocket (real-time) and persisted here for the inbox.
    """
    class Type(models.TextChoices):
        # System
        SYSTEM_NOTICE       = 'system_notice',       'System Notice'
        ACCOUNT_CREATED     = 'account_created',     'Account Created'
        ROLE_CHANGED        = 'role_changed',         'Role Changed'

        # Application pipeline
        APPLICATION_RECEIVED  = 'application_received',  'Application Received'
        STAGE_ADVANCED        = 'stage_advanced',         'Stage Advanced'
        APPLICATION_REJECTED  = 'application_rejected',   'Application Rejected'
        OFFER_EXTENDED        = 'offer_extended',          'Offer Extended'
        APPLICATION_HIRED     = 'application_hired',       'Hired'
        APPLICATION_WITHDRAWN = 'application_withdrawn',   'Application Withdrawn'

        # Matching
        NEW_JOB_MATCH         = 'new_job_match',       'New Job Match'
        MATCH_SCORE_UPDATED   = 'match_score_updated', 'Match Score Updated'

        # Interviews
        INTERVIEW_SCHEDULED   = 'interview_scheduled',  'Interview Scheduled'
        INTERVIEW_REMINDER    = 'interview_reminder',   'Interview Reminder'
        INTERVIEW_COMPLETED   = 'interview_completed',  'Interview Completed'
        SLOT_SELECTED         = 'slot_selected',        'Interview Slot Selected'
        RESCHEDULE_REQUESTED  = 'reschedule_requested', 'Reschedule Requested'
        RESCHEDULE_APPROVED   = 'reschedule_approved',  'Reschedule Approved'
        RESCHEDULE_REJECTED   = 'reschedule_rejected',  'Reschedule Rejected'
        ASSESSMENT_DUE        = 'assessment_due',       'Assessment Due'
        ASSESSMENT_SUBMITTED  = 'assessment_submitted', 'Assessment Submitted'
        ASSESSMENT_GRADED     = 'assessment_graded',    'Assessment Graded'

        # Recruiter
        RECRUITER_DECISION    = 'recruiter_decision',   'Recruiter Decision'
        NEW_APPLICATION       = 'new_application',      'New Application'
        CANDIDATE_RECOMMENDED = 'candidate_recommended','Candidate Recommended'

        # Chat
        NEW_CHAT_MESSAGE      = 'new_chat_message',     'New Chat Message'
        ADMIN_MESSAGE         = 'admin_message',        'Admin Message'

        # Onboarding
        ONBOARDING_INITIATED  = 'onboarding_initiated', 'Onboarding Initiated'
        ONBOARDING_TASK_ASSIGNED = 'onboarding_task_assigned', 'Onboarding Task Assigned'
        ONBOARDING_TASK_COMPLETED = 'onboarding_task_completed', 'Task Completed'

        # Jobs
        NEW_JOB_POSTED        = 'new_job_posted',       'New Job Posted'
        JOB_DEADLINE_SOON     = 'job_deadline_soon',    'Job Deadline Approaching'
        JOB_UNPUBLISHED       = 'job_unpublished',      'Job Unpublished'

        # Analytics / Reports
        BOARD_REPORT_READY    = 'board_report_ready',   'Board Report Ready'

    class Priority(models.TextChoices):
        LOW    = 'low',    'Low'
        NORMAL = 'normal', 'Normal'
        HIGH   = 'high',   'High'
        URGENT = 'urgent', 'Urgent'

    id                  = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recipient           = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='notifications', db_index=True
    )
    notification_type   = models.CharField(max_length=50, choices=Type.choices, db_index=True)
    title               = models.CharField(max_length=255)
    message             = models.TextField()
    data                = models.JSONField(default=dict, blank=True)  # arbitrary context payload
    priority            = models.CharField(
        max_length=10, choices=Priority.choices, default=Priority.NORMAL
    )
    read                = models.BooleanField(default=False, db_index=True)
    read_at             = models.DateTimeField(null=True, blank=True)
    sent_via_ws         = models.BooleanField(default=False)   # delivered over WebSocket
    sent_via_email      = models.BooleanField(default=False)
    sent_via_push       = models.BooleanField(default=False)
    actor               = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='triggered_notifications',
    )
    created_at          = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']
        indexes  = [
            models.Index(fields=['recipient', 'read', '-created_at']),
            models.Index(fields=['recipient', 'notification_type']),
        ]

    def __str__(self):
        return f"[{self.notification_type}] → {self.recipient} | {self.title}"

    def mark_read(self):
        from django.utils import timezone
        if not self.read:
            self.read    = True
            self.read_at = timezone.now()
            self.save(update_fields=['read', 'read_at'])


class NotificationPreference(models.Model):
    """Per-user notification delivery preferences per notification type."""

    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user        = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name='notification_preferences'
    )
    # Global toggles
    email_enabled   = models.BooleanField(default=True)
    push_enabled    = models.BooleanField(default=True)
    in_app_enabled  = models.BooleanField(default=True)

    # Per-type overrides — stored as JSON map
    # e.g. {"interview_reminder": {"email": true, "push": true, "in_app": true}}
    type_preferences = models.JSONField(default=dict, blank=True)

    # Email digest option
    email_digest    = models.BooleanField(default=False)   # batch into daily digest
    digest_time     = models.TimeField(null=True, blank=True)  # preferred digest time

    updated_at      = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'notification_preferences'

    def __str__(self):
        return f"NotifPrefs({self.user.email})"

    def should_send(self, notification_type: str, channel: str) -> bool:
        """
        Determine if a notification should be delivered via a given channel.
        channel: 'email' | 'push' | 'in_app'
        """
        global_toggle = getattr(self, f'{channel}_enabled', True)
        if not global_toggle:
            return False
        overrides = self.type_preferences.get(notification_type, {})
        return overrides.get(channel, True)


class NotificationTemplate(models.Model):
    """Reusable notification content templates."""

    id               = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    notification_type = models.CharField(
        max_length=50,
        choices=Notification.Type.choices,
        unique=True,
    )
    title_template   = models.CharField(max_length=255)  # Django template syntax
    message_template = models.TextField()
    email_subject    = models.CharField(max_length=500, blank=True)
    email_body_html  = models.TextField(blank=True)
    is_active        = models.BooleanField(default=True)
    updated_at       = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'notification_templates'

    def __str__(self):
        return f"NotifTemplate({self.notification_type})"


class PushSubscription(models.Model):
    """Web Push API subscriptions for browser push notifications."""

    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user        = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='push_subscriptions'
    )
    endpoint    = models.TextField(unique=True)
    p256dh      = models.TextField()
    auth        = models.TextField()
    user_agent  = models.TextField(blank=True)
    is_active   = models.BooleanField(default=True)
    created_at  = models.DateTimeField(auto_now_add=True)
    last_used   = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'push_subscriptions'
        ordering = ['-created_at']

    def __str__(self):
        return f"PushSub({self.user.email})"