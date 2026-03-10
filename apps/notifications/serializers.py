"""
server/apps/notifications/serializers.py
"""
from rest_framework import serializers
from .models import Notification, NotificationPreference, NotificationTemplate, PushSubscription


class NotificationSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model  = Notification
        fields = [
            'id', 'notification_type', 'title', 'message', 'data',
            'priority', 'read', 'read_at', 'actor_name',
            'sent_via_ws', 'sent_via_email', 'sent_via_push',
            'created_at',
        ]

    def get_actor_name(self, obj):
        return obj.actor.get_full_name() if obj.actor else None


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model  = NotificationPreference
        fields = [
            'id', 'email_enabled', 'push_enabled', 'in_app_enabled',
            'type_preferences', 'email_digest', 'digest_time', 'updated_at',
        ]
        read_only_fields = ['id', 'updated_at']


class NotificationTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = NotificationTemplate
        fields = '__all__'


class PushSubscriptionSerializer(serializers.ModelSerializer):
    class Meta:
        model  = PushSubscription
        fields = ['id', 'endpoint', 'p256dh', 'auth', 'user_agent', 'is_active', 'created_at']
        read_only_fields = ['id', 'is_active', 'created_at']


class MarkReadSerializer(serializers.Serializer):
    notification_ids = serializers.ListField(
        child=serializers.UUIDField(), required=False
    )
    mark_all = serializers.BooleanField(default=False)