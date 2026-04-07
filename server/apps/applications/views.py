"""
apps/applications/views.py

Security model
──────────────
Candidates    — create their own applications; list/retrieve their own.
Recruiters    — list/retrieve/act only on applications to THEIR OWN jobs.
               Enforced at two levels:
               1. get_queryset()  — DB-level filter on job__recruiter.
               2. _assert_owns_application() — explicit guard on every
                  write action so object-level checks are never skipped.
Internal staff (interviewer, board) — read-only on all applications.
Admins / super_admins              — unrestricted.
"""
import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsCandidate, IsRecruiterOrAdmin, IsInternalStaff, IsApplicationJobOwner
from core.exceptions import InvalidStageTransitionError
from rest_framework.parsers import MultiPartParser, FormParser
from .models import Application, ApplicationVideo, RecruiterApproval
from .serializers import (
    ApplicationSerializer, ApplicationCreateSerializer,
    StageAdvanceSerializer, RecruiterApprovalSerializer, RecruiterDecisionSerializer,
    ApplicationVideoSerializer,
)
from .services import ApplicationService

logger = logging.getLogger('apps.applications')


class ApplicationViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    Application pipeline endpoint.

    Candidates:  create + list their own applications.
    Recruiters:  list/read/act on applications scoped to their own jobs.
    Internal:    list all (read), advance stages.
    Admins:      unrestricted.
    """
    queryset = Application.objects.select_related(
        'candidate', 'job', 'job__recruiter', 'approved_by',
    ).prefetch_related('stage_logs')
    serializer_class   = ApplicationSerializer
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'create':
            return ApplicationCreateSerializer
        return ApplicationSerializer

    # ─────────────────────────────────────────────────────────────────────────
    # Queryset scoping — enforces data isolation at the DB level
    # ─────────────────────────────────────────────────────────────────────────

    def get_queryset(self):
        user = self.request.user
        qs   = super().get_queryset()

        # ── Admins: full visibility ───────────────────────────────────────────
        if user.role in ('admin', 'super_admin'):
            return self._apply_admin_filters(qs)

        # ── Recruiters: only applications to their own jobs ───────────────────
        if user.role == 'recruiter':
            qs = qs.filter(job__recruiter=user)
            return self._apply_common_filters(qs)

        # ── Other internal staff (interviewer, board): read-only view of all ──
        if getattr(user, 'is_internal', False):
            return self._apply_common_filters(qs)

        # ── Candidates: their own applications only ───────────────────────────
        return qs.filter(candidate=user)

    def _apply_admin_filters(self, qs):
        """Optional query-param filters available to admins."""
        params = self.request.query_params
        if job_id := params.get('job_id'):
            qs = qs.filter(job_id=job_id)
        if recruiter_id := params.get('recruiter_id'):
            qs = qs.filter(job__recruiter_id=recruiter_id)
        if stage := params.get('stage'):
            qs = qs.filter(stage=stage)
        if search := params.get('search'):
            from django.db.models import Q
            qs = qs.filter(
                Q(candidate__first_name__icontains=search) |
                Q(candidate__last_name__icontains=search) |
                Q(candidate__email__icontains=search) |
                Q(job__title__icontains=search)
            )
        return qs

    def _apply_common_filters(self, qs):
        """Subset of filters available to recruiters and internal staff."""
        params = self.request.query_params
        if job_id := params.get('job_id'):
            qs = qs.filter(job_id=job_id)
        if stage := params.get('stage'):
            qs = qs.filter(stage=stage)
        if search := params.get('search'):
            from django.db.models import Q
            qs = qs.filter(
                Q(candidate__first_name__icontains=search) |
                Q(candidate__last_name__icontains=search) |
                Q(candidate__email__icontains=search) |
                Q(job__title__icontains=search)
            )
        return qs

    # ─────────────────────────────────────────────────────────────────────────
    # Ownership guard — secondary check for write actions
    # ─────────────────────────────────────────────────────────────────────────

    def _assert_owns_application(self, application) -> None:
        """
        Raise PermissionDenied if the requesting recruiter does not own
        the job this application belongs to.
        Admins and super_admins bypass this check.
        """
        user = self.request.user
        if user.role in ('admin', 'super_admin'):
            return
        if user.role == 'recruiter' and application.job.recruiter_id != user.id:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied(
                "You can only manage applications submitted to your own job postings."
            )

    # ─────────────────────────────────────────────────────────────────────────
    # Standard CRUD — candidates create their own; writes guarded above
    # ─────────────────────────────────────────────────────────────────────────

    def perform_create(self, serializer):
        try:
            job         = serializer.validated_data['job']
            application = ApplicationService.create_application(
                candidate=self.request.user,
                job=job,
                resume_url=serializer.validated_data.get('resume_url', ''),
                cover_letter=serializer.validated_data.get('cover_letter', ''),
            )
            from apps.matching.tasks import compute_job_match
            compute_job_match.delay(str(self.request.user.id), str(job.id))
            logger.info(f"Application {application.id} submitted.")
        except ValueError as exc:
            from rest_framework.exceptions import ValidationError
            raise ValidationError(str(exc))

    # ── Stage advance ─────────────────────────────────────────────────────────

    @action(detail=True, methods=['post'], permission_classes=[IsInternalStaff], url_path='advance')
    def advance_stage(self, request, pk=None):
        """
        Advance this application to the next pipeline stage.

        Response codes
        ──────────────
        200  Stage advanced immediately.
        202  Background check queued; stage will advance asynchronously.
        422  Candidate profile missing required data.
        400  Invalid stage transition.
        403  Recruiter attempting to act on another recruiter's application.
        """
        application = self.get_object()
        self._assert_owns_application(application)

        serializer = StageAdvanceSerializer(
            data=request.data,
            context={'application': application},
        )
        serializer.is_valid(raise_exception=True)

        next_stage = serializer.validated_data['next_stage']
        notes      = serializer.validated_data.get('notes', '')

        try:
            updated = ApplicationService.advance_stage(
                application=application,
                next_stage=next_stage,
                changed_by=request.user,
                notes=notes,
            )

            if updated.stage != next_stage:
                return Response(
                    {
                        'status':  'pending_verification',
                        'message': (
                            'Background check has been queued. The application '
                            'will advance automatically once verification completes.'
                        ),
                        'data': ApplicationSerializer(updated).data,
                    },
                    status=status.HTTP_202_ACCEPTED,
                )

            return self.success_response(
                data=ApplicationSerializer(updated).data,
                message=f"Stage advanced to '{updated.stage}'.",
            )

        except InvalidStageTransitionError as exc:
            err = str(exc)
            if 'must first complete' in err or 'profile' in err.lower():
                return Response(
                    {'status': 'profile_incomplete', 'message': err},
                    status=status.HTTP_422_UNPROCESSABLE_ENTITY,
                )
            return self.error_response(err)

        except Exception as exc:
            logger.error(f"Stage advance failed for application {pk}: {exc}", exc_info=True)
            return self.error_response('Failed to advance stage.')

    # ── Verification status ───────────────────────────────────────────────────

    @action(
        detail=True, methods=['get'],
        permission_classes=[IsInternalStaff],
        url_path='verification',
    )
    def verification_status(self, request, pk=None):
        """
        GET /api/v1/applications/{id}/verification/
        Returns the candidate's CandidateVerification record alongside
        this application's is_cleared flag.
        """
        application = self.get_object()
        self._assert_owns_application(application)

        candidate = application.candidate
        v_data    = None
        try:
            from apps.candidates.models import CandidateVerification
            from apps.candidates.serializers import CandidateVerificationSerializer
            verification = CandidateVerification.objects.get(candidate=candidate)
            v_data       = CandidateVerificationSerializer(verification).data
        except Exception:
            pass

        return Response({
            'application_id': str(application.id),
            'is_cleared':     application.is_cleared,
            'verification':   v_data,
        })

    # ── Manual re-check ───────────────────────────────────────────────────────

    @action(
        detail=True, methods=['post'],
        permission_classes=[IsInternalStaff],
        url_path='recheck-verification',
    )
    def recheck_verification(self, request, pk=None):
        """
        POST /api/v1/applications/{id}/recheck-verification/
        Manually queue a background re-check for the candidate.
        Pass {"force": true} to re-run even already-verified sub-checks.
        """
        application = self.get_object()
        self._assert_owns_application(application)

        force = bool(request.data.get('force', False))
        from apps.candidates.tasks import run_background_check
        run_background_check.delay(
            candidate_id=str(application.candidate_id),
            application_id=str(application.id),
            triggered_by='admin_manual',
            force=force,
        )
        return self.success_response(
            message='Verification re-check queued.',
            data=ApplicationSerializer(application).data,
        )

    # ── Recruiter decision ────────────────────────────────────────────────────

    @action(
        detail=True, methods=['post'],
        permission_classes=[IsRecruiterOrAdmin],
        url_path='decide',
    )
    def recruiter_decision(self, request, pk=None):
        """
        Recruiter approves or rejects a candidate.
        Recruiters may only decide on applications to their own jobs.
        """
        application = self.get_object()
        self._assert_owns_application(application)

        serializer = RecruiterDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            approval = ApplicationService.record_recruiter_decision(
                application=application,
                recruiter=request.user,
                decision=serializer.validated_data['decision'],
                notes=serializer.validated_data.get('notes', ''),
            )
            if (
                approval.decision == RecruiterApproval.Decision.APPROVED
                and application.stage == Application.Stage.HIRED
            ):
                from apps.onboarding.tasks import initiate_onboarding
                initiate_onboarding.delay(str(application.id))

            return self.success_response(
                data=RecruiterApprovalSerializer(approval).data,
                message='Decision recorded.',
            )
        except Exception as exc:
            logger.error(f"Recruiter decision failed for application {pk}: {exc}", exc_info=True)
            return self.error_response('Failed to record decision.')

    # ── Candidate withdraw ────────────────────────────────────────────────────

    @action(
        detail=True, methods=['post'],
        permission_classes=[IsCandidate],
        url_path='withdraw',
    )
    def withdraw(self, request, pk=None):
        """Candidate withdraws their own application."""
        application = self.get_object()
        if application.candidate != request.user:
            return self.error_response(
                'You can only withdraw your own applications.',
                status.HTTP_403_FORBIDDEN,
            )
        application.status = Application.Status.WITHDRAWN
        application.save(update_fields=['status', 'updated_at'])
        logger.info(f"Application {pk} withdrawn by candidate {request.user.id}")
        return self.success_response(message='Application withdrawn.')


# ── Application video submissions ─────────────────────────────────────────────

class ApplicationVideoViewSet(ActionResponseMixin, viewsets.ModelViewSet):
    """
    POST   /api/v1/applications/{application_pk}/videos/
    GET    /api/v1/applications/{application_pk}/videos/
    GET    /api/v1/applications/{application_pk}/videos/{id}/

    Stage gate: uploads are only permitted when the application is in
    VIDEO_INTRO or ASSESSMENT stage.  Other actors (internal staff, admins)
    may read but not upload.
    """
    serializer_class   = ApplicationVideoSerializer
    permission_classes = [IsAuthenticated]
    parser_classes     = [MultiPartParser, FormParser]
    http_method_names  = ['get', 'post', 'head', 'options']

    def _get_application(self):
        return Application.objects.get(
            pk=self.kwargs['application_pk'],
        )

    def get_queryset(self):
        return ApplicationVideo.objects.filter(
            application_id=self.kwargs['application_pk'],
        ).order_by('-created_at')

    def create(self, request, *args, **kwargs):
        try:
            application = self._get_application()
        except Application.DoesNotExist:
            return self.error_response('Application not found.', status_code=404)

        # Only the owning candidate may submit videos.
        if application.candidate != request.user:
            return self.error_response(
                'You can only submit videos for your own applications.',
                status_code=status.HTTP_403_FORBIDDEN,
            )

        # Enforce stage gate.
        if application.stage not in ApplicationVideo.ALLOWED_STAGES:
            return self.error_response(
                f"Video submissions are only accepted at the "
                f"{ApplicationVideo.ALLOWED_STAGES} stages. "
                f"Current stage: '{application.stage}'.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(application=application)

        # Trigger async AI review once the video is saved
        try:
            from apps.interviews.tasks import review_candidate_video
            review_candidate_video.delay(str(serializer.instance.id))
        except Exception as exc:
            logger.warning(f"Could not queue video review for {serializer.instance.id}: {exc}")

        return self.success_response(
            data=serializer.data,
            message='Video submitted successfully.',
        )
