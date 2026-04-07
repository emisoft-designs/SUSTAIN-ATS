"""
server/apps/admin_app/serializers.py
"""
from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import (
    AdminProfile, AdminEmailTemplate, AdminEmailLog,
    AdminChatMessage, AdminNote, SystemConfiguration,
)

User = get_user_model()


# ── User serializers (admin views) ────────────────────────────────────────────

class AdminUserListSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model  = User
        fields = [
            'id', 'email', 'full_name', 'first_name', 'last_name',
            'role', 'is_active', 'is_verified', 'department',
            'phone_number', 'avatar_url', 'created_at',
        ]

    def get_full_name(self, obj):
        return obj.get_full_name()


class AdminUserDetailSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model  = User
        fields = [
            'id', 'supabase_uid', 'email', 'full_name',
            'first_name', 'last_name', 'role', 'is_active',
            'is_verified', 'is_staff', 'department', 'phone_number',
            'avatar_url', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'supabase_uid', 'created_at', 'updated_at']

    def get_full_name(self, obj):
        return obj.get_full_name()


class AdminUserCreateSerializer(serializers.Serializer):
    email      = serializers.EmailField()
    first_name = serializers.CharField(max_length=150)
    last_name  = serializers.CharField(max_length=150)
    role       = serializers.ChoiceField(choices=User.Role.choices)
    department = serializers.CharField(max_length=100, required=False, allow_blank=True)
    password   = serializers.CharField(write_only=True, min_length=8)


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = [
            'first_name', 'last_name', 'role', "avatar_url",
            'is_active', 'is_verified', 'department', 'phone_number',
        ]


class AdminRoleChangeSerializer(serializers.Serializer):
    role   = serializers.ChoiceField(choices=User.Role.choices)
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True)


# ── AdminProfile ──────────────────────────────────────────────────────────────

class AdminProfileSerializer(serializers.ModelSerializer):
    user_email = serializers.CharField(source='user.email', read_only=True)
    user_name  = serializers.SerializerMethodField()

    class Meta:
        model  = AdminProfile
        fields = '__all__'

    def get_user_name(self, obj):
        return obj.user.get_full_name()


# ── Email Templates ───────────────────────────────────────────────────────────

class AdminEmailTemplateSerializer(serializers.ModelSerializer):
    created_by_email = serializers.CharField(source='created_by.email', read_only=True, default=None)

    class Meta:
        model  = AdminEmailTemplate
        fields = '__all__'
        read_only_fields = ['id', 'created_by', 'created_at', 'updated_at']


class AdminEmailTemplateLiteSerializer(serializers.ModelSerializer):
    class Meta:
        model  = AdminEmailTemplate
        fields = ['id', 'name', 'category', 'subject', 'variables', 'is_active']


# ── Email Sending ─────────────────────────────────────────────────────────────

class SendEmailSerializer(serializers.Serializer):
    """For single-user targeted email from admin."""
    recipient_id  = serializers.UUIDField(required=False)
    recipient_email = serializers.EmailField(required=False)
    template_id   = serializers.UUIDField(required=False)
    subject       = serializers.CharField(max_length=500, required=False)
    body_html     = serializers.CharField(required=False)
    body_text     = serializers.CharField(required=False, allow_blank=True)
    context       = serializers.DictField(required=False, default=dict)

    def validate(self, data):
        if not data.get('recipient_id') and not data.get('recipient_email'):
            raise serializers.ValidationError(
                "Either 'recipient_id' or 'recipient_email' is required."
            )
        if not data.get('template_id') and not (data.get('subject') and data.get('body_html')):
            raise serializers.ValidationError(
                "Either 'template_id' or both 'subject' and 'body_html' are required."
            )
        return data


class BulkEmailSerializer(serializers.Serializer):
    """Bulk email to a role or list of user IDs."""
    recipient_role   = serializers.ChoiceField(choices=User.Role.choices, required=False)
    recipient_ids    = serializers.ListField(
        child=serializers.UUIDField(), required=False, max_length=500
    )
    template_id      = serializers.UUIDField(required=False)
    subject          = serializers.CharField(max_length=500, required=False)
    body_html        = serializers.CharField(required=False)
    body_text        = serializers.CharField(required=False, allow_blank=True)
    context          = serializers.DictField(required=False, default=dict)

    def validate(self, data):
        if not data.get('recipient_role') and not data.get('recipient_ids'):
            raise serializers.ValidationError(
                "Either 'recipient_role' or 'recipient_ids' is required."
            )
        if not data.get('template_id') and not (data.get('subject') and data.get('body_html')):
            raise serializers.ValidationError(
                "Either 'template_id' or both 'subject' and 'body_html' are required."
            )
        return data


class AdminEmailLogSerializer(serializers.ModelSerializer):
    sent_by_email   = serializers.CharField(source='sent_by.email', read_only=True, default=None)
    template_name   = serializers.CharField(source='template.name', read_only=True, default=None)

    class Meta:
        model  = AdminEmailLog
        fields = '__all__'


# ── Admin Chat ────────────────────────────────────────────────────────────────

class AdminChatMessageSerializer(serializers.ModelSerializer):
    sender_email    = serializers.CharField(source='sender.email', read_only=True, default=None)
    recipient_email = serializers.CharField(source='recipient.email', read_only=True)
    recipient_name  = serializers.SerializerMethodField()

    class Meta:
        model  = AdminChatMessage
        fields = '__all__'
        read_only_fields = ['id', 'sender', 'read', 'read_at', 'created_at']

    def get_recipient_name(self, obj):
        return obj.recipient.get_full_name()


class AdminChatSendSerializer(serializers.Serializer):
    recipient_id = serializers.UUIDField()
    subject      = serializers.CharField(max_length=255, required=False, allow_blank=True)
    content      = serializers.CharField()
    priority     = serializers.ChoiceField(
        choices=AdminChatMessage.Priority.choices,
        default=AdminChatMessage.Priority.NORMAL,
    )


# ── Admin Notes ───────────────────────────────────────────────────────────────

class AdminNoteSerializer(serializers.ModelSerializer):
    author_email = serializers.CharField(source='author.email', read_only=True, default=None)
    author_name  = serializers.SerializerMethodField()

    class Meta:
        model  = AdminNote
        fields = '__all__'
        read_only_fields = ['id', 'author', 'created_at', 'updated_at']

    def get_author_name(self, obj):
        return obj.author.get_full_name() if obj.author else None


class AdminNoteCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = AdminNote
        fields = ['resource_type', 'resource_id', 'content', 'is_pinned']


# ── System Configuration ──────────────────────────────────────────────────────

class SystemConfigurationSerializer(serializers.ModelSerializer):
    value        = serializers.SerializerMethodField()
    updated_by_email = serializers.CharField(source='updated_by.email', read_only=True, default=None)

    class Meta:
        model  = SystemConfiguration
        fields = [
            'id', 'key', 'value', 'value_type', 'description',
            'is_secret', 'updated_by_email', 'created_at', 'updated_at',
        ]

    def get_value(self, obj):
        if obj.is_secret:
            return '***'
        return obj.value


class SystemConfigurationWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model  = SystemConfiguration
        fields = ['key', 'value', 'value_type', 'description', 'is_secret']