"""
server/apps/onboarding/views.py
"""
import logging
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsInternalStaff
from .models import OnboardingProcess, OnboardingTask
from .serializers import OnboardingProcessSerializer, OnboardingTaskSerializer

logger = logging.getLogger('apps.onboarding')


class OnboardingProcessViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    queryset           = OnboardingProcess.objects.prefetch_related('tasks')
    serializer_class   = OnboardingProcessSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_internal:
            return super().get_queryset()
        return super().get_queryset().filter(application__candidate=user)


class OnboardingTaskViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    queryset           = OnboardingTask.objects.select_related('process', 'assigned_to')
    serializer_class   = OnboardingTaskSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]

    @action(detail=True, methods=['post'], url_path='complete')
    def mark_complete(self, request, pk=None):
        task = self.get_object()
        task.status       = OnboardingTask.Status.COMPLETED
        task.completed_at = timezone.now()
        task.save(update_fields=['status', 'completed_at'])
        return self.success_response(message="Task marked as completed.")