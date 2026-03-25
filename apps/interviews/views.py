"""
server/apps/interviews/views.py

Changes  [ADDED]
────────
InterviewerCompanyViewSet  — CRUD for consulting company records.
                             GET: any authenticated user.
                             POST/PATCH/DELETE: admin only.

InterviewerProfileViewSet  — get_serializer_class now routes to the updated
                             InterviewerProfileUpdateSerializer which accepts
                             company and is_consulting_firm fields.

All other viewsets are unchanged.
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
from core.permissions import IsInterviewer, IsInternalStaff, IsCandidate, IsRecruiterOrAdmin, IsAdminUser
from .models import (
    InterviewProcess, QuestionBank, WrittenAssessment,
    LiveInterview, InterviewAvailabilitySlot, InterviewRescheduleRequest,
    InterviewerProfile, InterviewerCompany,
)
from .serializers import (
    InterviewProcessSerializer, QuestionBankSerializer, QuestionSelectionSerializer,
    WrittenAssessmentSerializer, LiveInterviewSerializer,
    InterviewAvailabilitySlotSerializer, RescheduleRequestSerializer,
    HumanScoreSerializer, SlotSelectionSerializer,
    InterviewerProfileSerializer, InterviewerProfileUpdateSerializer,
    InterviewerCompanySerializer, InterviewerCompanyWriteSerializer,  # [ADDED]
)
from .services import InterviewService

logger = logging.getLogger('apps.interviews')


# =============================================================================
# NEW: Interviewer company viewset  [ADDED]
# =============================================================================

class InterviewerCompanyViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    /api/v1/interviews/interviewer-companies/

    GET    list/retrieve  — any authenticated user
    POST   create         — admin only
    PATCH  update         — admin only
    DELETE destroy        — admin only

    Companies are normally created automatically at interviewer registration
    via the signal.  This endpoint allows manual creation (admin panel imports,
    corrections) and provides the UUID needed for
    PATCH /interviewer-profiles/me/ when linking an existing company.
    """
    queryset = InterviewerCompany.objects.prefetch_related('interviewers')

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return InterviewerCompanyWriteSerializer
        return InterviewerCompanySerializer

    def get_permissions(self):
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAdminUser()]
        return [IsAuthenticated()]


# =============================================================================
# Unchanged viewsets
# =============================================================================

class InterviewProcessViewSet(LoggingMixin, ActionResponseMixin, viewsets.ReadOnlyModelViewSet):
    """Read-only overview of interview processes."""
    queryset = InterviewProcess.objects.select_related(
        'application__candidate',
        'application__job',
    ).prefetch_related(
        'question_bank',
        'written_assessment',
        'written_assessment__answers',
        'live_interviews',
        'live_interviews__panelists',
        'live_interviews__availability_slots',
    )
    serializer_class   = InterviewProcessSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs   = super().get_queryset()
        if user.is_internal:
            return qs
        return qs.filter(application__candidate=user)

    @action(detail=True, methods=['post'],
            permission_classes=[IsInterviewer, IsInternalStaff],
            url_path='select-questions')
    def select_questions(self, request, pk=None):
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

    @action(detail=True, methods=['post'],
            permission_classes=[IsInternalStaff],
            url_path='schedule-live')
    def schedule_live_interview(self, request, pk=None):
        process = self.get_object()
        slots   = request.data.get('slots', [])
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
    queryset = LiveInterview.objects.select_related('process').prefetch_related(
        'panelists', 'availability_slots'
    )
    serializer_class   = LiveInterviewSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs   = super().get_queryset()
        if user.is_internal:
            return qs
        return qs.filter(process__application__candidate=user)

    @action(detail=True, methods=['post'],
            permission_classes=[IsCandidate], url_path='select-slot')
    def select_slot(self, request, pk=None):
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

    @action(detail=True, methods=['post'],
            permission_classes=[IsCandidate], url_path='reschedule')
    def request_reschedule(self, request, pk=None):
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

    @action(detail=True, methods=['post'],
            permission_classes=[IsInterviewer], url_path='score')
    def submit_human_score(self, request, pk=None):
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

    @action(detail=True, methods=['get'],
            permission_classes=[IsInternalStaff], url_path='reschedule-requests')
    def list_reschedule_requests(self, request, pk=None):
        interview = self.get_object()
        requests  = InterviewRescheduleRequest.objects.filter(interview=interview)
        return Response(RescheduleRequestSerializer(requests, many=True).data)


class WrittenAssessmentViewSet(LoggingMixin, ActionResponseMixin, viewsets.ReadOnlyModelViewSet):
    queryset = WrittenAssessment.objects.select_related('process').prefetch_related('answers')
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

    The me/ PATCH now accepts company (UUID) and is_consulting_firm to allow
    interviewers to self-link to a consulting company post-registration.
    """
    queryset           = InterviewerProfile.objects.select_related('user', 'company').all()
    serializer_class   = InterviewerProfileSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get_serializer_class(self):
        if self.action in ('update', 'partial_update', 'me') and self.request.method == 'PATCH':
            return InterviewerProfileUpdateSerializer
        return InterviewerProfileSerializer

    def get_permissions(self):
        if self.action in ('me',):
            return [IsAuthenticated()]
        return super().get_permissions()

    @action(detail=False, methods=['get', 'patch'], url_path='me')
    def me(self, request):
        """Interviewer reads or updates their own profile."""
        profile, _ = InterviewerProfile.objects.select_related('company').get_or_create(
            user=request.user
        )
        if request.method == 'GET':
            return Response(InterviewerProfileSerializer(profile).data)

        serializer = InterviewerProfileUpdateSerializer(
            profile, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        # Refresh to get the nested company populated for the response
        profile.refresh_from_db()
        return self.success_response(
            data=InterviewerProfileSerializer(profile).data,
            message='Profile updated.',
        )


# =============================================================================
# AI Interview Assistant Chat
# =============================================================================

class AIChatView(APIView):
    """
    POST /api/v1/interviews/ai-chat/

    Streams a single-turn AI response for the interviewer assistant.

    Request body:
        { "message": "Generate 5 behavioral questions for a senior engineer role" }

    Response:
        {
            "content": "Here are 5 behavioral questions...",
            "questions": [
                { "text": "...", "category": "Behavioral", "difficulty": "medium" }
            ]
        }
    """
    permission_classes = [IsInternalStaff]

    def post(self, request):
        message = (request.data.get('message') or '').strip()
        if not message:
            return Response({'detail': 'message is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            from langchain.chat_models import init_chat_model
            from langchain_core.messages import SystemMessage, HumanMessage
            from langchain_core.output_parsers import JsonOutputParser
            from django.conf import settings

            model_id = getattr(settings, 'LLM_MODEL', 'google_genai:gemini-2.5-flash')
            api_key  = getattr(settings, 'GOOGLE_API_KEY', None)
            llm = init_chat_model(model_id, temperature=0.4, api_key=api_key)

            system_prompt = """You are an expert AI Interview Assistant for SUSTAIN, an EU-funded STEM talent placement programme.
You help interviewers generate tailored interview questions, assess candidate suitability, and provide interview guidance.

When generating questions:
- Return a JSON object with "content" (markdown text) and "questions" (array).
- Each question has: "text" (string), "category" (one of: Technical, Behavioral, Situational, Culture Fit, Problem Solving), "difficulty" (easy, medium, or hard).
- Aim for 5 questions per request unless specified otherwise.
- Questions should be relevant to STEM roles and the SUSTAIN programme context (Nigeria → Germany/Ireland migration pathway).

Always respond with ONLY valid JSON:
{"content": "markdown explanation here", "questions": [{"text": "...", "category": "...", "difficulty": "..."}]}"""

            chain = llm | JsonOutputParser()
            result = chain.invoke([
                SystemMessage(content=system_prompt),
                HumanMessage(content=message),
            ])

            return Response({
                'content': result.get('content', ''),
                'questions': result.get('questions', []),
            })

        except Exception as exc:
            logger.error(f"AIChatView failed: {exc}", exc_info=True)
            return Response(
                {'detail': 'AI assistant is temporarily unavailable. Please try again.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )