"""
server/apps/admin_app/models.py

Admin-specific models:
  - AdminProfile         : extended profile for admin/super_admin users
  - AdminEmailTemplate   : reusable email templates for bulk/targeted sends
  - AdminEmailLog        : immutable record of every admin-sent email
  - AdminChatMessage     : in-app messages from admin to any user
  - AdminNote            : internal notes on any resource (user, job, application)
  - SystemConfiguration  : key-value store for runtime platform settings
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class AdminProfile(models.Model):
    """Extended profile for users with admin roles."""

    class PermissionLevel(models.TextChoices):
        MANAGER     = 'manager',     'Manager'          # admin
        SUPER       = 'super',       'Super Admin'      # super_admin

    id               = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user             = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name='admin_profile'
    )
    permission_level = models.CharField(
        max_length=20, choices=PermissionLevel.choices, default=PermissionLevel.MANAGER
    )
    department       = models.CharField(max_length=100, blank=True)
    can_manage_users    = models.BooleanField(default=True)
    can_manage_jobs     = models.BooleanField(default=True)
    can_send_emails     = models.BooleanField(default=True)
    can_view_analytics  = models.BooleanField(default=True)
    can_manage_system   = models.BooleanField(default=False)  # super_admin only
    created_at       = models.DateTimeField(auto_now_add=True)
    updated_at       = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'admin_profiles'

    def __str__(self):
        return f"AdminProfile({self.user.email})"


class AdminEmailTemplate(models.Model):
    """Reusable email templates for targeted or bulk sends."""

    class Category(models.TextChoices):
        GENERAL        = 'general',        'General'
        ONBOARDING     = 'onboarding',     'Onboarding'
        REJECTION      = 'rejection',      'Rejection'
        OFFER          = 'offer',          'Offer'
        INTERVIEW      = 'interview',      'Interview'
        SYSTEM_NOTICE  = 'system_notice',  'System Notice'
        CUSTOM         = 'custom',         'Custom'

    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name        = models.CharField(max_length=255, unique=True)
    category    = models.CharField(
        max_length=20, choices=Category.choices, default=Category.GENERAL
    )
    subject     = models.CharField(max_length=500)
    body_html   = models.TextField()              # Jinja2 / Django template syntax
    body_text   = models.TextField(blank=True)    # Plain-text fallback
    # Available template variables: {{first_name}}, {{email}}, {{role}}, {{job_title}}, etc.
    variables   = models.JSONField(default=list, blank=True)
    is_active   = models.BooleanField(default=True)
    created_by  = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name='email_templates'
    )
    created_at  = models.DateTimeField(auto_now_add=True)
    updated_at  = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'admin_email_templates'
        ordering = ['name']

    def __str__(self):
        return self.name


class AdminEmailLog(models.Model):
    """Immutable log of every email sent via admin panel."""

    class Status(models.TextChoices):
        QUEUED  = 'queued',  'Queued'
        SENT    = 'sent',    'Sent'
        FAILED  = 'failed',  'Failed'
        BOUNCED = 'bounced', 'Bounced'

    id           = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sent_by      = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name='sent_admin_emails'
    )
    template     = models.ForeignKey(
        AdminEmailTemplate, on_delete=models.SET_NULL, null=True, blank=True
    )
    # Recipients — either individual or bulk
    recipient    = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='received_admin_emails'
    )
    recipient_email = models.EmailField()           # snapshot in case user is deleted
    recipient_role  = models.CharField(max_length=20, blank=True)  # snapshot

    subject         = models.CharField(max_length=500)
    body_html       = models.TextField()
    body_text       = models.TextField(blank=True)
    status          = models.CharField(max_length=20, choices=Status.choices, default=Status.QUEUED)
    error_message   = models.TextField(blank=True)

    # Bulk send metadata
    bulk_send_id    = models.UUIDField(null=True, blank=True, db_index=True)
    sent_at         = models.DateTimeField(null=True, blank=True)
    created_at      = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'admin_email_logs'
        ordering = ['-created_at']
        indexes  = [
            models.Index(fields=['recipient_email', '-created_at']),
            models.Index(fields=['status', '-created_at']),
            models.Index(fields=['bulk_send_id']),
        ]

    def __str__(self):
        return f"Email to {self.recipient_email} [{self.status}]"


class AdminChatMessage(models.Model):
    """
    In-app direct messages sent by admin/super_admin to any user.
    These appear in the recipient's in-app notification / chat inbox.
    Uses the existing ChatRoom where possible; falls back to a system room.
    """
    class Priority(models.TextChoices):
        NORMAL  = 'normal',  'Normal'
        HIGH    = 'high',    'High'
        URGENT  = 'urgent',  'Urgent'

    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sender      = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name='admin_sent_chats'
    )
    recipient   = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='admin_received_chats'
    )
    subject     = models.CharField(max_length=255, blank=True)
    content     = models.TextField()
    priority    = models.CharField(
        max_length=10, choices=Priority.choices, default=Priority.NORMAL
    )
    read        = models.BooleanField(default=False)
    read_at     = models.DateTimeField(null=True, blank=True)
    # Link to an existing chat room if available
    chat_room   = models.ForeignKey(
        'chats.ChatRoom', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='admin_messages'
    )
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'admin_chat_messages'
        ordering = ['-created_at']

    def __str__(self):
        return f"AdminChat: {self.sender} → {self.recipient} [{self.priority}]"


class AdminNote(models.Model):
    """Internal admin notes attached to any resource."""

    class ResourceType(models.TextChoices):
        USER        = 'user',        'User'
        JOB         = 'job',         'Job'
        APPLICATION = 'application', 'Application'
        INTERVIEW   = 'interview',   'Interview'
        CANDIDATE   = 'candidate',   'Candidate'

    id            = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    author        = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name='admin_notes'
    )
    resource_type = models.CharField(max_length=20, choices=ResourceType.choices)
    resource_id   = models.CharField(max_length=100)
    content       = models.TextField()
    is_pinned     = models.BooleanField(default=False)
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'admin_notes'
        ordering = ['-is_pinned', '-created_at']
        indexes  = [
            models.Index(fields=['resource_type', 'resource_id']),
        ]

    def __str__(self):
        return f"Note on {self.resource_type}:{self.resource_id} by {self.author}"


class SystemConfiguration(models.Model):
    """
    Runtime key-value configuration store.
    Allows admins to change platform settings without a deploy.
    """
    class ValueType(models.TextChoices):
        STRING  = 'string',  'String'
        INTEGER = 'integer', 'Integer'
        BOOLEAN = 'boolean', 'Boolean'
        JSON    = 'json',    'JSON'

    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    key         = models.CharField(max_length=100, unique=True, db_index=True)
    value       = models.TextField()
    value_type  = models.CharField(
        max_length=10, choices=ValueType.choices, default=ValueType.STRING
    )
    description = models.TextField(blank=True)
    is_secret   = models.BooleanField(default=False)    # redact from API responses
    updated_by  = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name='config_changes'
    )
    created_at  = models.DateTimeField(auto_now_add=True)
    updated_at  = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'system_configurations'
        ordering = ['key']

    def __str__(self):
        return f"Config[{self.key}]"

    def get_typed_value(self):
        import json
        if self.value_type == self.ValueType.INTEGER:
            return int(self.value)
        if self.value_type == self.ValueType.BOOLEAN:
            return self.value.lower() in ('true', '1', 'yes')
        if self.value_type == self.ValueType.JSON:
            return json.loads(self.value)
        return self.value