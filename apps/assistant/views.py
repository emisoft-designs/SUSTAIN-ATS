"""
apps/assistant/views.py

Three view groups:

  AssistantChatView          POST /api/v1/assistant/chat/
    Open to all (AllowAny).  Resolves the user from the session cookie if
    present.  Delegates entirely to AssistantService.reply().

  KnowledgeDocumentViewSet   /api/v1/assistant/knowledge/
    Admin-only.  List, retrieve, upload, and activate knowledge documents.
    Activation calls KnowledgeService.activate() which deactivates any
    previous document and clears the module cache.

  EscalationTicketViewSet    /api/v1/assistant/escalations/
    Admin-only read + update (status, resolution_notes, assigned_to).
    Ticket creation happens automatically inside AssistantService — never
    directly from the client.
"""
import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.views import APIView

from core.mixins import ActionResponseMixin
from core.permissions import IsAdminUser

from .models import KnowledgeDocument, EscalationTicket, AssistantSession
from .serializers import (
    AssistantMessageSerializer,
    KnowledgeDocumentSerializer,
    KnowledgeDocumentUploadSerializer,
    EscalationTicketSerializer,
    AssistantSessionSerializer,
)

logger = logging.getLogger("apps.assistant")


# ── Chat endpoint ──────────────────────────────────────────────────────────────

class AssistantChatView(ActionResponseMixin, APIView):
    """
    POST /api/v1/assistant/chat/

    Role-aware AI assistant.  Open to all — unauthenticated visitors get a
    restricted context; authenticated users get role-scoped live data.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = AssistantMessageSerializer(data=request.data)
        if not serializer.is_valid():
            return self.error_response(serializer.errors)

        message    = serializer.validated_data["message"].strip()
        session_id = serializer.validated_data["session_id"][:128]

        if not message:
            return self.error_response("message is required.")

        # Guard: ensure LLM is configured
        from django.conf import settings
        if not getattr(settings, "GOOGLE_API_KEY", ""):
            logger.warning("AssistantChatView: GOOGLE_API_KEY not configured.")
            return self.error_response(
                "The AI assistant is not available right now. Please try again later."
            )

        user = request.user if request.user.is_authenticated else None

        try:
            from .services import AssistantService
            result = AssistantService.reply(
                message=message,
                session_id=session_id,
                user=user,
            )
        except Exception as exc:
            logger.error(f"AssistantChatView: unhandled error: {exc}", exc_info=True)
            return self.error_response("Assistant unavailable. Please try again later.")

        return self.success_response(data={
            "message":   result["reply"],
            "escalated": result["escalated"],
        })


# ── Knowledge document management ─────────────────────────────────────────────

class KnowledgeDocumentViewSet(ActionResponseMixin, viewsets.ModelViewSet):
    """
    /api/v1/assistant/knowledge/

    CRUD for knowledge documents.  Admin-only.
    POST with {title, version, document_url, notes} to upload a new document.
    POST /activate/ on a specific document to make it the active context.
    """
    permission_classes   = [IsAuthenticated, IsAdminUser]
    queryset             = KnowledgeDocument.objects.order_by("-created_at")
    serializer_class     = KnowledgeDocumentSerializer
    http_method_names    = ["get", "post", "patch", "delete"]

    def get_serializer_class(self):
        if self.action == "create":
            return KnowledgeDocumentUploadSerializer
        return KnowledgeDocumentSerializer

    def perform_create(self, serializer):
        serializer.save(uploaded_by=self.request.user)

    @action(detail=True, methods=["post"], url_path="activate")
    def activate(self, request, pk=None):
        """
        POST /api/v1/assistant/knowledge/{id}/activate/
        Makes this document the active knowledge context.
        Deactivates any previously active document and clears the cache.
        """
        try:
            from .knowledge import KnowledgeService
            doc = KnowledgeService.activate(str(pk), activated_by=request.user)
            return self.success_response(
                data=KnowledgeDocumentSerializer(doc).data,
                message=f"Document '{doc.title}' v{doc.version} is now active.",
            )
        except KnowledgeDocument.DoesNotExist:
            return self.error_response("Document not found.", status_code=status.HTTP_404_NOT_FOUND)
        except Exception as exc:
            logger.error(f"activate error: {exc}", exc_info=True)
            return self.error_response("Failed to activate document.")

    @action(detail=False, methods=["get"], url_path="active")
    def get_active(self, request):
        """GET /api/v1/assistant/knowledge/active/ — returns the currently active document."""
        doc = KnowledgeDocument.objects.filter(is_active=True).order_by("-created_at").first()
        if not doc:
            return self.success_response(
                data=None,
                message="No active knowledge document. Using built-in fallback.",
            )
        return self.success_response(data=KnowledgeDocumentSerializer(doc).data)


# ── Escalation ticket management ───────────────────────────────────────────────

class EscalationTicketViewSet(ActionResponseMixin, viewsets.ModelViewSet):
    """
    /api/v1/assistant/escalations/

    Admin-only.  Tickets are created automatically by AssistantService.
    Admins can list, retrieve, update status/resolution, and assign tickets.
    """
    permission_classes = [IsAuthenticated, IsAdminUser]
    queryset           = EscalationTicket.objects.select_related(
        "session", "user", "assigned_to"
    ).order_by("-created_at")
    serializer_class   = EscalationTicketSerializer
    http_method_names  = ["get", "patch"]   # no manual creation or deletion

    def partial_update(self, request, *args, **kwargs):
        """
        PATCH /api/v1/assistant/escalations/{id}/
        Allowed fields: status, resolution_notes, assigned_to.
        """
        ticket = self.get_object()
        allowed_fields = {"status", "resolution_notes", "assigned_to"}
        data = {k: v for k, v in request.data.items() if k in allowed_fields}

        # Auto-set resolved_at when status changes to resolved
        if data.get("status") == EscalationTicket.Status.RESOLVED and not ticket.resolved_at:
            from django.utils import timezone
            data["resolved_at"] = timezone.now()

        for field, value in data.items():
            setattr(ticket, field, value)
        ticket.save(update_fields=list(data.keys()) + ["updated_at"])

        return self.success_response(
            data=EscalationTicketSerializer(ticket).data,
            message="Ticket updated.",
        )

    @action(detail=False, methods=["get"], url_path="open")
    def list_open(self, request):
        """GET /api/v1/assistant/escalations/open/ — all open tickets."""
        qs = self.get_queryset().filter(
            status__in=[EscalationTicket.Status.OPEN, EscalationTicket.Status.IN_REVIEW]
        )
        return self.success_response(data=EscalationTicketSerializer(qs, many=True).data)


# ── Session list (admin analytics) ────────────────────────────────────────────

class AssistantSessionViewSet(ActionResponseMixin, viewsets.ReadOnlyModelViewSet):
    """
    /api/v1/assistant/sessions/

    Read-only session analytics for admins.
    """
    permission_classes = [IsAuthenticated, IsAdminUser]
    queryset           = AssistantSession.objects.select_related("user").order_by("-created_at")
    serializer_class   = AssistantSessionSerializer
