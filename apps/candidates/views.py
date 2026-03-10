"""
apps/candidates/views.py
"""
import logging
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsCandidate, IsInternalStaff, IsOwnerOrAdmin
from .models import (
    CandidateProfile, CandidateSkill, WorkExperience,
    Education, Project, Certification, CandidateLanguage, CandidateVideo,
    CandidateVerification, VerificationCheckLog,
)
from .serializers import (
    CandidateProfileSerializer, CandidateProfileSummarySerializer,
    CandidateSkillSerializer, WorkExperienceSerializer, EducationSerializer,
    ProjectSerializer, CertificationSerializer, CandidateLanguageSerializer,
    CandidateVideoSerializer,
    CandidateVerificationSerializer, CandidateVerificationSummarySerializer,
)

logger = logging.getLogger('apps.candidates')


# ─────────────────────────────────────────────────────────────────────────────
# Existing views (unchanged logic; verification_status now surfaced via serializer)
# ─────────────────────────────────────────────────────────────────────────────

class CandidateProfileViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    CRUD for candidate profiles.
    Candidates manage their own; internal staff can list/retrieve all.
    """
    queryset = CandidateProfile.objects.select_related('user').prefetch_related(
        'skills__skill', 'experiences', 'education',
        'projects', 'certifications', 'languages', 'videos',
    )
    serializer_class   = CandidateProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'list':
            return CandidateProfileSummarySerializer
        return CandidateProfileSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_internal:
            return self.queryset
        return self.queryset.filter(user=user)

    def perform_create(self, serializer):
        instance = serializer.save(user=self.request.user)
        from apps.matching.tasks import generate_candidate_embedding
        generate_candidate_embedding.delay(str(instance.id))
        logger.info(f"CandidateProfile created for user {self.request.user.id}")

    def perform_update(self, serializer):
        instance = serializer.save()
        from apps.matching.tasks import generate_candidate_embedding, compute_matches_for_candidate
        generate_candidate_embedding.delay(str(instance.id)) # CandidateProfile UUID
        compute_matches_for_candidate.delay(str(instance.user_id)) # User UUID — task expects User.id
        logger.info(
            f"CandidateProfile updated for user {instance.user_id} "
            f"— re-embedding triggered."
        )

    @action(detail=False, methods=['get', 'put', 'patch'], url_path='me')
    def my_profile(self, request):
        """Retrieve or update the current candidate's own profile."""
        profile = get_object_or_404(CandidateProfile, user=request.user)
        if request.method == 'GET':
            return Response(CandidateProfileSerializer(profile).data)
        serializer = CandidateProfileSerializer(
            profile, data=request.data, partial=True,
        )
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return self.success_response(data=serializer.data, message='Profile updated.')


class CandidateSkillViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    serializer_class   = CandidateSkillSerializer
    permission_classes = [IsAuthenticated, IsCandidate]

    def get_queryset(self):
        return CandidateSkill.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile = get_object_or_404(CandidateProfile, user=self.request.user)
        serializer.save(candidate=profile)


class WorkExperienceViewSet(LoggingMixin, viewsets.ModelViewSet):
    serializer_class   = WorkExperienceSerializer
    permission_classes = [IsAuthenticated, IsCandidate]

    def get_queryset(self):
        return WorkExperience.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile = get_object_or_404(CandidateProfile, user=self.request.user)
        serializer.save(candidate=profile)


class EducationViewSet(LoggingMixin, viewsets.ModelViewSet):
    serializer_class   = EducationSerializer
    permission_classes = [IsAuthenticated, IsCandidate]

    def get_queryset(self):
        return Education.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile = get_object_or_404(CandidateProfile, user=self.request.user)
        serializer.save(candidate=profile)


class ProjectViewSet(LoggingMixin, viewsets.ModelViewSet):
    serializer_class   = ProjectSerializer
    permission_classes = [IsAuthenticated, IsCandidate]

    def get_queryset(self):
        return Project.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile = get_object_or_404(CandidateProfile, user=self.request.user)
        serializer.save(candidate=profile)


class CertificationViewSet(LoggingMixin, viewsets.ModelViewSet):
    serializer_class   = CertificationSerializer
    permission_classes = [IsAuthenticated, IsCandidate]

    def get_queryset(self):
        return Certification.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile = get_object_or_404(CandidateProfile, user=self.request.user)
        serializer.save(candidate=profile)


class CandidateLanguageViewSet(LoggingMixin, viewsets.ModelViewSet):
    serializer_class   = CandidateLanguageSerializer
    permission_classes = [IsAuthenticated, IsCandidate]

    def get_queryset(self):
        return CandidateLanguage.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile = get_object_or_404(CandidateProfile, user=self.request.user)
        serializer.save(candidate=profile)


class CandidateVideoViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """Candidate uploads self-introduction or assessment videos."""
    serializer_class   = CandidateVideoSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_internal:
            return CandidateVideo.objects.all().select_related('candidate__user')
        return CandidateVideo.objects.filter(candidate__user=user)

    def perform_create(self, serializer):
        profile  = get_object_or_404(CandidateProfile, user=self.request.user)
        instance = serializer.save(candidate=profile)
        from apps.interviews.tasks import review_candidate_video
        review_candidate_video.delay(str(instance.id))
        logger.info(f"Video {instance.id} uploaded by candidate {self.request.user.id}")


# ─────────────────────────────────────────────────────────────────────────────
# Verification views (new)
# ─────────────────────────────────────────────────────────────────────────────

class CandidateVerificationViewSet(LoggingMixin, ActionResponseMixin, viewsets.ReadOnlyModelViewSet):
    """
    Internal staff — read all verifications, trigger re-checks, override sub-checks.

    GET  /api/v1/candidates/verifications/
    GET  /api/v1/candidates/verifications/{id}/
    POST /api/v1/candidates/verifications/{id}/recheck/
    POST /api/v1/candidates/verifications/{id}/override/
    """
    queryset = CandidateVerification.objects.select_related('candidate').prefetch_related(
        'check_logs',
    )
    serializer_class   = CandidateVerificationSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get_queryset(self):
        qs = super().get_queryset()
        p  = self.request.query_params
        if status_filter := p.get('status'):
            qs = qs.filter(overall_status=status_filter)
        if candidate_id := p.get('candidate_id'):
            qs = qs.filter(candidate_id=candidate_id)
        return qs.order_by('-updated_at')

    @action(detail=True, methods=['post'], url_path='recheck')
    def recheck(self, request, pk=None):
        """
        Queue a full background re-check for this candidate.
        Pass {"force": true} to re-run even already-verified sub-checks.
        """
        verification = self.get_object()
        force        = bool(request.data.get('force', False))

        from apps.candidates.tasks import run_background_check
        run_background_check.delay(
            candidate_id=str(verification.candidate_id),
            triggered_by='admin_manual',
            force=force,
        )
        return self.success_response(
            message=(
                f"Re-check queued for {verification.candidate.get_full_name()}."
                + (" (force=True)" if force else "")
            ),
            data=CandidateVerificationSerializer(verification).data,
        )

    @action(detail=True, methods=['post'], url_path='override')
    def override(self, request, pk=None):
        """
        Manually set a sub-check result without running the automated check.
        Requires admin or super_admin role.

        Body: {
            "sub_check": "education" | "employment",
            "status":    "verified" | "failed" | "manual_review" | "pending",
            "notes":     "reason for override"
        }
        """
        if request.user.role not in ('super_admin', 'admin'):
            return self.error_response(
                'Insufficient privileges.', status.HTTP_403_FORBIDDEN,
            )

        verification = self.get_object()
        sub          = request.data.get('sub_check')
        new_status   = request.data.get('status')
        notes        = request.data.get('notes', '')

        if sub not in ('education', 'employment'):
            return self.error_response("'sub_check' must be 'education' or 'employment'.")
        if new_status not in CandidateVerification.Status.values:
            return self.error_response(
                f"'status' must be one of {CandidateVerification.Status.values}."
            )

        now = timezone.now()
        if sub == 'education':
            verification.education_status = new_status
            verification.education_notes  = notes
            if new_status == CandidateVerification.Status.VERIFIED:
                verification.education_verified_at = now
        else:
            verification.employment_status = new_status
            verification.employment_notes  = notes
            if new_status == CandidateVerification.Status.VERIFIED:
                verification.employment_verified_at = now

        verification._sync_overall()
        verification.save(update_fields=['education_status', 'education_notes', 'education_verified_at',
                                         'employment_status', 'employment_notes', 'employment_verified_at',
                                         'overall_status', 'updated_at',])

        VerificationCheckLog.objects.create(
            verification=verification,
            check_type=sub,
            result=(
                VerificationCheckLog.Result.PASSED
                if new_status == CandidateVerification.Status.VERIFIED
                else VerificationCheckLog.Result.FAILED
            ),
            notes=f'Manual override by {request.user.email}: {notes}',
            triggered_by='admin_override',
        )

        try:
            from apps.analytics.services import AuditService
            AuditService.log(
                actor=request.user,
                action='verification.manual_override',
                category='user',
                resource_type='CandidateVerification',
                resource_id=verification.id,
                details={'sub_check': sub, 'new_status': new_status, 'notes': notes},
            )
        except Exception:
            pass

        return self.success_response(
            data=CandidateVerificationSerializer(verification).data,
            message=f"{sub.title()} check overridden to '{new_status}'.",
        )


class MyVerificationView(ActionResponseMixin, APIView):
    """
    Candidate's own verification summary.

    Only accessible by users with the candidate role.
    GET  /api/v1/candidates/verifications/me/
         Returns current sub-check statuses and any missing profile fields.

    POST /api/v1/candidates/verifications/me/request-recheck/
         Candidate explicitly requests a re-check after updating their profile.
         Useful when a previous check FAILED and they have since corrected the data.
    """
    permission_classes = [IsAuthenticated, IsCandidate]

    def get(self, request):
        verification, _ = CandidateVerification.objects.get_or_create(
            candidate=request.user,
        )
        return Response(CandidateVerificationSummarySerializer(verification).data)

    def post(self, request):
        from apps.candidates.tasks import run_background_check
        run_background_check.delay(
            candidate_id=str(request.user.id),
            triggered_by='candidate_request',
            force=False,
        )
        return self.success_response(
            message=(
                'Re-check requested. You will be notified once verification '
                'is complete — this usually takes a few minutes.'
            ),
        )