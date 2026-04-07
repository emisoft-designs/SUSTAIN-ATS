"""
apps/analytics/consumers.py

Real-time analytics WebSocket for admin and board-member dashboards.

Route:  ws/analytics/
Auth:   Supabase JWT in query-string  ?token=<access_token>
        (same pattern as NotificationConsumer)

Groups:
  analytics_admins  — super_admin + admin users
  analytics_board   — board users

Message types (server → client):
  { "type": "snapshot",    "payload": { "platform": {...}, "health": {...} } }
  { "type": "live_counts", "payload": { "active_jobs": int, "open_apps": int, "online_users": int } }
  { "type": "ping",        "payload": {} }

Message types (client → server):
  { "type": "ping" }
  { "type": "subscribe", "payload": { "topics": ["health", "platform", "live_counts"] } }

The initial snapshot is pushed immediately on connect.
Subsequent pushes are triggered by Celery tasks after each snapshot write
(via channel_layer.group_send to analytics_admins / analytics_board).
"""
import json
import logging

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer

logger = logging.getLogger("apps.analytics")

# Group names — pushed to from Celery tasks
GROUP_ADMINS = "analytics_admins"
GROUP_BOARD  = "analytics_board"

# Roles that may connect
_ADMIN_ROLES = {"super_admin", "admin"}
_BOARD_ROLES = {"board"}
_ALLOWED_ROLES = _ADMIN_ROLES | _BOARD_ROLES


class AnalyticsConsumer(AsyncWebsocketConsumer):
    """
    Real-time analytics channel.  Accessible to admins and board members only.

    Authentication is explicit via JWT query param so it works independently
    of Django's AuthMiddlewareStack (which uses session/cookie auth not suitable
    for dashboards that connect with Supabase Bearer tokens).
    """

    async def connect(self):
        user = await self._authenticate()
        if user is None:
            await self.close(code=4401)
            return

        self.user = user
        self.group_name = GROUP_ADMINS if user.role in _ADMIN_ROLES else GROUP_BOARD

        await self.channel_layer.group_add(self.group_name, self.channel_name)

        # Board members also get admin-group messages when they connect as board
        # Admin members always have access to the full group
        await self.accept()

        # Push the latest snapshot immediately on connect
        snapshot = await self._get_latest_snapshot()
        await self.send(text_data=json.dumps({
            "type":    "snapshot",
            "payload": snapshot,
        }))

        live = await self._get_live_counts()
        await self.send(text_data=json.dumps({
            "type":    "live_counts",
            "payload": live,
        }))

        logger.info(f"[AnalyticsWS] {user.email} ({user.role}) connected → {self.group_name}")

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)
        if hasattr(self, "user"):
            logger.info(f"[AnalyticsWS] {self.user.email} disconnected (code={close_code})")

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except (json.JSONDecodeError, ValueError):
            return

        msg_type = data.get("type")

        if msg_type == "ping":
            await self.send(text_data=json.dumps({"type": "pong"}))

        elif msg_type == "subscribe":
            # Client can request a fresh push of specific topics
            topics = data.get("payload", {}).get("topics", [])
            if "health" in topics or "platform" in topics:
                snapshot = await self._get_latest_snapshot()
                await self.send(text_data=json.dumps({
                    "type": "snapshot", "payload": snapshot,
                }))
            if "live_counts" in topics:
                live = await self._get_live_counts()
                await self.send(text_data=json.dumps({
                    "type": "live_counts", "payload": live,
                }))

    # ── Group message handlers (called by channel_layer.group_send) ───────────

    async def analytics_snapshot(self, event):
        """Triggered by Celery tasks after a snapshot is written."""
        await self.send(text_data=json.dumps({
            "type":    "snapshot",
            "payload": event.get("payload", {}),
        }))

    async def analytics_live_counts(self, event):
        """Triggered by tasks or signals that change job/application counts."""
        await self.send(text_data=json.dumps({
            "type":    "live_counts",
            "payload": event.get("payload", {}),
        }))

    async def analytics_ping(self, event):
        await self.send(text_data=json.dumps({"type": "ping"}))

    # ── Auth ──────────────────────────────────────────────────────────────────

    async def _authenticate(self):
        """
        Validate the Supabase JWT from the WebSocket handshake.
        Returns an Account instance or None.
        Only admin and board roles are allowed.

        Token resolution order (BFF model — cookie takes priority):
          1. access_token httpOnly cookie — browser path
          2. ?token= query parameter — non-browser API clients (Postman, mobile)
        """
        from urllib.parse import parse_qs

        # 1. httpOnly cookie — browser clients (token not in URL/logs)
        token = self.scope.get("cookies", {}).get("access_token", "")

        # 2. Query-param fallback — non-browser API/Postman clients only
        if not token:
            qs    = parse_qs(self.scope.get("query_string", b"").decode())
            token = (qs.get("token") or [""])[0]

        if not token:
            logger.warning("[AnalyticsWS] Connection rejected — no token.")
            return None

        user = await database_sync_to_async(self._resolve_jwt)(token)
        if user is None:
            logger.warning("[AnalyticsWS] Connection rejected — invalid token.")
            return None

        if user.role not in _ALLOWED_ROLES:
            logger.warning(
                f"[AnalyticsWS] Connection rejected — role '{user.role}' not allowed."
            )
            return None

        return user

    @staticmethod
    def _resolve_jwt(token: str):
        """Synchronous helper — runs in thread pool via database_sync_to_async."""
        try:
            from apps.users.authentication import SupabaseJWTAuthentication
            from rest_framework.request import Request
            from django.http import HttpRequest

            # Build a minimal fake request so we can reuse the existing auth class
            fake_request = HttpRequest()
            fake_request.META["HTTP_AUTHORIZATION"] = f"Bearer {token}"

            auth = SupabaseJWTAuthentication()
            result = auth.authenticate(Request(fake_request))
            if result is None:
                return None
            user, _ = result
            return user
        except Exception as exc:
            logger.debug(f"[AnalyticsWS] JWT resolution error: {exc}")
            return None

    # ── DB helpers ────────────────────────────────────────────────────────────

    @database_sync_to_async
    def _get_latest_snapshot(self) -> dict:
        """Return the most recent platform stats + health snapshot."""
        result: dict = {"platform": None, "health": None}
        try:
            from .models import PlatformStatsSnapshot, SystemHealthSnapshot
            from .serializers import PlatformStatsSerializer, SystemHealthSerializer

            platform = PlatformStatsSnapshot.objects.order_by("-snapshot_date").first()
            if platform:
                result["platform"] = PlatformStatsSerializer(platform).data

            health = SystemHealthSnapshot.objects.order_by("-captured_at").first()
            if health:
                result["health"] = SystemHealthSerializer(health).data
        except Exception as exc:
            logger.error(f"[AnalyticsWS] _get_latest_snapshot error: {exc}")
        return result

    @database_sync_to_async
    def _get_live_counts(self) -> dict:
        """Lightweight live counts — cheap queries, no heavy aggregations."""
        try:
            from apps.jobs.models import JobPost
            from apps.applications.models import Application
            from django.contrib.auth import get_user_model

            User = get_user_model()
            return {
                "active_jobs":   JobPost.objects.filter(is_active=True, is_published=True).count(),
                "open_apps":     Application.objects.exclude(stage__in=["hired", "rejected", "withdrawn"]).count(),
                "total_users":   User.objects.filter(is_active=True).count(),
                "candidates":    User.objects.filter(role="candidate", is_active=True).count(),
                "recruiters":    User.objects.filter(role="recruiter", is_active=True).count(),
            }
        except Exception as exc:
            logger.error(f"[AnalyticsWS] _get_live_counts error: {exc}")
            return {}
