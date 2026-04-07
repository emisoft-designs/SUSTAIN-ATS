"""
server/apps/notifications/services.py

NotificationService — the single entry point for creating and
dispatching notifications across all channels (WebSocket, email, push).
"""
import logging
from django.contrib.auth import get_user_model
from django.template import Template, Context
from django.utils import timezone

from .models import Notification, NotificationPreference, NotificationTemplate

User = get_user_model()
logger = logging.getLogger('apps.notifications')


class NotificationService:

    @classmethod
    def send(
        cls,
        user_id: str,
        notification_type: str,
        title: str,
        message: str,
        data: dict = None,
        priority: str = 'normal',
        actor_id: str = None,
    ) -> Notification | None:
        """
        Create, persist, and dispatch a notification to a single user.
        Returns the created Notification or None on failure.
        """
        try:
            user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            logger.warning(f"NotificationService.send: user {user_id} not found.")
            return None

        # Resolve template if available
        title, message = cls._resolve_template(notification_type, title, message, data or {})

        # Create the persisted record
        notif = Notification.objects.create(
            recipient=user,
            notification_type=notification_type,
            title=title,
            message=message,
            data=data or {},
            priority=priority,
            actor_id=actor_id,
        )

        # Get preferences (or use defaults)
        try:
            prefs = user.notification_preferences
        except NotificationPreference.DoesNotExist:
            prefs = None

        # ── WebSocket (in-app real-time) ────────────────────────────────────
        in_app = True if not prefs else prefs.should_send(notification_type, 'in_app')
        if in_app:
            cls._dispatch_ws(notif)

        # ── Email ──────────────────────────────────────────────────────────
        email_ok = True if not prefs else prefs.should_send(notification_type, 'email')
        if email_ok:
            cls._dispatch_email(notif)

        # ── Push ──────────────────────────────────────────────────────────
        push_ok = True if not prefs else prefs.should_send(notification_type, 'push')
        if push_ok:
            cls._dispatch_push(notif)

        return notif

    @classmethod
    def send_to_role(cls, role: str, notification_type: str, title: str,
                     message: str, data: dict = None, priority: str = 'normal'):
        """Broadcast a notification to all active users of a given role."""
        from apps.notifications.tasks import send_notification
        users = User.objects.filter(role=role, is_active=True).values_list('id', flat=True)
        for uid in users:
            send_notification.delay(
                user_id=str(uid),
                notification_type=notification_type,
                title=title,
                message=message,
                data=data,
                priority=priority,
            )

    @classmethod
    def send_bulk(cls, user_ids: list, notification_type: str, title: str,
                  message: str, data: dict = None, priority: str = 'normal'):
        """Send a notification to an explicit list of user IDs."""
        from apps.notifications.tasks import send_notification
        for uid in user_ids:
            send_notification.delay(
                user_id=str(uid),
                notification_type=notification_type,
                title=title,
                message=message,
                data=data,
                priority=priority,
            )

    # ── Dispatch helpers ──────────────────────────────────────────────────────

    @classmethod
    def _dispatch_ws(cls, notif: Notification):
        """Push to the user's WebSocket group via Django Channels."""
        try:
            from asgiref.sync import async_to_sync
            from channels.layers import get_channel_layer
            from .serializers import NotificationSerializer

            channel_layer = get_channel_layer()
            if not channel_layer:
                return

            group_name = f'notifications_user_{notif.recipient_id}'
            async_to_sync(channel_layer.group_send)(
                group_name,
                {
                    'type':    'notification_message',
                    'payload': NotificationSerializer(notif).data,
                }
            )
            notif.sent_via_ws = True
            notif.save(update_fields=['sent_via_ws'])
        except Exception as exc:
            logger.warning(f"WS dispatch failed for notif {notif.id}: {exc}")

    @classmethod
    def _dispatch_email(cls, notif: Notification):
        """Queue an email notification via Celery."""
        try:
            from apps.notifications.tasks import deliver_notification_email
            deliver_notification_email.delay(str(notif.id))
        except Exception as exc:
            logger.warning(f"Email dispatch queue failed for notif {notif.id}: {exc}")

    @classmethod
    def _dispatch_push(cls, notif: Notification):
        """Queue a Web Push notification via Celery."""
        try:
            from apps.notifications.tasks import deliver_push_notification
            deliver_push_notification.delay(str(notif.id))
        except Exception as exc:
            logger.warning(f"Push dispatch queue failed for notif {notif.id}: {exc}")

    @staticmethod
    def _resolve_template(notification_type: str, title: str, message: str, data: dict):
        """Override title/message with a NotificationTemplate if one exists."""
        try:
            tmpl = NotificationTemplate.objects.get(
                notification_type=notification_type, is_active=True
            )
            ctx = Context(data)
            title   = Template(tmpl.title_template).render(ctx)
            message = Template(tmpl.message_template).render(ctx)
        except NotificationTemplate.DoesNotExist:
            pass
        except Exception as exc:
            logger.warning(f"Template render failed for {notification_type}: {exc}")
        return title, message