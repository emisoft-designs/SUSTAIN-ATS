"""
server/apps/admin/views.py

Complete Admin API:
  /api/v1/admin/users/               — User management
  /api/v1/admin/email-templates/     — Email template CRUD
  /api/v1/admin/email-logs/          — Sent email history
  /api/v1/admin/email/send/          — Send targeted email
  /api/v1/admin/email/bulk/          — Bulk email
  /api/v1/admin/chat/                — Admin → any user in-app messages
  /api/v1/admin/notes/               — Internal resource notes
  /api/v1/admin/system-config/       — Platform configuration
  /api/v1/admin/jobs/                — Job moderation
  /api/v1/admin/applications/        — Application oversight
"""
import logging
from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsAdminUser, IsInternalStaff
from core.pagination import StandardPagination

from .models import (
    AdminEmailTemplate, AdminEmailLog, AdminChatMessage,
    AdminNote, SystemConfiguration,
)
from .serializers import (
    AdminUserListSerializer, AdminUserDetailSerializer,
    AdminUserCreateSerializer, AdminUserUpdateSerializer,
    AdminRoleChangeSerializer,
    AdminEmailTemplateSerializer, AdminEmailTemplateLiteSerializer,
    AdminEmailLogSerializer,
    SendEmailSerializer, BulkEmailSerializer,
    AdminChatMessageSerializer, AdminChatSendSerializer,
    AdminNoteSerializer, AdminNoteCreateSerializer,
    SystemConfigurationSerializer, SystemConfigurationWriteSerializer,
)
from .services import (
    AdminUserService, AdminEmailService,
    AdminChatService, AdminNoteService, SystemConfigService,
)

User = get_user_model()
logger = logging.getLogger('apps.admin_app')


# ─── Permission helpers ────────────────────────────────────────────────────────

def is_super_admin(user):
    return user.role == User.Role.SUPER_ADMIN

def is_admin_or_above(user):
    return user.role in (User.Role.SUPER_ADMIN, User.Role.ADMIN)


# ─── User Management ViewSet ──────────────────────────────────────────────────

class AdminUserViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    Full user management for admin panel.
    super_admin can do anything; admin can manage candidates/recruiters/interviewers.
    """
    queryset           = User.objects.all().order_by('-created_at')
    permission_classes = [IsAuthenticated, IsAdminUser]
    pagination_class   = StandardPagination

    def get_serializer_class(self):
        if self.action == 'create':
            return AdminUserCreateSerializer
        if self.action in ('update', 'partial_update'):
            return AdminUserUpdateSerializer
        if self.action == 'retrieve':
            return AdminUserDetailSerializer
        return AdminUserListSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        p  = self.request.query_params

        if role       := p.get('role'):       qs = qs.filter(role=role)
        if is_active  := p.get('is_active'):  qs = qs.filter(is_active=is_active.lower() == 'true')
        if search     := p.get('search'):
            qs = qs.filter(
                email__icontains=search
            ) | qs.filter(
                first_name__icontains=search
            ) | qs.filter(
                last_name__icontains=search
            )
        if dept       := p.get('department'): qs = qs.filter(department__icontains=dept)
        return qs

    @action(detail=False, methods=["post"], url_path="create-user")
    def create_user(self, request, *args, **kwargs):
        """
        POST /api/v1/admin/users/create-user/
        Admin creates any internal user. Supabase + Django both get the entry.
        """
        serializer = AdminUserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = AdminUserService.create_user(**serializer.validated_data)
            return Response(result, status=status.HTTP_201_CREATED)
        except PermissionError as exc:
            return self.error_response(str(exc), status.HTTP_403_FORBIDDEN)
        except Exception as exc:
            logger.error(f"Admin user create failed: {exc}", exc_info=True)
            return self.error_response(str(exc))

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        target  = self.get_object()
        serializer = AdminUserUpdateSerializer(target, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        try:
            user = AdminUserService.update_user(
                admin_user=request.user,
                target_user=target,
                data=serializer.validated_data,
            )
            return self.success_response(data=AdminUserDetailSerializer(user).data)
        except PermissionError as exc:
            return self.error_response(str(exc), status.HTTP_403_FORBIDDEN)

    def destroy(self, request, *args, **kwargs):
        target = self.get_object()
        try:
            AdminUserService.delete_user(request.user, target)
            return Response(status=status.HTTP_204_NO_CONTENT)
        except PermissionError as exc:
            return self.error_response(str(exc), status.HTTP_403_FORBIDDEN)
        except Exception as exc:
            logger.error(f"Admin user delete failed: {exc}", exc_info=True)
            return self.error_response("Failed to delete user.")

    @action(detail=True, methods=['post'], url_path='suspend')
    def suspend(self, request, pk=None):
        """Suspend (deactivate) a user account."""
        target = self.get_object()
        if target == request.user:
            return self.error_response("You cannot suspend yourself.")
        try:
            user = AdminUserService.deactivate_user(request.user, target)
            return self.success_response(
                data=AdminUserDetailSerializer(user).data,
                message=f"User {user.email} suspended.",
            )
        except Exception as exc:
            return self.error_response(str(exc))

    @action(detail=True, methods=['post'], url_path='activate')
    def activate(self, request, pk=None):
        """Re-activate a suspended user account."""
        target = self.get_object()
        try:
            user = AdminUserService.reactivate_user(request.user, target)
            return self.success_response(
                data=AdminUserDetailSerializer(user).data,
                message=f"User {user.email} activated.",
            )
        except Exception as exc:
            return self.error_response(str(exc))

    @action(detail=True, methods=['post'], url_path='change-role')
    def change_role(self, request, pk=None):
        """
            Change a user's platform role.
            PATCH /api/v1/admin/users/{id}/change-role/
        """
        target     = self.get_object()
        serializer = AdminRoleChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user = AdminUserService.change_role(
                admin_user=request.user,
                target_user=target,
                new_role=serializer.validated_data['role'],
                reason=serializer.validated_data.get('reason', ''),
            )
            return self.success_response(
                data=AdminUserDetailSerializer(user).data,
                message=f"Role changed to '{user.role}'.",
            )
        except PermissionError as exc:
            return self.error_response(str(exc), status.HTTP_403_FORBIDDEN)
        except Exception as exc:
            return self.error_response(str(exc))

    @action(detail=True, methods=['post'], url_path='send-email')
    def send_email_to_user(self, request, pk=None):
        """Send a targeted email to this specific user."""
        target     = self.get_object()
        serializer = SendEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            log = AdminEmailService.send_to_user(
                sent_by=request.user,
                recipient_id=str(target.id),
                **{k: v for k, v in serializer.validated_data.items()
                   if k not in ('recipient_id', 'recipient_email')},
            )
            return self.success_response(
                data=AdminEmailLogSerializer(log).data,
                message="Email queued for delivery.",
            )
        except Exception as exc:
            return self.error_response(str(exc))

    @action(detail=True, methods=['post'], url_path='send-message')
    def send_chat_message(self, request, pk=None):
        """Send an in-app admin message to this specific user."""
        target     = self.get_object()
        serializer = AdminChatSendSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            msg = AdminChatService.send_message(
                sender=request.user,
                recipient_id=str(target.id),
                subject=serializer.validated_data.get('subject', ''),
                content=serializer.validated_data['content'],
                priority=serializer.validated_data.get('priority', 'normal'),
            )
            return self.success_response(
                data=AdminChatMessageSerializer(msg).data,
                message="Message sent.",
                status_code=status.HTTP_201_CREATED,
            )
        except Exception as exc:
            return self.error_response(str(exc))

    @action(detail=True, methods=['get'], url_path='notes')
    def get_notes(self, request, pk=None):
        """List admin notes for this user."""
        target = self.get_object()
        notes  = AdminNoteService.get_notes_for('user', str(target.id))
        return Response(AdminNoteSerializer(notes, many=True).data)


# ─── Email Templates ViewSet ──────────────────────────────────────────────────

class AdminEmailTemplateViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """CRUD /api/v1/admin/email-templates/"""
    queryset           = AdminEmailTemplate.objects.all()
    serializer_class   = AdminEmailTemplateSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]
    pagination_class   = StandardPagination

    def get_serializer_class(self):
        if self.action == 'list':
            return AdminEmailTemplateLiteSerializer
        return AdminEmailTemplateSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=False, methods=['get'], url_path='active')
    def active_templates(self, request):
        """List only active templates — for select dropdowns in UI."""
        templates = AdminEmailTemplate.objects.filter(is_active=True)
        return Response(AdminEmailTemplateLiteSerializer(templates, many=True).data)


# ─── Email Sending Views ──────────────────────────────────────────────────────

class AdminSendEmailView(ActionResponseMixin, APIView):
    """POST /api/v1/admin/email/send/ — Single targeted email."""
    permission_classes = [IsAuthenticated, IsAdminUser]

    def post(self, request):
        serializer = SendEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            log = AdminEmailService.send_to_user(
                sent_by=request.user,
                **serializer.validated_data,
            )
            return self.success_response(
                data=AdminEmailLogSerializer(log).data,
                message="Email queued for delivery.",
            )
        except ValueError as exc:
            return self.error_response(str(exc))
        except Exception as exc:
            logger.error(f"AdminSendEmail failed: {exc}", exc_info=True)
            return self.error_response("Failed to queue email.")


class AdminBulkEmailView(ActionResponseMixin, APIView):
    """POST /api/v1/admin/email/bulk/ — Bulk email to role or user list."""
    permission_classes = [IsAuthenticated, IsAdminUser]

    def post(self, request):
        serializer = BulkEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            bulk_id = AdminEmailService.send_bulk(
                sent_by=request.user,
                **serializer.validated_data,
            )
            return self.success_response(
                data={'bulk_send_id': bulk_id},
                message="Bulk email queued for delivery.",
                status_code=status.HTTP_202_ACCEPTED,
            )
        except ValueError as exc:
            return self.error_response(str(exc))
        except Exception as exc:
            logger.error(f"AdminBulkEmail failed: {exc}", exc_info=True)
            return self.error_response("Failed to queue bulk email.")


# ─── Email Log ViewSet ────────────────────────────────────────────────────────

class AdminEmailLogViewSet(LoggingMixin, viewsets.ReadOnlyModelViewSet):
    """GET /api/v1/admin/email-logs/"""
    queryset           = AdminEmailLog.objects.select_related('sent_by', 'recipient', 'template')
    serializer_class   = AdminEmailLogSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]
    pagination_class   = StandardPagination

    def get_queryset(self):
        qs = super().get_queryset().order_by('-created_at')
        p  = self.request.query_params
        if status_filter := p.get('status'):         qs = qs.filter(status=status_filter)
        if recipient_email := p.get('recipient_email'): qs = qs.filter(recipient_email__icontains=recipient_email)
        if bulk_id := p.get('bulk_send_id'):         qs = qs.filter(bulk_send_id=bulk_id)
        if date_from := p.get('date_from'):          qs = qs.filter(created_at__date__gte=date_from)
        if date_to := p.get('date_to'):              qs = qs.filter(created_at__date__lte=date_to)
        return qs


# ─── Admin Chat ViewSet ───────────────────────────────────────────────────────

class AdminChatViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    GET  /api/v1/admin/chat/          — List sent/received admin messages
    POST /api/v1/admin/chat/send/     — Send message to a user
    """
    serializer_class   = AdminChatMessageSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]
    pagination_class   = StandardPagination

    def get_queryset(self):
        user = self.request.user
        return AdminChatMessage.objects.filter(
            sender=user
        ).select_related('sender', 'recipient').order_by('-created_at')

    @action(detail=False, methods=['post'], url_path='send')
    def send(self, request):
        serializer = AdminChatSendSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            msg = AdminChatService.send_message(
                sender=request.user,
                recipient_id=serializer.validated_data['recipient_id'],
                subject=serializer.validated_data.get('subject', ''),
                content=serializer.validated_data['content'],
                priority=serializer.validated_data.get('priority', 'normal'),
            )
            return self.success_response(
                data=AdminChatMessageSerializer(msg).data,
                message="Message sent.",
                status_code=status.HTTP_201_CREATED,
            )
        except ValueError as exc:
            return self.error_response(str(exc))
        except Exception as exc:
            logger.error(f"AdminChat send failed: {exc}", exc_info=True)
            return self.error_response("Failed to send message.")

    @action(detail=False, methods=['get'], url_path='received')
    def received(self, request):
        """Messages received by the current user from admin."""
        msgs = AdminChatMessage.objects.filter(
            recipient=request.user
        ).select_related('sender').order_by('-created_at')
        # Mark as read
        msgs.filter(read=False).update(read=True, read_at=timezone.now())
        page = self.paginate_queryset(msgs)
        if page is not None:
            return self.get_paginated_response(AdminChatMessageSerializer(page, many=True).data)
        return Response(AdminChatMessageSerializer(msgs, many=True).data)

    @action(detail=True, methods=['post'], url_path='mark-read')
    def mark_read(self, request, pk=None):
        msg = self.get_object()
        if msg.recipient != request.user:
            return self.error_response("Not your message.", status.HTTP_403_FORBIDDEN)
        msg.read    = True
        msg.read_at = timezone.now()
        msg.save(update_fields=['read', 'read_at'])
        return self.success_response(message="Marked as read.")


# ─── Admin Notes ViewSet ──────────────────────────────────────────────────────

class AdminNoteViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """CRUD /api/v1/admin/notes/"""
    serializer_class   = AdminNoteSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]
    pagination_class   = StandardPagination

    def get_queryset(self):
        qs = AdminNote.objects.select_related('author').order_by('-is_pinned', '-created_at')
        p  = self.request.query_params
        if resource_type := p.get('resource_type'): qs = qs.filter(resource_type=resource_type)
        if resource_id   := p.get('resource_id'):   qs = qs.filter(resource_id=resource_id)
        return qs

    def get_serializer_class(self):
        if self.action == 'create':
            return AdminNoteCreateSerializer
        return AdminNoteSerializer

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    @action(detail=True, methods=['post'], url_path='pin')
    def toggle_pin(self, request, pk=None):
        note          = self.get_object()
        note.is_pinned = not note.is_pinned
        note.save(update_fields=['is_pinned', 'updated_at'])
        return self.success_response(
            data=AdminNoteSerializer(note).data,
            message=f"Note {'pinned' if note.is_pinned else 'unpinned'}.",
        )


# ─── System Configuration ViewSet ────────────────────────────────────────────

class SystemConfigViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """CRUD /api/v1/admin/system-config/"""
    queryset           = SystemConfiguration.objects.all()
    serializer_class   = SystemConfigurationSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return SystemConfigurationWriteSerializer
        return SystemConfigurationSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        # Non-super-admins cannot see secret configs
        if not is_super_admin(self.request.user):
            qs = qs.filter(is_secret=False)
        return qs

    def perform_create(self, serializer):
        if not is_super_admin(self.request.user):
            raise PermissionError("Only super admins can create configuration entries.")
        serializer.save(updated_by=self.request.user)

    def perform_update(self, serializer):
        if not is_super_admin(self.request.user):
            raise PermissionError("Only super admins can update configuration entries.")
        serializer.save(updated_by=self.request.user)

    def destroy(self, request, *args, **kwargs):
        if not is_super_admin(request.user):
            return self.error_response(
                "Only super admins can delete configuration entries.",
                status.HTTP_403_FORBIDDEN,
            )
        return super().destroy(request, *args, **kwargs)


# ─── Job Moderation ViewSet ───────────────────────────────────────────────────

class AdminJobViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """GET/PATCH /api/v1/admin/jobs/ — Job oversight."""
    permission_classes = [IsAuthenticated, IsAdminUser]
    pagination_class   = StandardPagination

    def get_queryset(self):
        from apps.jobs.models import JobPost
        qs = JobPost.objects.select_related('recruiter').order_by('-created_at')
        p  = self.request.query_params
        if is_active    := p.get('is_active'):    qs = qs.filter(is_active=is_active.lower() == 'true')
        if is_published := p.get('is_published'):  qs = qs.filter(is_published=is_published.lower() == 'true')
        if search       := p.get('search'):        qs = qs.filter(title__icontains=search)
        return qs

    def get_serializer_class(self):
        from apps.jobs.serializers import JobPostSerializer
        return JobPostSerializer

    @action(detail=True, methods=['post'], url_path='publish')
    def publish(self, request, pk=None):
        job              = self.get_object()
        job.is_published = True
        job.is_active    = True
        job.save(update_fields=['is_published', 'is_active', 'updated_at'])

        from apps.analytics.services import AuditService
        AuditService.log(request.user, 'job.published', 'job', 'JobPost', job.id)
        return self.success_response(message=f"Job '{job.title}' published.")

    @action(detail=True, methods=['post'], url_path='unpublish')
    def unpublish(self, request, pk=None):
        job              = self.get_object()
        job.is_published = False
        job.is_active    = False
        job.save(update_fields=['is_published', 'is_active', 'updated_at'])

        from apps.analytics.services import AuditService
        AuditService.log(request.user, 'job.unpublished', 'job', 'JobPost', job.id)
        return self.success_response(message=f"Job '{job.title}' unpublished.")


# ─── Application Oversight ViewSet ───────────────────────────────────────────

class AdminApplicationViewSet(LoggingMixin, ActionResponseMixin, viewsets.ReadOnlyModelViewSet):
    """GET /api/v1/admin/applications/ — Read-only application oversight."""
    permission_classes = [IsAuthenticated, IsAdminUser]
    pagination_class   = StandardPagination

    def get_queryset(self):
        from apps.applications.models import Application
        qs = Application.objects.select_related('candidate', 'job', 'approved_by')
        p  = self.request.query_params
        if stage  := p.get('stage'):  qs = qs.filter(stage=stage)
        if status := p.get('status'): qs = qs.filter(status=status)
        if job_id := p.get('job_id'): qs = qs.filter(job_id=job_id)
        return qs.order_by('-created_at')

    def get_serializer_class(self):
        from apps.applications.serializers import ApplicationSerializer
        return ApplicationSerializer