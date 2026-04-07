"""
server/apps/notifications/admin.py
"""
from django.contrib import admin
from .models import Notification, NotificationPreference, NotificationTemplate, PushSubscription


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display  = ['recipient', 'notification_type', 'title', 'priority', 'read', 'created_at']
    list_filter   = ['notification_type', 'priority', 'read']
    search_fields = ['recipient__email', 'title', 'message']
    readonly_fields = ['id', 'created_at', 'read_at', 'sent_via_ws', 'sent_via_email', 'sent_via_push']
    ordering = ['-created_at']


@admin.register(NotificationPreference)
class NotificationPreferenceAdmin(admin.ModelAdmin):
    list_display  = ['user', 'email_enabled', 'push_enabled', 'in_app_enabled', 'email_digest']
    search_fields = ['user__email']


@admin.register(NotificationTemplate)
class NotificationTemplateAdmin(admin.ModelAdmin):
    list_display  = ['notification_type', 'is_active', 'updated_at']
    list_filter   = ['is_active']
    search_fields = ['notification_type', 'title_template']


@admin.register(PushSubscription)
class PushSubscriptionAdmin(admin.ModelAdmin):
    list_display  = ['user', 'is_active', 'created_at', 'last_used']
    list_filter   = ['is_active']
    search_fields = ['user__email']
    readonly_fields = ['id', 'created_at']