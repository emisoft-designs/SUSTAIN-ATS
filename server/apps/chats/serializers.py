"""
apps/chat/serializers.py
"""
from rest_framework import serializers
from .models import ChatRoom, ChatMessage


class ChatMessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source='sender.get_full_name', read_only=True)

    class Meta:
        model  = ChatMessage
        fields = ['id', 'room', 'sender', 'sender_name', 'content', 'read', 'created_at']
        read_only_fields = ['id', 'sender', 'read', 'created_at']


class ChatRoomSerializer(serializers.ModelSerializer):
    last_message   = serializers.SerializerMethodField()
    unread_count   = serializers.SerializerMethodField()
    candidate_name = serializers.SerializerMethodField()
    recruiter_name = serializers.SerializerMethodField()

    class Meta:
        model  = ChatRoom
        fields = [
            'id', 'candidate', 'recruiter', 'application',
            'candidate_name', 'recruiter_name',
            'last_message', 'unread_count', 'created_at',
        ]
        read_only_fields = ['id', 'created_at']

    def get_candidate_name(self, obj):
        return obj.candidate.get_full_name() or obj.candidate.email

    def get_recruiter_name(self, obj):
        return obj.recruiter.get_full_name() or obj.recruiter.email

    def get_last_message(self, obj):
        msg = obj.messages.last()
        return ChatMessageSerializer(msg).data if msg else None

    def get_unread_count(self, obj):
        user = self.context['request'].user
        return obj.messages.filter(read=False).exclude(sender=user).count()