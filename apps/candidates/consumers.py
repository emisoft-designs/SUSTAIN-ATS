"""
apps/candidates/consumers.py

WebSocket consumer for CV processing progress updates.

Protocol:
  Client connects to:  ws/cv-processing/
  Authentication:      httpOnly access_token cookie (browser — preferred)
                       or ?token=<supabase_access_token> query param (API clients)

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
            logger.warning(f"WS cv-processing auth failed: {exc}")
            return None
