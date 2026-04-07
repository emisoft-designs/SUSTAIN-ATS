"""
server/apps/notifications/views.py
"""
import logging
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsAdminUser, IsInternalStaff
from core.pagination import StandardPagination

from .models import Notification, NotificationPreference, NotificationTemplate, PushSubscription
from .serializers import (
    NotificationSerializer, NotificationPreferenceSerializer,
    NotificationTemplateSerializer, PushSubscriptionSerializer,
    MarkReadSerializer,
)

logger = logging.getLogger('apps.notifications')


class NotificationViewSet(LoggingMixin, ActionResponseMixin, viewsets.ReadOnlyModelViewSet):
    """
    GET /api/v1/notifications/           — User's notification inbox
    GET /api/v1/notifications/{id}/      — Single notification
    POST /api/v1/notifications/mark-read/ — Mark read
    GET /api/v1/notifications/unread-count/ — Unread badge count
    """
    serializer_class   = NotificationSerializer
    permission_classes = [IsAuthenticated]
    pagination_class   = StandardPagination

    def get_queryset(self):
        qs = Notification.objects.filter(
            recipient=self.request.user
        ).order_by('-created_at')

        p = self.request.query_params
        if notification_type := p.get('type'):
            qs = qs.filter(notification_type=notification_type)
        if read_filter := p.get('read'):
            qs = qs.filter(read=read_filter.lower() == 'true')
        if priority := p.get('priority'):
            qs = qs.filter(priority=priority)
        return qs

    def retrieve(self, request, *args, **kwargs):
        notif = self.get_object()
        notif.mark_read()
        return Response(NotificationSerializer(notif).data)

    @action(detail=False, methods=['get'], url_path='unread-count')
    def unread_count(self, request):
        """Quick unread badge count — used by header bell icon."""
        count = Notification.objects.filter(
            recipient=request.user, read=False
        ).count()
        return Response({'count': count})

    @action(detail=False, methods=['post'], url_path='mark-read')
    def mark_read(self, request):
        """Bulk mark notifications as read."""
        serializer = MarkReadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        qs = Notification.objects.filter(recipient=request.user, read=False)

        if serializer.validated_data.get('mark_all'):
            updated = qs.update(read=True, read_at=timezone.now())
        else:
            ids     = serializer.validated_data.get('notification_ids', [])
            updated = qs.filter(id__in=ids).update(read=True, read_at=timezone.now())

        return self.success_response(
            data={'updated': updated},
            message=f"{updated} notification(s) marked as read.",
        )

    @action(detail=True, methods=['post'], url_path='read')
    def mark_single_read(self, request, pk=None):
        """Mark a single notification as read."""
        notif = self.get_object()
        notif.mark_read()
        return self.success_response(
            data=NotificationSerializer(notif).data,
            message="Marked as read.",
        )

    @action(detail=False, methods=['delete'], url_path='clear-read')
    def clear_read(self, request):
        """Delete all read notifications for this user."""
        count, _ = Notification.objects.filter(recipient=request.user, read=True).delete()
        return self.success_response(
            data={'deleted': count},
            message=f"{count} read notification(s) deleted.",
        )


class NotificationPreferenceView(ActionResponseMixin, APIView):
    """
    GET  /api/v1/notifications/preferences/
    PATCH /api/v1/notifications/preferences/
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        pref, _ = NotificationPreference.objects.get_or_create(user=request.user)
        return Response(NotificationPreferenceSerializer(pref).data)

    def patch(self, request):
        pref, _ = NotificationPreference.objects.get_or_create(user=request.user)
        serializer = NotificationPreferenceSerializer(pref, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.success_response(
            data=serializer.data,
            message="Preferences updated.",
        )


class PushSubscriptionViewSet(ActionResponseMixin, viewsets.ModelViewSet):
    """
    POST   /api/v1/notifications/push-subscriptions/ — Subscribe
    DELETE /api/v1/notifications/push-subscriptions/{id}/ — Unsubscribe
    """
    serializer_class   = PushSubscriptionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return PushSubscription.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        endpoint = serializer.validated_data.get('endpoint')
        # Upsert — avoid duplicate subscriptions
        PushSubscription.objects.filter(
            user=self.request.user, endpoint=endpoint
        ).delete()
        serializer.save(
            user=self.request.user,
            user_agent=self.request.META.get('HTTP_USER_AGENT', ''),
        )

    def destroy(self, request, *args, **kwargs):
        sub = self.get_object()
        sub.is_active = False
        sub.save(update_fields=['is_active'])
        return Response(status=status.HTTP_204_NO_CONTENT)


# ── Admin-only notification management ──────────────────────────────────────

class NotificationTemplateViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """CRUD /api/v1/notifications/templates/ — Admin management of templates."""
    queryset           = NotificationTemplate.objects.all()
    serializer_class   = NotificationTemplateSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]

    @action(detail=False, methods=['post'], url_path='broadcast')
    def broadcast(self, request):
        """
        Send a notification to all users of a role, or to a list of user IDs.
        POST /api/v1/notifications/templates/broadcast/
        """
        role     = request.data.get('role')
        user_ids = request.data.get('user_ids', [])
        notif_type = request.data.get('notification_type', 'system_notice')
        title    = request.data.get('title', '')
        message  = request.data.get('message', '')
        priority = request.data.get('priority', 'normal')

        if not title or not message:
            return self.error_response("'title' and 'message' are required.")

        if notif_type not in Notification.Type.values:
            return self.error_response(
                f"'notification_type' must be one of: {Notification.Type.values}."
            )

        from .services import NotificationService
        if role:
            NotificationService.send_to_role(role, notif_type, title, message, priority=priority)
            return self.success_response(message=f"Broadcast queued for role '{role}'.")
        elif user_ids:
            NotificationService.send_bulk(user_ids, notif_type, title, message, priority=priority)
            return self.success_response(message=f"Broadcast queued for {len(user_ids)} users.")
        else:
            return self.error_response("Either 'role' or 'user_ids' is required.")