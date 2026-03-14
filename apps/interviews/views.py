"""
server/apps/interviews/views.py
"""
import logging
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsInterviewer, IsInternalStaff, IsCandidate, IsRecruiterOrAdmin
from .models import (
    InterviewProcess, QuestionBank, WrittenAssessment,
    LiveInterview, InterviewAvailabilitySlot, InterviewRescheduleRequest,
    InterviewerProfile,
)
from .serializers import (
    InterviewProcessSerializer, QuestionBankSerializer, QuestionSelectionSerializer,
    WrittenAssessmentSerializer, LiveInterviewSerializer,
    InterviewAvailabilitySlotSerializer, RescheduleRequestSerializer,
    HumanScoreSerializer, SlotSelectionSerializer,
    InterviewerProfileSerializer, InterviewerProfileUpdateSerializer,
)
from .services import InterviewService

logger = logging.getLogger('apps.interviews')


class InterviewProcessViewSet(LoggingMixin, ActionResponseMixin, viewsets.ReadOnlyModelViewSet):
    """
    Read-only overview of interview processes.
    Interviewers and candidates can view their own processes.
    """
    queryset           = InterviewProcess.objects.select_related('application').prefetch_related(
        'question_bank', 'written_assessment', 'live_interviews',
    )
    serializer_class   = InterviewProcessSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs   = super().get_queryset()
        if user.is_internal:
            return qs
        return qs.filter(application__candidate=user)

    @action(detail=True, methods=['post'], permission_classes=[IsInterviewer, IsInternalStaff], url_path='select-questions')
    def select_questions(self, request, pk=None):
        """Interviewer selects questions from AI-generated bank."""
        process    = self.get_object()
        serializer = QuestionSelectionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            count = InterviewService.select_questions(
                process=process,
                question_ids=serializer.validated_data['question_ids'],
                selected_by=request.user,
            )
            return self.success_response(message=f"{count} questions selected.")
        except Exception as exc:
            logger.error(f"Question selection failed: {exc}", exc_info=True)
            return self.error_response("Failed to select questions.")

    @action(detail=True, methods=['post'], permission_classes=[IsInternalStaff], url_path='schedule-live')
    def schedule_live_interview(self, request, pk=None):
        """Schedule a live interview session with available time slots."""
        process    = self.get_object()
        slots      = request.data.get('slots', [])
        try:
            interview = InterviewService.schedule_live_interview(
                process=process,
                scheduled_at=request.data.get('scheduled_at', timezone.now()),
                duration_min=request.data.get('duration_min', 60),
                meeting_link=request.data.get('meeting_link', ''),
                slots=slots,
            )
            return self.success_response(
                data=LiveInterviewSerializer(interview).data,
                message="Live interview scheduled.",
                status_code=status.HTTP_201_CREATED,
            )
        except Exception as exc:
            logger.error(f"Schedule live interview failed: {exc}", exc_info=True)
            return self.error_response("Failed to schedule interview.")


class LiveInterviewViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    Manage live interview sessions.
    """
    queryset           = LiveInterview.objects.select_related('process').prefetch_related('panelists', 'availability_slots')
    serializer_class   = LiveInterviewSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs   = super().get_queryset()
        if user.is_internal:
            return qs
        return qs.filter(process__application__candidate=user)

    @action(detail=True, methods=['post'], permission_classes=[IsCandidate], url_path='select-slot')
    def select_slot(self, request, pk=None):
        """Candidate selects a preferred interview time slot."""
        interview  = self.get_object()
        serializer = SlotSelectionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            slot = InterviewService.candidate_select_slot(
                interview=interview,
                slot_id=serializer.validated_data['slot_id'],
                candidate=request.user,
            )
            return self.success_response(
                data=InterviewAvailabilitySlotSerializer(slot).data,
                message="Slot selected successfully.",
            )
        except Exception as exc:
            logger.error(f"Slot selection failed: {exc}", exc_info=True)
            return self.error_response("Failed to select slot.")

    @action(detail=True, methods=['post'], permission_classes=[IsCandidate], url_path='reschedule')
    def request_reschedule(self, request, pk=None):
        """Candidate requests to reschedule this interview."""
        interview  = self.get_object()
        serializer = RescheduleRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            req = InterviewService.request_reschedule(
                interview=interview,
                candidate=request.user,
                reason=serializer.validated_data['reason'],
            )
            return self.success_response(
                data=RescheduleRequestSerializer(req).data,
                message="Reschedule request submitted.",
                status_code=status.HTTP_201_CREATED,
            )
        except Exception as exc:
            logger.error(f"Reschedule request failed: {exc}", exc_info=True)
            return self.error_response("Failed to submit reschedule request.")

    @action(detail=True, methods=['post'], permission_classes=[IsInterviewer], url_path='score')
    def submit_human_score(self, request, pk=None):
        """Human interviewer submits their score for this live interview."""
        interview  = self.get_object()
        serializer = HumanScoreSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            updated = InterviewService.record_human_score(
                interview=interview,
                score=serializer.validated_data['score'],
                notes=serializer.validated_data.get('notes', ''),
                by_user=request.user,
            )
            return self.success_response(
                data=LiveInterviewSerializer(updated).data,
                message="Score submitted.",
            )
        except Exception as exc:
            logger.error(f"Human score submission failed: {exc}", exc_info=True)
            return self.error_response("Failed to submit score.")

    @action(detail=True, methods=['get'], permission_classes=[IsInternalStaff], url_path='reschedule-requests')
    def list_reschedule_requests(self, request, pk=None):
        """List reschedule requests for this interview."""
        interview = self.get_object()
        requests  = InterviewRescheduleRequest.objects.filter(interview=interview)
        return Response(RescheduleRequestSerializer(requests, many=True).data)


class WrittenAssessmentViewSet(LoggingMixin, ActionResponseMixin, viewsets.ReadOnlyModelViewSet):
    """Candidates view and submit written assessments."""
    queryset           = WrittenAssessment.objects.select_related('process').prefetch_related('answers')
    serializer_class   = WrittenAssessmentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs   = super().get_queryset()
        if user.is_internal:
            return qs
        return qs.filter(process__application__candidate=user)

    @action(detail=True, methods=['post'], url_path='submit')
    def submit(self, request, pk=None):
        """Candidate submits their written assessment answers."""
        assessment = self.get_object()
        answers    = request.data.get('answers', [])
        if not answers:
            return self.error_response("'answers' list is required.")
        try:
            updated = InterviewService.submit_written_assessment(assessment, answers)
            return self.success_response(
                data=WrittenAssessmentSerializer(updated).data,
                message="Assessment submitted. AI grading in progress.",
            )
        except Exception as exc:
            logger.error(f"Assessment submission failed: {exc}", exc_info=True)
            return self.error_response("Failed to submit assessment.")
    

class InterviewerProfileViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    GET    /api/v1/interviews/interviewer-profiles/        — admin: list all
    GET    /api/v1/interviews/interviewer-profiles/me/     — interviewer: own profile
    PATCH  /api/v1/interviews/interviewer-profiles/me/     — interviewer: update own
    GET    /api/v1/interviews/interviewer-profiles/{id}/   — admin: detail
    """
    queryset           = InterviewerProfile.objects.select_related('user').all()
    serializer_class   = InterviewerProfileSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get_serializer_class(self):
        if self.action in ('update', 'partial_update', 'update_me'):
            return InterviewerProfileUpdateSerializer
        return InterviewerProfileSerializer

    def get_permissions(self):
        if self.action in ('me', 'update_me'):
            return [IsAuthenticated()]
        return super().get_permissions()

    @action(detail=False, methods=['get', 'patch'], url_path='me')
    def me(self, request):
        """Interviewer reads or updates their own profile."""
        profile, _ = InterviewerProfile.objects.get_or_create(user=request.user)
        if request.method == 'GET':
            return Response(InterviewerProfileSerializer(profile).data)
        serializer = InterviewerProfileUpdateSerializer(
            profile, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.success_response(
            data=InterviewerProfileSerializer(profile).data,
            message='Profile updated.',
        )