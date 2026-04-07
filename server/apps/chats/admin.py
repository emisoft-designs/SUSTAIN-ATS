"""
apps/chat/admin.py
"""
from django.contrib import admin
from .models import ChatRoom, ChatMessage


class ChatMessageInline(admin.TabularInline):
    model      = ChatMessage
    extra      = 0
    readonly_fields = ['sender', 'content', 'read', 'created_at']
    can_delete = False


@admin.register(ChatRoom)
class ChatRoomAdmin(admin.ModelAdmin):
    list_display  = ['candidate', 'recruiter', 'application', 'created_at']
    search_fields = ['candidate__email', 'recruiter__email']
    inlines       = [ChatMessageInline]