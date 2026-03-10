"""
server/apps/chat/consumers.py — Real-time chat WebSocket consumer
"""
import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async

logger = logging.getLogger('apps.chat')


class ChatConsumer(AsyncWebsocketConsumer):

    async def connect(self):
        self.room_id    = self.scope['url_route']['kwargs']['room_id']
        self.room_group = f'chat_{self.room_id}'

        await self.channel_layer.group_add(self.room_group, self.channel_name)
        await self.accept()
        logger.info(f"Chat WS connected: room={self.room_id}")

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.room_group, self.channel_name)

    async def receive(self, text_data):
        try:
            data    = json.loads(text_data)
            content = data.get('content', '').strip()
            user    = self.scope['user']

            if not content or not user.is_authenticated:
                return

            msg = await self._save_message(self.room_id, user, content)

            await self.channel_layer.group_send(
                self.room_group,
                {
                    'type':       'chat_message',
                    'id':         str(msg.id),
                    'sender_id':  str(user.id),
                    'sender':     user.get_full_name(),
                    'content':    content,
                    'created_at': msg.created_at.isoformat(),
                },
            )
        except Exception as exc:
            logger.error(f"Chat receive error: {exc}", exc_info=True)

    async def chat_message(self, event):
        await self.send(text_data=json.dumps(event))

    @database_sync_to_async
    def _save_message(self, room_id, user, content):
        from .models import ChatRoom, ChatMessage
        room = ChatRoom.objects.get(id=room_id)
        return ChatMessage.objects.create(room=room, sender=user, content=content)