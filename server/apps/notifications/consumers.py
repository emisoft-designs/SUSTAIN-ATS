"""
server/apps/notifications/consumers.py

WebSocket consumer for real-time notifications.

Protocol:
  Client connects to:  ws/notifications/
  The consumer authenticates via the Supabase JWT passed in
  the query string:  ?token=<supabase_access_token>

  Server → Client messages:
    { "type": "notification", "payload": <NotificationSerializer data> }
    { "type": "unread_count",  "payload": { "count": <int> } }
    { "type": "ping",          "payload": {} }

  Client → Server messages:
    { "type": "mark_read",   "payload": { "notification_id": "<uuid>" } }
    { "type": "mark_all_read","payload": {} }
    { "type": "ping",         "payload": {} }
"""
import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async

logger = logging.getLogger('apps.notifications')


class NotificationConsumer(AsyncWebsocketConsumer):

    async def connect(self):
        # Authenticate via token query param
        user = await self._authenticate()
        if not user:
            logger.warning("WS notification connection rejected — invalid token.")
            await self.close(code=4001)
            return

        self.user       = user
        self.user_group = f'notifications_user_{user.id}'

        await self.channel_layer.group_add(self.user_group, self.channel_name)
        await self.accept()

        # Send unread count on connect
        count = await self._get_unread_count()
        await self.send(text_data=json.dumps({
            'type':    'unread_count',
            'payload': {'count': count},
        }))
        logger.info(f"NotificationConsumer connected: user={user.id}")

    async def disconnect(self, close_code):
        if hasattr(self, 'user_group'):
            await self.channel_layer.group_discard(self.user_group, self.channel_name)
        logger.info(f"NotificationConsumer disconnected: code={close_code}")

    async def receive(self, text_data):
        try:
            data      = json.loads(text_data)
            msg_type  = data.get('type', '')
            payload   = data.get('payload', {})

            if msg_type == 'mark_read':
                notif_id = payload.get('notification_id')
                if notif_id:
                    await self._mark_read(notif_id)
                    count = await self._get_unread_count()
                    await self.send(text_data=json.dumps({
                        'type':    'unread_count',
                        'payload': {'count': count},
                    }))

            elif msg_type == 'mark_all_read':
                await self._mark_all_read()
                await self.send(text_data=json.dumps({
                    'type':    'unread_count',
                    'payload': {'count': 0},
                }))

            elif msg_type == 'ping':
                await self.send(text_data=json.dumps({'type': 'pong', 'payload': {}}))

        except json.JSONDecodeError:
            logger.warning("NotificationConsumer received invalid JSON.")
        except Exception as exc:
            logger.error(f"NotificationConsumer receive error: {exc}", exc_info=True)

    # ── Channel layer message handlers ────────────────────────────────────────

    async def notification_message(self, event):
        """Handles messages sent to this user's group."""
        await self.send(text_data=json.dumps({
            'type':    'notification',
            'payload': event['payload'],
        }))

    async def unread_count_update(self, event):
        await self.send(text_data=json.dumps({
            'type':    'unread_count',
            'payload': event['payload'],
        }))

    # ── DB helpers ─────────────────────────────────────────────────────────────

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

            auth   = SupabaseJWTAuthentication()
            result = auth.authenticate(Request(fake_request))
            if result is None:
                return None
            user, _ = result
            return user
        except Exception as exc:
            logger.warning(f"WS auth failed: {exc}")
            return None

    @database_sync_to_async
    def _get_unread_count(self) -> int:
        from .models import Notification
        return Notification.objects.filter(recipient=self.user, read=False).count()

    @database_sync_to_async
    def _mark_read(self, notification_id: str):
        from .models import Notification
        from django.utils import timezone
        Notification.objects.filter(
            id=notification_id, recipient=self.user
        ).update(read=True, read_at=timezone.now())

    @database_sync_to_async
    def _mark_all_read(self):
        from .models import Notification
        from django.utils import timezone
        Notification.objects.filter(
            recipient=self.user, read=False
        ).update(read=True, read_at=timezone.now())