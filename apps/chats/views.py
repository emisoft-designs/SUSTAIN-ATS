"""
apps/chats/views.py
"""
import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.views import APIView

from core.mixins import ActionResponseMixin, LoggingMixin
from .models import ChatRoom
from .serializers import ChatRoomSerializer, ChatMessageSerializer
from .services import ChatService

logger = logging.getLogger('apps.chats')


class ChatRoomViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    Chat rooms between candidates and recruiters.

    All list/create/retrieve operations are scoped to the authenticated user.
    Messages are accessed via the nested /rooms/{id}/messages/ and /rooms/{id}/send/ actions.
    """
    serializer_class   = ChatRoomSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ChatService.get_rooms_for_user(self.request.user)

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx['request'] = self.request
        return ctx

    def perform_create(self, serializer):
        room, created = ChatService.get_or_create_room(
            candidate=serializer.validated_data.get('candidate'),
            recruiter=serializer.validated_data.get('recruiter'),
            application=serializer.validated_data.get('application'),
        )
        serializer.instance = room

    @action(detail=True, methods=['get'], url_path='messages')
    def list_messages(self, request, pk=None):
        """Retrieve all messages in a chat room and mark unread ones as read."""
        room = self.get_object()
        msgs = ChatService.get_messages(room, reader=request.user)
        return Response(ChatMessageSerializer(msgs, many=True).data)

    @action(detail=True, methods=['post'], url_path='send')
    def send_message(self, request, pk=None):
        """Send a message in this chat room."""
        room    = self.get_object()
        content = request.data.get('content', '')
        try:
            msg = ChatService.send_message(room, sender=request.user, content=content)
            return self.success_response(
                data=ChatMessageSerializer(msg).data,
                message="Message sent.",
                status_code=status.HTTP_201_CREATED,
            )
        except ValueError as exc:
            return self.error_response(str(exc))
        except Exception as exc:
            logger.error(f"Message send failed: {exc}", exc_info=True)
            return self.error_response("Failed to send message.")


# ── AI Assistant ───────────────────────────────────────────────────────────────

class AssistantChatView(ActionResponseMixin, APIView):
    """
    POST /api/v1/chat/assistant/

    Role-aware AI assistant backed by LangChain.
    - Unauthenticated / visitors: answers SUSTAIN programme general questions.
    - Authenticated candidates: also queries their own profile + open jobs.
    - Authenticated recruiters/staff: also queries pipeline stats + candidates.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        message    = (request.data.get('message') or '').strip()
        session_id = (request.data.get('session_id') or 'anon')[:64]
        if not message:
            return self.error_response("message is required.")

        user = request.user if request.user.is_authenticated else None

        try:
            from langchain_core.messages import HumanMessage, SystemMessage
            from langchain.chat_models import init_chat_model
            from django.conf import settings

            system_prompt = self._build_system_prompt(user)
            llm = init_chat_model(settings.LLM_MODEL)

            context_block = self._fetch_context(user, message)
            full_message   = f"{context_block}\n\nUser question: {message}" if context_block else message

            response = llm.invoke([
                SystemMessage(content=system_prompt),
                HumanMessage(content=full_message),
            ])
            reply = response.content

        except Exception as exc:
            logger.error(f"Assistant chat error: {exc}", exc_info=True)
            return self.error_response("Assistant unavailable. Please try again later.")

        return self.success_response(data={'message': reply})

    # ── helpers ──────────────────────────────────────────────────────────────

    def _build_system_prompt(self, user) -> str:
        base = (
            "You are the SUSTAIN ATS AI Assistant for the Seefar Foundation's SUSTAIN Europe "
            "programme — connecting African STEM professionals to opportunities in Germany and Ireland. "
            "Be concise, friendly, and helpful. Answer in plain English. "
            "If you don't know something specific, say so honestly."
        )
        if user is None:
            return base + (
                "\n\nYou are speaking with a visitor (not logged in). "
                "Help them understand the SUSTAIN programme, eligibility, application steps, and how to get started."
            )
        role = getattr(user, 'role', 'unknown')
        if role == 'candidate':
            return base + (
                "\n\nYou are speaking with an authenticated candidate. "
                "You have access to their profile data and available jobs provided below. "
                "Help them understand their application status, improve their profile, "
                "find matching jobs, and navigate the SUSTAIN selection process."
            )
        if role in ('recruiter', 'internal_staff', 'admin', 'super_admin'):
            return base + (
                "\n\nYou are speaking with an authenticated recruiter or staff member. "
                "You have access to pipeline statistics below. "
                "Help them manage candidates, understand pipeline stages, and take action on applications."
            )
        return base

    def _fetch_context(self, user, query: str) -> str:
        """Build a compact context block to inject into the LLM prompt."""
        if user is None:
            return ''

        parts = []
        role  = getattr(user, 'role', '')

        if role == 'candidate':
            try:
                from apps.candidates.models import CandidateProfile
                from apps.applications.models import Application
                profile = CandidateProfile.objects.filter(user=user).first()
                if profile:
                    parts.append(
                        f"Candidate profile: {profile.first_name} {profile.last_name}, "
                        f"headline: {profile.headline or 'N/A'}, location: {profile.location or 'N/A'}."
                    )
                apps = Application.objects.filter(candidate=user).select_related('job').order_by('-applied_at')[:5]
                if apps.exists():
                    app_lines = [
                        f"  - {a.job.title} at {a.job.company_name} | stage: {a.stage}"
                        for a in apps
                    ]
                    parts.append("Recent applications:\n" + "\n".join(app_lines))
            except Exception as exc:
                logger.warning(f"Context fetch (candidate) failed: {exc}")

        elif role in ('recruiter', 'internal_staff', 'admin', 'super_admin'):
            try:
                from apps.applications.models import Application
                from django.db.models import Count
                stage_counts = (
                    Application.objects
                    .values('stage')
                    .annotate(n=Count('id'))
                    .order_by('stage')
                )
                if stage_counts.exists():
                    lines = [f"  {s['stage']}: {s['n']}" for s in stage_counts]
                    parts.append("Current pipeline totals:\n" + "\n".join(lines))
            except Exception as exc:
                logger.warning(f"Context fetch (recruiter) failed: {exc}")

        return "\n\n".join(parts)
