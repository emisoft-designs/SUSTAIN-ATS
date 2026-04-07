"""
apps/onboarding/views.py
"""
import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsInternalStaff
from .models import OnboardingProcess, OnboardingTask
from .serializers import OnboardingProcessSerializer, OnboardingTaskSerializer
from .services import OnboardingService

logger = logging.getLogger('apps.onboarding')


class OnboardingProcessViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    Onboarding processes — one per hired candidate.

    Internal staff see all processes; candidates see only their own.
    """
    queryset           = OnboardingProcess.objects.prefetch_related('tasks')
    serializer_class   = OnboardingProcessSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_internal:
            return super().get_queryset()
        return super().get_queryset().filter(application__candidate=user)


class OnboardingTaskViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    Individual onboarding tasks (visa, travel, IT setup, etc.).

    Internal staff only — candidates cannot manage tasks directly.
    """
    queryset           = OnboardingTask.objects.select_related('process', 'assigned_to')
    serializer_class   = OnboardingTaskSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]

    @action(detail=True, methods=['post'], url_path='complete')
    def mark_complete(self, request, pk=None):
        """Mark a task as completed and cascade status to parent process."""
        task = self.get_object()
        try:
            OnboardingService.complete_task(task, completed_by=request.user)
            return self.success_response(message="Task marked as completed.")
        except Exception as exc:
            logger.error(f"Task completion failed for {pk}: {exc}", exc_info=True)
            return self.error_response("Failed to mark task as completed.")

    @action(detail=True, methods=['post'], url_path='block')
    def mark_blocked(self, request, pk=None):
        """Mark a task as blocked with an optional reason."""
        task   = self.get_object()
        reason = request.data.get('reason', '')
        try:
            OnboardingService.block_task(task, reason=reason)
            return self.success_response(message="Task marked as blocked.")
        except Exception as exc:
            logger.error(f"Task block failed for {pk}: {exc}", exc_info=True)
            return self.error_response("Failed to mark task as blocked.")
