"""
server/apps/admin_app/admin.py
"""
from django.contrib import admin
from .models import (
    AdminProfile, AdminEmailTemplate, AdminEmailLog,
    AdminChatMessage, AdminNote, SystemConfiguration,
)


@admin.register(AdminProfile)
class AdminProfileAdmin(admin.ModelAdmin):
    list_display  = ['user', 'permission_level', 'can_manage_system', 'created_at']
    list_filter   = ['permission_level']
    search_fields = ['user__email']


@admin.register(AdminEmailTemplate)
class AdminEmailTemplateAdmin(admin.ModelAdmin):
    list_display  = ['name', 'category', 'is_active', 'created_by', 'created_at']
    list_filter   = ['category', 'is_active']
    search_fields = ['name', 'subject']


@admin.register(AdminEmailLog)
class AdminEmailLogAdmin(admin.ModelAdmin):
    list_display  = ['recipient_email', 'subject', 'status', 'sent_by', 'sent_at', 'created_at']
    list_filter   = ['status']
    search_fields = ['recipient_email', 'subject']
    readonly_fields = ['id', 'bulk_send_id', 'sent_at', 'created_at']

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(AdminChatMessage)
class AdminChatMessageAdmin(admin.ModelAdmin):
    list_display  = ['sender', 'recipient', 'priority', 'read', 'created_at']
    list_filter   = ['priority', 'read']
    search_fields = ['sender__email', 'recipient__email', 'content']
    readonly_fields = ['id', 'created_at', 'read_at']


@admin.register(AdminNote)
class AdminNoteAdmin(admin.ModelAdmin):
    list_display  = ['author', 'resource_type', 'resource_id', 'is_pinned', 'created_at']
    list_filter   = ['resource_type', 'is_pinned']
    search_fields = ['content', 'resource_id']


@admin.register(SystemConfiguration)
class SystemConfigurationAdmin(admin.ModelAdmin):
    list_display  = ['key', 'value_type', 'is_secret', 'updated_by', 'updated_at']
    list_filter   = ['value_type', 'is_secret']
    search_fields = ['key', 'description']

    def get_readonly_fields(self, request, obj=None):
        if not request.user.is_superuser:
            return ['key', 'is_secret', 'updated_by']
        return ['updated_by']