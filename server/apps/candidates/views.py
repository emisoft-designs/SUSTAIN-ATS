"""
apps/candidates/views.py

FIX (2026-03-21):
  - Added explicit ordering to all ViewSet querysets that feed paginated
    responses to silence UnorderedObjectListWarning and prevent inconsistent
    pagination results.
  - DocumentUploadView: improved error handling for missing Supabase bucket,
    returning a clear 400 instead of a raw 404 JSON blob from Supabase.
"""
import logging
from django.utils import timezone
from rest_framework import viewsets, status, generics
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsInternalStaff, IsCandidate

from .services import BucketNotFoundError, InsufficientProfileDataError
from .models import (
    CandidateProfile, CandidateSkill, WorkExperience, Education,
    Project, Certification, CandidateLanguage,
    CandidateVerification,
)
from .serializers import (
    CandidateProfileSerializer, CandidateProfileSummarySerializer,
    CandidateSkillSerializer, WorkExperienceSerializer,
    EducationSerializer, ProjectSerializer, CertificationSerializer,
    CandidateLanguageSerializer,
    CandidateVerificationSerializer, CandidateVerificationSummarySerializer,
)

logger = logging.getLogger('apps.candidates')


# ── Profile ───────────────────────────────────────────────────────────────────

class CandidateProfileViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    /api/v1/candidates/profiles/
    - Candidates manage their own profile.
    - Internal staff can list & read all profiles.
    """
    permission_classes = [IsAuthenticated]

    # Explicit ordering prevents UnorderedObjectListWarning on paginated lists
    queryset = CandidateProfile.objects.select_related('user').order_by('-created_at')

    def get_serializer_class(self):
        if self.action == 'list':
            return CandidateProfileSummarySerializer
        return CandidateProfileSerializer

    def get_queryset(self):
        qs   = super().get_queryset()
        user = self.request.user
        if user.is_internal:
            return qs
        return qs.filter(user=user)

    @action(detail=False, methods=['get', 'patch'], url_path='me')
    def me(self, request):
        """Shortcut: GET or PATCH the current user's profile."""
        profile, _ = CandidateProfile.objects.get_or_create(user=request.user)
        if request.method == 'PATCH':
            serializer = CandidateProfileSerializer(
                profile, data=request.data, partial=True
            )
            serializer.is_valid(raise_exception=True)
            serializer.save()
            # Re-generate the harmonized CV whenever the profile is updated.
            try:
                from .tasks import generate_harmonized_cv
                generate_harmonized_cv.delay(str(request.user.id))
            except Exception as exc:
                logger.warning(f"Harmonized CV generation queue failed: {exc}")
            return self.success_response(
                data=serializer.data,
                message="Profile updated successfully.",
            )
        return Response(CandidateProfileSerializer(profile).data)

    @action(detail=False, methods=['post'], url_path='me/generate-bio')
    def generate_bio(self, request):
        """Delegate to GenerateBioView logic — kept here for router convenience."""
        from .services import generate_professional_bio
        profile = CandidateProfile.objects.filter(user=request.user).first()
        if not profile:
            return self.error_response("Profile not found.")
        try:
            bio = generate_professional_bio(profile)
            return self.success_response(data={'bio': bio})
        except InsufficientProfileDataError as exc:
            return self.error_response(str(exc), status_code=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            logger.error(f"Bio generation failed: {exc}", exc_info=True)
            return self.error_response("Bio generation failed. Please try again.")


# ── Sub-profile resources ─────────────────────────────────────────────────────

class _OwnedSubResourceMixin:
    """
    Mixin for sub-resources (Skill, Experience, etc.) that belong to the
    current user's CandidateProfile.

    Provides:
      - get_queryset: filter to the logged-in user only
      - perform_create: attach the profile automatically
    """
    permission_classes = [IsAuthenticated]

    def _get_profile(self):
        return CandidateProfile.objects.get(user=self.request.user)

    def get_queryset(self):
        # Each sub-resource model has a ForeignKey called `candidate` that
        # points to CandidateProfile.
        return (
            super()
            .get_queryset()
            .filter(candidate__user=self.request.user)
        )

    def perform_create(self, serializer):
        serializer.save(candidate=self._get_profile())


class CandidateSkillViewSet(_OwnedSubResourceMixin, ActionResponseMixin, viewsets.ModelViewSet):
    # FIX: explicit ordering to prevent UnorderedObjectListWarning
    queryset           = CandidateSkill.objects.select_related('skill').order_by('skill__name')
    serializer_class   = CandidateSkillSerializer
    permission_classes = [IsAuthenticated]


class WorkExperienceViewSet(_OwnedSubResourceMixin, ActionResponseMixin, viewsets.ModelViewSet):
    # FIX: order by most recent first — natural UX order for experience lists
    queryset         = WorkExperience.objects.order_by('-start_date')
    serializer_class = WorkExperienceSerializer


class EducationViewSet(_OwnedSubResourceMixin, ActionResponseMixin, viewsets.ModelViewSet):
    # FIX: order by most recent first
    queryset         = Education.objects.order_by('-end_year', '-start_year')
    serializer_class = EducationSerializer


class ProjectViewSet(_OwnedSubResourceMixin, ActionResponseMixin, viewsets.ModelViewSet):
    # FIX: order by creation date descending
    queryset         = Project.objects.order_by('-created_at')
    serializer_class = ProjectSerializer


class CertificationViewSet(_OwnedSubResourceMixin, ActionResponseMixin, viewsets.ModelViewSet):
    # FIX: order by year descending, then name
    queryset         = Certification.objects.order_by('-year', 'name')
    serializer_class = CertificationSerializer


class CandidateLanguageViewSet(_OwnedSubResourceMixin, ActionResponseMixin, viewsets.ModelViewSet):
    # FIX: explicit ordering — this was the model named in the warning log
    queryset         = CandidateLanguage.objects.order_by('language')
    serializer_class = CandidateLanguageSerializer


# ── Document upload ───────────────────────────────────────────────────────────

ALLOWED_DOC_TYPES = {'resume', 'cover_letter'}


class DocumentUploadView(ActionResponseMixin, APIView):
    """
    POST   /api/v1/candidates/documents/{doc_type}/upload/
    DELETE /api/v1/candidates/documents/{doc_type}/upload/

    doc_type ∈ { resume, cover_letter }

    FIX: catches Supabase bucket-not-found errors and returns a clear 400
    instead of proxying the raw Supabase 404 JSON to the client.
    """
    permission_classes = [IsAuthenticated]
    parser_classes     = [MultiPartParser, FormParser]

    def post(self, request, doc_type):
        if doc_type not in ALLOWED_DOC_TYPES:
            return self.error_response(
                f"Invalid document type. Allowed: {sorted(ALLOWED_DOC_TYPES)}",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        file = request.FILES.get('file')
        if not file:
            return self.error_response(
                "No file provided.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        try:
            from .services import upload_candidate_document
            url = upload_candidate_document(request.user, doc_type, file)
        except BucketNotFoundError as exc:
            logger.error(f"Supabase bucket missing for doc_type={doc_type}: {exc}")
            return self.error_response(
                "Document storage is not configured correctly. "
                "Please contact support. (Bucket not found)",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except Exception as exc:
            logger.error(f"Document upload failed: {exc}", exc_info=True)
            return self.error_response(
                "Upload failed. Please try again.",
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        # Persist the URL on the profile
        profile, _ = CandidateProfile.objects.get_or_create(user=request.user)
        field_map  = {'resume': 'resume_url', 'cover_letter': 'cover_letter_url'}
        setattr(profile, field_map[doc_type], url)
        profile.save(update_fields=[field_map[doc_type], 'updated_at'])

        # Queue CV processing if this is a resume upload.
        # generate_harmonized_cv is intentionally NOT queued here — it is
        # triggered at the end of process_cv_with_llm after the profile has
        # been fully populated, so the harmonized CV reflects the extracted data.
        if doc_type == 'resume':
            try:
                from .tasks import process_cv_with_llm
                process_cv_with_llm.delay(str(request.user.id), url)
            except Exception as exc:
                logger.warning(f"CV processing queue failed: {exc}")

        return self.success_response(
            data={'url': url},
            message="Document uploaded successfully.",
        )

    def delete(self, request, doc_type):
        if doc_type not in ALLOWED_DOC_TYPES:
            return self.error_response(
                f"Invalid document type. Allowed: {sorted(ALLOWED_DOC_TYPES)}",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        try:
            from .services import delete_candidate_document
            delete_candidate_document(request.user, doc_type)
        except Exception as exc:
            logger.error(f"Document delete failed: {exc}", exc_info=True)
            return self.error_response("Delete failed.")

        profile, _ = CandidateProfile.objects.get_or_create(user=request.user)
        field_map  = {'resume': 'resume_url', 'cover_letter': 'cover_letter_url'}
        # Use empty string, not None — the DB column is NOT NULL.
        setattr(profile, field_map[doc_type], '')
        profile.save(update_fields=[field_map[doc_type]])

        return Response(status=status.HTTP_204_NO_CONTENT)


# ── CV generation (frontend PDF render) ──────────────────────────────────────

class CVGenerateView(ActionResponseMixin, APIView):
    """GET /api/v1/candidates/documents/generate-cv/"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = CandidateProfile.objects.filter(user=request.user).first()
        if not profile:
            return self.error_response("Profile not found.", status_code=404)
        return Response(CandidateProfileSerializer(profile).data)


# ── AI bio generation ─────────────────────────────────────────────────────────

class GenerateBioView(ActionResponseMixin, APIView):
    """POST /api/v1/candidates/profiles/me/generate-bio/"""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        profile = CandidateProfile.objects.filter(user=request.user).first()
        if not profile:
            return self.error_response("Profile not found.")
        try:
            from .services import generate_professional_bio
            bio = generate_professional_bio(profile)
            return self.success_response(data={'bio': bio})
        except InsufficientProfileDataError as exc:
            return self.error_response(str(exc), status_code=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            logger.error(f"Bio generation failed: {exc}", exc_info=True)
            return self.error_response("Bio generation failed. Please try again.")


# ── Verification ──────────────────────────────────────────────────────────────

class CandidateVerificationViewSet(
    LoggingMixin, ActionResponseMixin, viewsets.ReadOnlyModelViewSet
):
    """Internal staff only — full verification record with check logs."""
    # FIX: explicit ordering
    queryset           = CandidateVerification.objects.select_related(
        'candidate'
    ).prefetch_related('check_logs').order_by('-created_at')
    serializer_class   = CandidateVerificationSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]

    @action(detail=True, methods=['post'], url_path='recheck')
    def trigger_recheck(self, request, pk=None):
        """Manually trigger a background check re-run."""
        verification = self.get_object()
        try:
            from .tasks import run_background_check
            run_background_check.delay(str(verification.candidate_id))
            return self.success_response(message="Background check re-queued.")
        except Exception as exc:
            logger.error(f"Recheck trigger failed: {exc}", exc_info=True)
            return self.error_response("Failed to queue re-check.")


class MyVerificationView(ActionResponseMixin, APIView):
    """
    GET  /api/v1/candidates/verifications/me/          → candidate's own summary
    POST /api/v1/candidates/verifications/me/request-recheck/ → request re-check
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            verification = CandidateVerification.objects.get(candidate=request.user)
        except CandidateVerification.DoesNotExist:
            return Response({
                'overall_status': CandidateVerification.Status.PENDING,
                'message': 'Verification has not been initiated yet.',
            })
        return Response(CandidateVerificationSummarySerializer(verification).data)

    def post(self, request):
        try:
            from .tasks import run_background_check
            run_background_check.delay(str(request.user.id))
            return self.success_response(message="Re-check requested.")
        except Exception as exc:
            logger.error(f"Candidate re-check request failed: {exc}", exc_info=True)
            return self.error_response("Could not queue re-check. Please try again.")


# BucketNotFoundError is imported from .services at the top of this file.