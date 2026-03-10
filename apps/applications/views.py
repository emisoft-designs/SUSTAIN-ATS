"""
apps/applications/views.py
"""
import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsCandidate, IsRecruiterOrAdmin, IsInternalStaff
from core.exceptions import InvalidStageTransitionError
from .models import Application, RecruiterApproval
from .serializers import (
    ApplicationSerializer, ApplicationCreateSerializer,
    StageAdvanceSerializer, RecruiterApprovalSerializer, RecruiterDecisionSerializer,
)
from .services import ApplicationService

logger = logging.getLogger('apps.applications')


class ApplicationViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    Application pipeline endpoint.

    Candidates:  create + list their own applications.
    Internal:    list all, advance stages, record decisions, inspect verification.
    """
    queryset = Application.objects.select_related(
        'candidate', 'job', 'approved_by',
    ).prefetch_related('stage_logs')
    serializer_class   = ApplicationSerializer
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'create':
            return ApplicationCreateSerializer
        return ApplicationSerializer

    def get_queryset(self):
        user = self.request.user
        qs   = super().get_queryset()
        if user.is_internal:
            if job_id := self.request.query_params.get('job_id'):
                qs = qs.filter(job_id=job_id)
            if stage := self.request.query_params.get('stage'):
                qs = qs.filter(stage=stage)
            return qs
        return qs.filter(candidate=user)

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
             Poll GET /applications/{id}/ or listen on the WebSocket for the
             stage_advanced notification.
        422  Candidate's profile is missing required data (education / experience).
             The candidate has been notified.
        400  Invalid stage transition.
        """
        application = self.get_object()
        serializer  = StageAdvanceSerializer(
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

            # If the stage didn't change, the gate queued an async check.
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
                # Candidate missing data — surface as 422 with a distinct status
                return Response(
                    {
                        'status':  'profile_incomplete',
                        'message': err,
                    },
                    status=status.HTTP_422_UNPROCESSABLE_ENTITY,
                )
            return self.error_response(err)

        except Exception as exc:
            logger.error(
                f"Stage advance failed for application {pk}: {exc}", exc_info=True
            )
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
        candidate   = application.candidate

        v_data = None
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

    # ── Trigger manual re-check from application context ──────────────────────

    @action(
        detail=True, methods=['post'],
        permission_classes=[IsInternalStaff],
        url_path='recheck-verification',
    )
    def recheck_verification(self, request, pk=None):
        """
        POST /api/v1/applications/{id}/recheck-verification/
        Manually queue a background re-check for the candidate, scoped to
        this application (stage auto-advances on success).
        Pass {"force": true} to re-run even already-verified sub-checks.
        """
        application = self.get_object()
        force       = bool(request.data.get('force', False))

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
        """Recruiter approves or rejects a candidate; triggers onboarding on hire."""
        application = self.get_object()
        serializer  = RecruiterDecisionSerializer(data=request.data)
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
            logger.error(
                f"Recruiter decision failed for application {pk}: {exc}", exc_info=True
            )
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