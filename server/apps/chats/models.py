"""
server/apps/chat/models.py — Candidate ↔ Recruiter messaging
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class ChatRoom(models.Model):
    """A private chat room between a candidate and a recruiter."""
    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate   = models.ForeignKey(User, on_delete=models.CASCADE, related_name='chat_rooms_as_candidate')
    recruiter   = models.ForeignKey(User, on_delete=models.CASCADE, related_name='chat_rooms_as_recruiter')
    application = models.ForeignKey(
        'applications.Application', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='chat_rooms',
    )
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table        = 'chat_rooms'
        unique_together = ('candidate', 'recruiter')

    def __str__(self):
        return f"Chat: {self.candidate} ↔ {self.recruiter}"


class ChatMessage(models.Model):
    id         = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    room       = models.ForeignKey(ChatRoom, on_delete=models.CASCADE, related_name='messages')
    sender     = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sent_messages')
    content    = models.TextField()
    read       = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'chat_messages'
        ordering = ['created_at']

    def __str__(self):
        return f"[{self.room}] {self.sender}: {self.content[:40]}"