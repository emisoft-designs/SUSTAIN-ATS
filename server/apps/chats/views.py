"""
apps/chats/views.py
"""
import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.views import APIView

from core.mixins import ActionResponseMixin, LoggingMixin
from .models import ChatRoom
from .serializers import ChatRoomSerializer, ChatMessageSerializer
from .services import ChatService

logger = logging.getLogger('apps.chats')


class ChatRoomViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    Chat rooms between candidates and recruiters.

    All list/create/retrieve operations are scoped to the authenticated user.
    Messages are accessed via the nested /rooms/{id}/messages/ and /rooms/{id}/send/ actions.
    """
    serializer_class   = ChatRoomSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ChatService.get_rooms_for_user(self.request.user)

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx['request'] = self.request
        return ctx

    def perform_create(self, serializer):
        room, created = ChatService.get_or_create_room(
            candidate=serializer.validated_data.get('candidate'),
            recruiter=serializer.validated_data.get('recruiter'),
            application=serializer.validated_data.get('application'),
        )
        serializer.instance = room

    @action(detail=True, methods=['get'], url_path='messages')
    def list_messages(self, request, pk=None):
        """Retrieve all messages in a chat room and mark unread ones as read."""
        room = self.get_object()
        msgs = ChatService.get_messages(room, reader=request.user)
        return Response(ChatMessageSerializer(msgs, many=True).data)

    @action(detail=True, methods=['post'], url_path='send')
    def send_message(self, request, pk=None):
        """Send a message in this chat room."""
        room    = self.get_object()
        content = request.data.get('content', '')
        try:
            msg = ChatService.send_message(room, sender=request.user, content=content)
            return self.success_response(
                data=ChatMessageSerializer(msg).data,
                message="Message sent.",
                status_code=status.HTTP_201_CREATED,
            )
        except ValueError as exc:
            return self.error_response(str(exc))
        except Exception as exc:
            logger.error(f"Message send failed: {exc}", exc_info=True)
            return self.error_response("Failed to send message.")


