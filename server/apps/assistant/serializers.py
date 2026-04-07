"""
apps/assistant/serializers.py
"""
from rest_framework import serializers
from .models import KnowledgeDocument, KnowledgeChunk, AssistantSession, AssistantMessage, EscalationTicket


class AssistantMessageSerializer(serializers.Serializer):
    """Input: a chat message from the client."""
    message    = serializers.CharField(max_length=4000)
    session_id = serializers.CharField(max_length=128)


class AssistantReplySerializer(serializers.Serializer):
    """Output: the assistant's reply."""
    message    = serializers.CharField()
    escalated  = serializers.BooleanField()
    session_id = serializers.CharField()


class AssistantHistoryQuerySerializer(serializers.Serializer):
    """Query params for GET /assistant/history/"""
    session_id = serializers.CharField(max_length=128)


class EndSessionSerializer(serializers.Serializer):
    """Input for POST /assistant/end-session/"""
    session_id = serializers.CharField(max_length=128)


class AssistantMessageHistorySerializer(serializers.ModelSerializer):
    """Individual message in a history response."""
    class Meta:
        model  = AssistantMessage
        fields = ["id", "role", "content", "escalated", "created_at"]
        read_only_fields = fields


class KnowledgeChunkSerializer(serializers.ModelSerializer):
    class Meta:
        model  = KnowledgeChunk
        fields = ["id", "chunk_index", "section", "min_role", "content", "created_at"]
        read_only_fields = fields


class KnowledgeDocumentSerializer(serializers.ModelSerializer):
    uploaded_by_email = serializers.SerializerMethodField()

    class Meta:
        model  = KnowledgeDocument
        fields = [
            "id", "title", "version", "source_type", "document_url", "is_active",
            "embed_status", "embed_error", "chunk_count",
            "notes", "uploaded_by_email", "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "is_active", "embed_status", "embed_error", "chunk_count",
            "uploaded_by_email", "created_at", "updated_at",
        ]

    def get_uploaded_by_email(self, obj):
        return obj.uploaded_by.email if obj.uploaded_by else None


class KnowledgeDocumentUploadSerializer(serializers.ModelSerializer):
    class Meta:
        model  = KnowledgeDocument
        fields = ["title", "version", "source_type", "document_url", "notes"]


class EscalationTicketSerializer(serializers.ModelSerializer):
    session_id = serializers.CharField(source="session.session_id", read_only=True)
    user_email = serializers.SerializerMethodField()

    class Meta:
        model  = EscalationTicket
        fields = [
            "id", "session_id", "user_email", "reason", "status",
            "original_question", "resolution_notes", "created_at",
        ]
        read_only_fields = [
            "id", "session_id", "user_email", "reason",
            "original_question", "created_at",
        ]

    def get_user_email(self, obj):
        return obj.user.email if obj.user else obj.user_email or "anonymous"


class AssistantSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model  = AssistantSession
        fields = [
            "id", "session_id", "user_type", "message_count", "is_active",
            "escalated", "knowledge_version", "ended_at", "created_at",
        ]
        read_only_fields = fields