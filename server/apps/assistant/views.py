"""
apps/assistant/views.py

New additions vs. original:
  AssistantHistoryView  GET /api/v1/assistant/history/?session_id=<id>
    Returns persisted messages for a session.
    Visitors can only fetch their own active session.
    Auth users can fetch any of their own sessions.

  AssistantEndSessionView  POST /api/v1/assistant/end-session/
    Called by the sign-out view (or the accounts sign-out endpoint).
    Triggers the end_auth_session Celery task which marks the session ended
    and sends a notification to the user.

All other views are unchanged except KnowledgeDocumentViewSet now shows
embed_status and chunk_count in responses.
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
    AssistantHistoryQuerySerializer,
    EndSessionSerializer,
)

logger = logging.getLogger("apps.assistant")


# ── Chat endpoint ──────────────────────────────────────────────────────────────

class AssistantChatView(ActionResponseMixin, APIView):
    """
    POST /api/v1/assistant/chat/

    Role-aware AI assistant with RAG.  Open to all.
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

        from django.conf import settings
        if not getattr(settings, "GOOGLE_API_KEY", ""):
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
            logger.error(f"AssistantChatView: {exc}", exc_info=True)
            return self.error_response("Assistant unavailable. Please try again later.")

        return self.success_response(data={
            "message":   result["reply"],
            "escalated": result["escalated"],
        })


# ── History endpoint ───────────────────────────────────────────────────────────

class AssistantHistoryView(ActionResponseMixin, APIView):
    """
    GET /api/v1/assistant/history/?session_id=<id>

    Returns the message history for a session.

    Visitors: only their own active session (session_id must match an active
              visitor session row).
    Auth users: any of their own sessions regardless of is_active.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        session_id = request.query_params.get("session_id", "").strip()
        if not session_id:
            return self.error_response("session_id is required.")

        user = request.user if request.user.is_authenticated else None

        from .services import AssistantService
        history = AssistantService.get_history(session_id=session_id, user=user)

        return self.success_response(data={"messages": history})


# ── End-session endpoint (called from sign-out) ───────────────────────────────

class AssistantEndSessionView(ActionResponseMixin, APIView):
    """
    POST /api/v1/assistant/end-session/

    Called by the accounts sign-out view after invalidating the auth token.
    Fires the end_auth_session Celery task which:
      1. Marks the session ended (is_active=False, ended_at=now).
      2. Sends a SESSION_ENDED notification to the user.

    Only authenticated users.  Visitors' sessions are pruned automatically
    by the prune_visitor_sessions Celery beat task.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = EndSessionSerializer(data=request.data)
        if not serializer.is_valid():
            return self.error_response(serializer.errors)

        session_id = serializer.validated_data["session_id"]

        from .tasks import end_auth_session
        end_auth_session.delay(session_id=session_id, user_id=str(request.user.id))

        return self.success_response(message="Session ended.")


# ── Knowledge document management ─────────────────────────────────────────────

class KnowledgeDocumentViewSet(ActionResponseMixin, viewsets.ModelViewSet):
    """
    /api/v1/assistant/knowledge/

    CRUD for knowledge documents.  Admin-only.
    Activation triggers the async embedding pipeline.
    """
    permission_classes = [IsAuthenticated, IsAdminUser]
    queryset           = KnowledgeDocument.objects.order_by("-created_at")
    serializer_class   = KnowledgeDocumentSerializer
    http_method_names  = ["get", "post", "patch", "delete"]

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

        Deactivates any current document, activates this one, and queues
        the Celery embedding task.  embed_status transitions:
          PENDING → EMBEDDING → READY  (or FAILED on error).
        """
        try:
            from .knowledge import KnowledgeService
            doc = KnowledgeService.activate(str(pk), activated_by=request.user)
            return self.success_response(
                data=KnowledgeDocumentSerializer(doc).data,
                message=(
                    f"Document '{doc.title}' v{doc.version} activated. "
                    "Embedding is running in the background."
                ),
            )
        except KnowledgeDocument.DoesNotExist:
            return self.error_response("Document not found.", status_code=status.HTTP_404_NOT_FOUND)
        except Exception as exc:
            logger.error(f"activate error: {exc}", exc_info=True)
            return self.error_response("Failed to activate document.")

    @action(detail=False, methods=["post"], url_path="upload-file")
    def upload_file(self, request):
        """
        POST /api/v1/assistant/knowledge/upload-file/

        Accepts a multipart file upload (PDF, DOCX, or Markdown), stores it
        in the Supabase 'knowledge-docs' bucket via the service-role client,
        and returns the public URL.  The URL can then be used as document_url
        when creating a KnowledgeDocument record.
        """
        import uuid as _uuid
        from apps.users.supabase_client import get_supabase_admin_client

        file = request.FILES.get("file")
        if not file:
            return self.error_response("No file provided.")

        ALLOWED = {
            "application/pdf":                                                           ".pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document":  ".docx",
            "text/markdown":                                                             ".md",
            "text/plain":                                                                ".md",
        }
        # Normalise the content-type (strip parameters like "; charset=utf-8")
        mime = (file.content_type or "").split(";")[0].strip()
        ext  = ALLOWED.get(mime)

        if ext is None:
            # Fall back to file extension check for browsers that send wrong MIME
            name = (file.name or "").lower()
            if name.endswith(".pdf"):
                ext = ".pdf"
            elif name.endswith(".docx"):
                ext = ".docx"
            elif name.endswith((".md", ".txt")):
                ext = ".md"
            else:
                return self.error_response(
                    f"Unsupported file type '{mime}'. Allowed: PDF, DOCX, Markdown."
                )

        filename = f"{_uuid.uuid4()}{ext}"

        try:
            client  = get_supabase_admin_client()
            content = file.read()
            client.storage.from_("knowledge-docs").upload(
                path=filename,
                file=content,
                file_options={"content-type": mime or f"application/{ext.lstrip('.')}"},
            )
            public_url = client.storage.from_("knowledge-docs").get_public_url(filename)
        except Exception as exc:
            logger.error(f"knowledge upload_file failed: {exc}", exc_info=True)
            return self.error_response("File upload failed. Check Supabase storage configuration.")

        return self.success_response(
            data={"url": public_url, "filename": filename},
            message="File uploaded successfully.",
        )

    @action(detail=False, methods=["get"], url_path="active")
    def get_active(self, request):
        """GET /api/v1/assistant/knowledge/active/"""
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
    /api/v1/assistant/escalations/   Admin-only.
    """
    permission_classes = [IsAuthenticated, IsAdminUser]
    queryset           = EscalationTicket.objects.select_related(
        "session", "user", "assigned_to"
    ).order_by("-created_at")
    serializer_class   = EscalationTicketSerializer
    http_method_names  = ["get", "patch"]

    def partial_update(self, request, *args, **kwargs):
        ticket = self.get_object()
        allowed = {"status", "resolution_notes", "assigned_to"}
        data    = {k: v for k, v in request.data.items() if k in allowed}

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
        qs = self.get_queryset().filter(
            status__in=[EscalationTicket.Status.OPEN, EscalationTicket.Status.IN_REVIEW]
        )
        return self.success_response(data=EscalationTicketSerializer(qs, many=True).data)


# ── Session list (admin analytics) ────────────────────────────────────────────

class AssistantSessionViewSet(ActionResponseMixin, viewsets.ReadOnlyModelViewSet):
    """
    /api/v1/assistant/sessions/   Read-only. Admin-only.
    """
    permission_classes = [IsAuthenticated, IsAdminUser]
    queryset           = AssistantSession.objects.select_related("user").order_by("-created_at")
    serializer_class   = AssistantSessionSerializer