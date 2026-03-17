"""
apps/chats/services.py — Chat room and messaging business logic

ChatService is the single entry point for all chat operations.
WebSocket consumers and REST views both delegate here.
"""
import logging
from django.contrib.auth import get_user_model
from .models import ChatRoom, ChatMessage

User = get_user_model()
logger = logging.getLogger('apps.chats')


class ChatService:

    # ── Room management ───────────────────────────────────────────────────────

    @staticmethod
    def get_or_create_room(candidate, recruiter, application=None) -> tuple[ChatRoom, bool]:
        """
        Return (room, created). Enforces the unique_together constraint so
        callers never need to worry about duplicate rooms.
        """
        room, created = ChatRoom.objects.get_or_create(
            candidate=candidate,
            recruiter=recruiter,
            defaults={'application': application},
        )
        if created:
            logger.info(
                f"ChatRoom created: candidate={candidate.id} recruiter={recruiter.id}"
            )
        return room, created

    @staticmethod
    def get_rooms_for_user(user) -> 'QuerySet':
        """Return all chat rooms where the user participates."""
        return (
            ChatRoom.objects
            .filter(candidate=user) | ChatRoom.objects.filter(recruiter=user)
        ).select_related('candidate', 'recruiter', 'application').distinct()

    # ── Messaging ─────────────────────────────────────────────────────────────

    @staticmethod
    def send_message(room: ChatRoom, sender, content: str) -> ChatMessage:
        """Persist a new message and dispatch a real-time notification."""
        content = content.strip()
        if not content:
            raise ValueError("Message content cannot be empty.")

        msg = ChatMessage.objects.create(room=room, sender=sender, content=content)
        logger.info(f"Message sent by {sender.id} in room {room.id}")

        # Notify the other participant
        recipient_id = (
            room.recruiter_id if sender.id == room.candidate_id else room.candidate_id
        )
        try:
            from apps.notifications.tasks import send_notification
            send_notification.delay(
                user_id=str(recipient_id),
                notification_type='new_message',
                title='New Message',
                message=f'{sender.get_full_name() or sender.email}: {content[:100]}',
                data={
                    'room_id':    str(room.id),
                    'message_id': str(msg.id),
                    'sender_id':  str(sender.id),
                },
                priority='normal',
            )
        except Exception as exc:
            logger.warning(f"Chat notification failed for room {room.id}: {exc}")

        return msg

    @staticmethod
    def mark_messages_read(room: ChatRoom, reader) -> int:
        """Mark all messages not sent by reader as read. Returns count updated."""
        updated = (
            ChatMessage.objects
            .filter(room=room, read=False)
            .exclude(sender=reader)
            .update(read=True)
        )
        return updated

    @staticmethod
    def get_messages(room: ChatRoom, reader=None):
        """Return ordered messages for a room, optionally marking unread as read."""
        msgs = room.messages.select_related('sender').order_by('created_at')
        if reader:
            ChatService.mark_messages_read(room, reader)
        return msgs
