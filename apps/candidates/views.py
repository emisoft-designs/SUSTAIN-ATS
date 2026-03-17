"""
apps/candidates/views.py
"""
import logging
import os
import mimetypes
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser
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
        compute_matches_for_candidate.delay(str(instance.id)) # CandidateProfile UUID — task expects profile.id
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


# ─────────────────────────────────────────────────────────────────────────────
# Document upload / delete / CV generate
# ─────────────────────────────────────────────────────────────────────────────

class DocumentUploadView(ActionResponseMixin, APIView):
    """
    Upload or delete a candidate document (CV/resume or cover letter).

    POST   /api/v1/candidates/documents/{doc_type}/upload/
           Accepts multipart/form-data with field 'file'.
           doc_type: 'resume' | 'cover-letter'
           On success for 'resume': triggers process_cv_with_llm Celery task.

    DELETE /api/v1/candidates/documents/{doc_type}/upload/
           Clears the stored URL on the profile (and removes the file from storage).
    """
    parser_classes     = [MultiPartParser, FormParser]
    permission_classes = [IsAuthenticated, IsCandidate]

    MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
    ALLOWED_MIME_TYPES = {
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }
    # Some browsers send less-specific types for DOCX
    ALLOWED_EXTENSIONS = {'.pdf', '.doc', '.docx'}

    def post(self, request, doc_type):
        if doc_type not in ('resume', 'cover-letter'):
            return self.error_response("doc_type must be 'resume' or 'cover-letter'.")

        uploaded = request.FILES.get('file')
        if not uploaded:
            return self.error_response('No file provided.')

        if uploaded.size > self.MAX_FILE_SIZE:
            return self.error_response('File too large. Maximum 10 MB allowed.')

        ext  = os.path.splitext(uploaded.name)[1].lower()
        mime = uploaded.content_type or mimetypes.guess_type(uploaded.name)[0] or ''
        if ext not in self.ALLOWED_EXTENSIONS and mime not in self.ALLOWED_MIME_TYPES:
            return self.error_response(
                'Unsupported file type. Please upload a PDF or DOCX file.'
            )

        profile = get_object_or_404(CandidateProfile, user=request.user)

        try:
            file_url = self._upload_to_storage(uploaded, request.user.id, doc_type)
        except Exception as exc:
            logger.error(
                f"DocumentUploadView: storage upload failed for user {request.user.id}: {exc}",
                exc_info=True,
            )
            return self.error_response('Upload failed. Please try again.')

        field = 'resume_url' if doc_type == 'resume' else 'cover_letter_url'
        setattr(profile, field, file_url)
        profile.save(update_fields=[field, 'updated_at'])

        # Trigger AI CV processing only for resumes
        if doc_type == 'resume':
            from apps.candidates.tasks import process_cv_with_llm
            process_cv_with_llm.delay(str(request.user.id), file_url)

        logger.info(
            f"DocumentUploadView: {doc_type} uploaded for user {request.user.id}"
        )
        return self.success_response(
            data={field: file_url},
            message='Document uploaded. AI processing has begun — your profile will update shortly.' if doc_type == 'resume'
                    else 'Cover letter uploaded successfully.',
        )

    def delete(self, request, doc_type):
        if doc_type not in ('resume', 'cover-letter'):
            return self.error_response("doc_type must be 'resume' or 'cover-letter'.")

        profile = get_object_or_404(CandidateProfile, user=request.user)
        field   = 'resume_url' if doc_type == 'resume' else 'cover_letter_url'

        old_url = getattr(profile, field, '')
        if old_url:
            try:
                self._delete_from_storage(old_url)
            except Exception as exc:
                logger.warning(
                    f"DocumentUploadView: failed to delete {doc_type} from storage: {exc}"
                )

        setattr(profile, field, '')
        profile.save(update_fields=[field, 'updated_at'])
        return self.success_response(message='Document removed.')

    # ── Storage helpers ───────────────────────────────────────────────────────

    @staticmethod
    def _upload_to_storage(file, user_id, doc_type: str) -> str:
        """
        Upload to Supabase Storage; fall back to Django local media storage.
        Returns the public URL of the uploaded file.
        """
        from django.conf import settings

        ext          = os.path.splitext(file.name)[1].lower() or '.pdf'
        storage_path = f'documents/{user_id}/{doc_type}{ext}'
        file_bytes   = file.read()

        try:
            from supabase import create_client
            sb = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
            bucket = 'candidate-documents'
            sb.storage.from_(bucket).upload(
                path=storage_path,
                file=file_bytes,
                file_options={'content-type': file.content_type or 'application/pdf', 'upsert': 'true'},
            )
            return sb.storage.from_(bucket).get_public_url(storage_path)
        except Exception as supabase_exc:
            logger.warning(
                f"Supabase upload failed; using local storage. Error: {supabase_exc}"
            )
            from django.core.files.storage import default_storage
            from django.core.files.base import ContentFile
            saved = default_storage.save(storage_path, ContentFile(file_bytes))
            return request_build_absolute_uri(settings, saved)

    @staticmethod
    def _delete_from_storage(url: str):
        """Attempt to remove a file from Supabase Storage given its public URL."""
        from django.conf import settings
        supabase_url = getattr(settings, 'SUPABASE_URL', '') or ''
        if not supabase_url or supabase_url not in url:
            return
        # Extract path after bucket name in the URL
        bucket = 'candidate-documents'
        marker = f'/{bucket}/'
        idx    = url.find(marker)
        if idx == -1:
            return
        path = url[idx + len(marker):]
        from supabase import create_client
        sb = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
        sb.storage.from_(bucket).remove([path])


def request_build_absolute_uri(settings, path: str) -> str:
    """Build a full media URL for locally stored files."""
    base = getattr(settings, 'MEDIA_URL', '/media/')
    return f"{base}{path}"


class CVGenerateView(ActionResponseMixin, APIView):
    """
    GET /api/v1/candidates/documents/generate-cv/

    Returns the candidate's full profile data structured for CV rendering.
    The frontend renders a print-ready HTML template and exports to PDF via
    the browser's native print API.

    Requires at least MIN_COMPLETION_PCT profile completion.
    """
    permission_classes = [IsAuthenticated, IsCandidate]
    MIN_COMPLETION_PCT = 40

    def get(self, request):
        profile = get_object_or_404(
            CandidateProfile.objects.select_related('user').prefetch_related(
                'skills__skill', 'experiences', 'education',
                'projects', 'certifications', 'languages',
            ),
            user=request.user,
        )

        pct = self._calc_completion(profile)
        if pct < self.MIN_COMPLETION_PCT:
            return self.error_response(
                f'Your profile is {pct}% complete. '
                f'Please add more information before generating a CV '
                f'(minimum {self.MIN_COMPLETION_PCT}% required).',
                status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        data = CandidateProfileSerializer(profile).data
        return self.success_response(data=data, message='CV data ready.')

    @staticmethod
    def _calc_completion(profile) -> int:
        checks = [
            bool(profile.bio),
            bool(profile.headline),
            profile.skills.exists(),
            profile.experiences.exists(),
            profile.education.exists(),
            bool(profile.resume_url),
        ]
        return int(sum(checks) / len(checks) * 100)


# ─────────────────────────────────────────────────────────────────────────────
# AI professional summary generation
# ─────────────────────────────────────────────────────────────────────────────

class GenerateBioView(ActionResponseMixin, APIView):
    """
    Generate an ATS-optimised professional summary from the candidate's
    existing profile data.

    POST /api/v1/candidates/profiles/me/generate-bio/

    Calls the LLM synchronously (text-only, ~1–2 s).
    Returns { bio: "<generated text>" }.
    """
    permission_classes = [IsAuthenticated, IsCandidate]

    def post(self, request):
        profile = get_object_or_404(
            CandidateProfile.objects.select_related('user').prefetch_related(
                'skills__skill', 'experiences', 'education',
                'projects', 'certifications', 'languages',
            ),
            user=request.user,
        )

        try:
            bio = _generate_bio(profile, request.user)
        except Exception as exc:
            logger.error(
                f"GenerateBioView: LLM call failed for user {request.user.id}: {exc}",
                exc_info=True,
            )
            return self.error_response('Failed to generate summary. Please try again.')

        return self.success_response(data={'bio': bio}, message='Summary generated.')


def _generate_bio(profile, user) -> str:
    """
    Build a prompt from the candidate's profile data and invoke the LLM.
    Reuses the same init_chat_models pattern as matching/services.py.
    """
    from langchain.chat_models import init_chat_models
    from langchain_core.messages import HumanMessage
    from django.conf import settings

    # ── Assemble context strings ──────────────────────────────────────────────
    name = user.get_full_name() or user.email

    skills_str = ', '.join(
        f"{cs.skill.name} ({cs.level}, {cs.years_experience}yr)"
        for cs in profile.skills.all()
    ) or 'none listed'

    exp_lines = []
    for e in profile.experiences.order_by('-start_date'):
        end = 'present' if e.current else (e.end_date or 'unknown')
        blurb = f": {e.description[:120]}" if e.description else ''
        exp_lines.append(f"  • {e.title} @ {e.company} ({e.start_date}–{end}){blurb}")
    exp_str = '\n'.join(exp_lines) or '  none listed'

    edu_lines = [
        f"  • {ed.degree} in {ed.field_of_study or 'N/A'} — {ed.school} "
        f"({ed.start_year}–{ed.end_year or 'present'})"
        for ed in profile.education.all()
    ]
    edu_str = '\n'.join(edu_lines) or '  none listed'

    proj_str = ', '.join(p.name for p in profile.projects.all()) or 'none'
    cert_str = ', '.join(
        f"{c.name} ({c.issuer})" for c in profile.certifications.all()
    ) or 'none'
    lang_str = ', '.join(
        f"{la.language} ({la.proficiency})" for la in profile.languages.all()
    ) or 'none'

    prompt = (
        "You are a professional career coach writing an ATS-optimised professional "
        "summary for a candidate profile.\n\n"
        f"Candidate: {name}\n"
        f"Headline: {profile.headline or 'not provided'}\n"
        f"Location: {profile.location or 'not provided'}\n\n"
        f"Skills: {skills_str}\n\n"
        f"Work Experience:\n{exp_str}\n\n"
        f"Education:\n{edu_str}\n\n"
        f"Projects: {proj_str}\n"
        f"Certifications: {cert_str}\n"
        f"Languages: {lang_str}\n\n"
        "INSTRUCTIONS:\n"
        "- Write a concise, compelling professional summary (3–5 sentences, 80–120 words).\n"
        "- Highlight years of experience, key technical skills, and notable achievements.\n"
        "- Use active voice. ATS-friendly keywords. No fluff or filler phrases.\n"
        "- Do NOT invent facts not present in the data above.\n"
        "- Return ONLY the summary text — no labels, no markdown, no preamble.\n"
    )

    model_id = getattr(settings, 'LLM_MODEL', 'google_genai:gemini-2.0-flash')
    llm      = init_chat_models(model_id, temperature=0.3)
    response = llm.invoke([HumanMessage(content=prompt)])
    return response.content.strip()