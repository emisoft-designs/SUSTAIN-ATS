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
        self.user       = await self._authenticate()

        if self.user is None:
            await self.close(code=4001)
            return

        await self.channel_layer.group_add(self.room_group, self.channel_name)
        await self.accept()
        logger.info(f"Chat WS connected: room={self.room_id} user={self.user.id}")

    async def disconnect(self, close_code):
        if hasattr(self, 'room_group'):
            await self.channel_layer.group_discard(self.room_group, self.channel_name)

    async def receive(self, text_data):
        try:
            data    = json.loads(text_data)
            content = data.get('content', '').strip()

            if not content or self.user is None:
                return

            msg = await self._save_message(self.room_id, self.user, content)

            await self.channel_layer.group_send(
                self.room_group,
                {
                    'type':       'chat_message',
                    'id':         str(msg.id),
                    'sender_id':  str(self.user.id),
                    'sender':     self.user.get_full_name(),
                    'content':    content,
                    'created_at': msg.created_at.isoformat(),
                },
            )
        except Exception as exc:
            logger.error(f"Chat receive error: {exc}", exc_info=True)

    async def chat_message(self, event):
        await self.send(text_data=json.dumps(event))

    @database_sync_to_async
    def _authenticate(self):
        """
        Resolve the authenticated user from the WebSocket handshake.

        Token resolution order (BFF model — cookie takes priority):
          1. access_token httpOnly cookie — browser path (preferred; token
             never exposed to JS, not logged by proxies)
          2. ?token= query parameter — non-browser API clients (Postman, mobile)
        """
        try:
            from urllib.parse import parse_qs
            from apps.users.authentication import SupabaseJWTAuthentication
            from rest_framework.request import Request
            from django.http import HttpRequest

            # 1. httpOnly cookie — browser clients (token not in URL/logs)
            token = self.scope.get('cookies', {}).get('access_token', '')

            # 2. Query-param fallback — non-browser API/Postman clients only
            if not token:
                query_string = self.scope.get('query_string', b'').decode()
                params       = parse_qs(query_string)
                token        = (params.get('token') or [''])[0]

            if not token:
                return None

            fake_request = HttpRequest()
            fake_request.META['HTTP_AUTHORIZATION'] = f'Bearer {token}'
            auth = SupabaseJWTAuthentication()
            result = auth.authenticate(Request(fake_request))
            if result is None:
                return None
            user, _ = result
            return user
        except Exception as exc:
            logger.warning(f"Chat WS auth failed: {exc}")
            return None

    @database_sync_to_async
    def _save_message(self, room_id, user, content):
        from .models import ChatRoom, ChatMessage
        room = ChatRoom.objects.get(id=room_id)
        return ChatMessage.objects.create(room=room, sender=user, content=content)
