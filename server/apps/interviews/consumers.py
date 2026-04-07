"""
server/apps/interviews/consumers.py — WebSocket consumer for live interviews

Authentication (BFF model):
  Token resolution order (cookie takes priority):
    1. access_token httpOnly cookie — browser clients (preferred)
    2. ?token= query parameter      — non-browser API clients (Postman, mobile)

  Connections without a valid Supabase JWT are rejected with close code 4001.
  Only candidate, interviewer, recruiter, admin, and super_admin roles may join
  an interview room.
"""
import json
import logging
from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer

logger = logging.getLogger('apps.interviews')

_ALLOWED_ROLES = {'candidate', 'interviewer', 'recruiter', 'admin', 'super_admin'}


class LiveInterviewConsumer(AsyncWebsocketConsumer):
    """
    WebSocket consumer for live interview rooms.
    Supports real-time messaging between candidate, interviewers, and AI.
    """

    async def connect(self):
        self.interview_id = self.scope['url_route']['kwargs']['interview_id']
        self.room_group   = f'interview_{self.interview_id}'

        user = await self._authenticate()
        if not user:
            logger.warning(
                f"WS interview {self.interview_id}: rejected — invalid or missing token."
            )
            await self.close(code=4001)
            return

        self.user = user
        await self.channel_layer.group_add(self.room_group, self.channel_name)
        await self.accept()
        logger.info(f"WS connected to interview {self.interview_id} user={user.id}")

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.room_group, self.channel_name)
        logger.info(f"WS disconnected from interview {self.interview_id}: {close_code}")

    async def receive(self, text_data):
        try:
            data      = json.loads(text_data)
            msg_type  = data.get('type', 'message')
            payload   = data.get('payload', {})

            await self.channel_layer.group_send(
                self.room_group,
                {'type': 'interview_message', 'msg_type': msg_type, 'payload': payload},
            )
        except json.JSONDecodeError:
            logger.warning(f"Invalid JSON received in interview {self.interview_id}")

    async def interview_message(self, event):
        await self.send(text_data=json.dumps({
            'type':    event['msg_type'],
            'payload': event['payload'],
        }))

    # ── Auth ──────────────────────────────────────────────────────────────────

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

            # 1. httpOnly cookie — browser clients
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

            if user.role not in _ALLOWED_ROLES:
                logger.warning(
                    f"WS interview: rejected — role '{user.role}' not permitted."
                )
                return None

            return user
        except Exception as exc:
            logger.warning(f"WS interview auth failed: {exc}")
            return None