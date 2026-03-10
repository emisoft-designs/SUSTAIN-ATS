"""
server/apps/chat/views.py
"""
import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import ActionResponseMixin, LoggingMixin
from .models import ChatRoom, ChatMessage
from .serializers import ChatRoomSerializer, ChatMessageSerializer

logger = logging.getLogger('apps.chat')


class ChatRoomViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    Chat rooms between candidates and recruiters.
    """
    serializer_class   = ChatRoomSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return ChatRoom.objects.filter(
            candidate=user
        ) | ChatRoom.objects.filter(recruiter=user)

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx['request'] = self.request
        return ctx

    def perform_create(self, serializer):
        serializer.save()
        logger.info(f"ChatRoom created by {self.request.user.id}")

    @action(detail=True, methods=['get'], url_path='messages')
    def list_messages(self, request, pk=None):
        """Retrieve all messages in a chat room."""
        room = self.get_object()
        msgs = room.messages.select_related('sender').order_by('created_at')
        # Mark incoming messages as read
        msgs.exclude(sender=request.user).update(read=True)
        return Response(ChatMessageSerializer(msgs, many=True).data)

    @action(detail=True, methods=['post'], url_path='send')
    def send_message(self, request, pk=None):
        """Send a message in this chat room."""
        room    = self.get_object()
        content = request.data.get('content', '').strip()
        if not content:
            return self.error_response("Message content cannot be empty.")
        try:
            msg = ChatMessage.objects.create(room=room, sender=request.user, content=content)
            logger.info(f"Message sent by {request.user.id} in room {room.id}")
            return self.success_response(
                data=ChatMessageSerializer(msg).data,
                message="Message sent.",
                status_code=status.HTTP_201_CREATED,
            )
        except Exception as exc:
            logger.error(f"Message send failed: {exc}", exc_info=True)
            return self.error_response("Failed to send message.")