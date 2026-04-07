"""
server/apps/recruiters/views.py
"""
import logging
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsRecruiterOrAdmin, IsAdminUser
from .models import Company, RecruiterProfile, HiringTeam
from .serializers import (
    CompanySerializer, CompanyWriteSerializer,
    RecruiterProfileSerializer, RecruiterProfileWriteSerializer,
    HiringTeamSerializer, HiringTeamWriteSerializer,
)

logger = logging.getLogger('apps.recruiters')


class CompanyViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    /api/v1/recruiters/companies/

    GET    list/retrieve  — any authenticated user
    POST   create         — admin only
    PATCH  update         — admin only
    DELETE destroy        — admin only
    """
    queryset = Company.objects.prefetch_related('recruiters', 'teams')

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return CompanyWriteSerializer
        return CompanySerializer

    def get_permissions(self):
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAdminUser()]
        return [IsAuthenticated()]


class RecruiterProfileViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    /api/v1/recruiters/profiles/

    Recruiter role  — can only see and edit their own profile.
    Admin role      — can see and edit all profiles.

    me/  — shortcut to retrieve the authenticated recruiter's own profile.
    """
    queryset           = RecruiterProfile.objects.select_related('user', 'company')
    permission_classes = [IsAuthenticated, IsRecruiterOrAdmin]

    def get_serializer_class(self):
        if self.action in ('update', 'partial_update'):
            return RecruiterProfileWriteSerializer
        return RecruiterProfileSerializer

    def get_queryset(self):
        user = self.request.user
        if user.role in ('admin', 'super_admin'):
            return super().get_queryset()
        return super().get_queryset().filter(user=user)

    def get_permissions(self):
        if self.action == 'destroy':
            return [IsAdminUser()]
        return [IsAuthenticated(), IsRecruiterOrAdmin()]

    @action(detail=False, methods=['get'], url_path='me',
            permission_classes=[IsAuthenticated, IsRecruiterOrAdmin])
    def my_profile(self, request):
        """
        GET /api/v1/recruiters/profiles/me/
        Returns the authenticated recruiter's own full profile.
        """
        profile = get_object_or_404(RecruiterProfile, user=request.user)
        return Response(RecruiterProfileSerializer(profile).data)

    @action(detail=False, methods=['patch'], url_path='me/update',
            permission_classes=[IsAuthenticated, IsRecruiterOrAdmin])
    def update_my_profile(self, request):
        """
        PATCH /api/v1/recruiters/profiles/me/update
        Update the authenticated recruiter's own editable profile fields.
        company and user cannot be changed through this endpoint.
        """
        profile = get_object_or_404(RecruiterProfile, user=request.user)
        serializer = RecruiterProfileWriteSerializer(
            profile, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        logger.info("recruiter_profile_self_updated",
                    extra={"user_id": str(request.user.id)})
        return Response(RecruiterProfileSerializer(profile).data)


class HiringTeamViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    /api/v1/recruiters/teams/

    List / retrieve — any recruiter or admin.
    Create / update / delete — recruiter or admin.

    On create, members can be supplied as a list of RecruiterProfile UUIDs.
    On update, the member list is replaced (members not in the new list are removed).
    """
    queryset           = HiringTeam.objects.prefetch_related('members__recruiter__user')
    permission_classes = [IsAuthenticated, IsRecruiterOrAdmin]

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return HiringTeamWriteSerializer
        return HiringTeamSerializer