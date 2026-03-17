"""
apps/candidates/consumers.py

WebSocket consumer for CV processing progress updates.

Protocol:
  Client connects to:  ws/cv-processing/
  Authentication:      JWT passed in query string: ?token=<supabase_access_token>
                       Same mechanism as NotificationConsumer.

  Server → Client messages:
    { "type": "cv_progress", "payload": { "step": str, "progress": int, "message": str } }

  Client → Server messages:
    { "type": "ping" }  →  { "type": "pong" }

  Groups:
    cv_processing_{user_id}   — one per user; Celery task sends here
"""
import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async

logger = logging.getLogger('apps.candidates')


class CVProcessingConsumer(AsyncWebsocketConsumer):

    async def connect(self):
        user = await self._authenticate()
        if not user:
            logger.warning("WS cv-processing: rejected — invalid token.")
            await self.close(code=4001)
            return

        self.user       = user
        self.user_group = f'cv_processing_{user.id}'

        await self.channel_layer.group_add(self.user_group, self.channel_name)
        await self.accept()
        logger.info(f"CVProcessingConsumer connected: user={user.id}")

    async def disconnect(self, close_code):
        if hasattr(self, 'user_group'):
            await self.channel_layer.group_discard(self.user_group, self.channel_name)
        logger.debug(f"CVProcessingConsumer disconnected: code={close_code}")

    async def receive(self, text_data):
        """Accept ping to keep connection alive."""
        try:
            data = json.loads(text_data)
            if data.get('type') == 'ping':
                await self.send(text_data=json.dumps({'type': 'pong', 'payload': {}}))
        except (json.JSONDecodeError, Exception):
            pass

    # ── Channel-layer message handlers ────────────────────────────────────────

    async def cv_progress(self, event):
        """Relay progress update from the Celery task to the WebSocket client."""
        await self.send(text_data=json.dumps({
            'type':    'cv_progress',
            'payload': event['payload'],
        }))

    # ── DB helpers ────────────────────────────────────────────────────────────

    @database_sync_to_async
    def _authenticate(self):
        """Extract and verify Supabase JWT from ?token= query param."""
        try:
            from urllib.parse import parse_qs
            query_string = self.scope.get('query_string', b'').decode()
            params       = parse_qs(query_string)
            token        = (params.get('token') or [''])[0]
            if not token:
                return None

            import jwt
            from django.conf import settings
            from django.contrib.auth import get_user_model

            payload      = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=['HS256'],
                audience='authenticated',
            )
            User         = get_user_model()
            supabase_uid = payload.get('sub')
            return User.objects.get(supabase_uid=supabase_uid)
        except Exception as exc:
            logger.warning(f"WS cv-processing auth failed: {exc}")
            return None
