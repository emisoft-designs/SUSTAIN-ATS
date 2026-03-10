"""
server/apps/recruiters/views.py
"""
import logging
from django.shortcuts import get_object_or_404
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsRecruiterOrAdmin, IsAdminUser
from .models import Company, RecruiterProfile, HiringTeam
from .serializers import CompanySerializer, RecruiterSerializer, HiringTeamSerializer

logger = logging.getLogger('apps.recruiters')


class CompanyViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    queryset           = Company.objects.prefetch_related('recruiters', 'teams')
    serializer_class   = CompanySerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in ('create', 'destroy'):
            return [IsAdminUser()]
        return [IsAuthenticated()]


class RecruiterProfileViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    queryset           = RecruiterProfile.objects.select_related('user', 'company')
    serializer_class   = RecruiterSerializer
    permission_classes = [IsAuthenticated, IsRecruiterOrAdmin]

    def get_queryset(self):
        user = self.request.user
        if user.role in ('admin', 'super_admin'):
            return super().get_queryset()
        return super().get_queryset().filter(user=user)

    @action(detail=False, methods=['get'], url_path='me')
    def my_profile(self, request):
        profile = get_object_or_404(RecruiterProfile, user=request.user)
        return Response(RecruiterSerializer(profile).data)


class HiringTeamViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    queryset           = HiringTeam.objects.prefetch_related('members__recruiter__user')
    serializer_class   = HiringTeamSerializer
    permission_classes = [IsAuthenticated, IsRecruiterOrAdmin]