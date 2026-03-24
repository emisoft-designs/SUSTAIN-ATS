"""
apps/assistant/models.py

Three models power the assistant intelligence layer:

  KnowledgeDocument
    Admin-uploaded Markdown document stored in Supabase storage.
    Only one row can be active at a time (enforced in the service layer).
    When no document is active, the hardcoded FALLBACK_KNOWLEDGE in
    knowledge.py serves as the baseline context — so the assistant is
    never left without a knowledge source during the bootstrap phase.

  AssistantSession
    Persisted chat session.  Groups messages under a stable session_id
    so a returning visitor's conversation can be reconstructed.
    Stores the resolved user (null for visitors) and the role snapshot
    at session-creation time — useful for audit and analytics.

  EscalationTicket
    Created when the assistant cannot answer a question or the user
    explicitly requests human support.  Triggers a notification to
    the admin team and optionally opens an email thread.
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class KnowledgeDocument(models.Model):
    """
    A versioned Markdown knowledge document uploaded by an admin.

    Lifecycle
    ---------
    1. Admin uploads a .md file via the API or Django admin.
    2. The file is stored in Supabase storage; document_url is saved here.
    3. KnowledgeService.activate(doc) flips is_active=True on this row and
       deactivates any previous active document.
    4. On the next assistant request, KnowledgeService.load_context() fetches
       the document from the URL, parses it with a LangChain document loader,
       and injects the content into the LLM system prompt.
    5. cached_content stores the last-fetched plaintext so subsequent requests
       within the same process skip the network call.  Cleared on activation.
    """
    id              = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title           = models.CharField(max_length=255)
    version         = models.CharField(max_length=50, default="1.0")
    document_url    = models.URLField(
        help_text="Supabase storage URL for the uploaded Markdown knowledge file."
    )
    # Optional plaintext cache — populated on first load, cleared on activation
    cached_content  = models.TextField(blank=True)
    is_active       = models.BooleanField(
        default=False,
        db_index=True,
        help_text="Only one document should be active at a time.",
    )
    uploaded_by     = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="uploaded_knowledge_docs",
    )
    notes           = models.TextField(blank=True, help_text="Change notes for this version.")
    created_at      = models.DateTimeField(auto_now_add=True)
    updated_at      = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "assistant_knowledge_documents"
        ordering = ["-created_at"]
        verbose_name = "Knowledge Document"
        verbose_name_plural = "Knowledge Documents"

    def __str__(self):
        return f"{self.title} v{self.version} ({'active' if self.is_active else 'inactive'})"


class AssistantSession(models.Model):
    """
    A persistent chat session grouping messages from one user interaction.

    session_id is generated client-side (uuid4) and passed on every request.
    The same session_id is reused across page reloads, so the assistant can
    maintain conversational context within a session.
    """
    class UserType(models.TextChoices):
        VISITOR    = "visitor",    "Visitor (unauthenticated)"
        CANDIDATE  = "candidate",  "Candidate"
        RECRUITER  = "recruiter",  "Recruiter"
        ADMIN      = "admin",      "Admin / Staff"

    id           = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session_id   = models.CharField(max_length=128, unique=True, db_index=True)
    user         = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="assistant_sessions",
    )
    user_type    = models.CharField(
        max_length=20, choices=UserType.choices, default=UserType.VISITOR
    )
    # Snapshot of knowledge doc version used in this session
    knowledge_version = models.CharField(max_length=50, blank=True)
    message_count     = models.PositiveIntegerField(default=0)
    escalated         = models.BooleanField(default=False)
    created_at        = models.DateTimeField(auto_now_add=True)
    updated_at        = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "assistant_sessions"
        ordering = ["-created_at"]

    def __str__(self):
        label = self.user.email if self.user else "visitor"
        return f"Session({label}) [{self.user_type}]"


class EscalationTicket(models.Model):
    """
    Created when the assistant escalates to human support.

    Triggers a HIGH-priority notification to admin/support staff via
    the existing NotificationService.  The original question and
    session context are stored here for the human agent to review.
    """
    class Status(models.TextChoices):
        OPEN       = "open",       "Open"
        IN_REVIEW  = "in_review",  "In Review"
        RESOLVED   = "resolved",   "Resolved"
        CLOSED     = "closed",     "Closed"

    class Reason(models.TextChoices):
        CANNOT_ANSWER   = "cannot_answer",   "Assistant could not answer"
        USER_REQUESTED  = "user_requested",  "User requested human support"
        SENSITIVE_TOPIC = "sensitive_topic", "Sensitive / out-of-scope topic"
        REPEATED_FAIL   = "repeated_fail",   "Repeated failed interactions"

    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session     = models.ForeignKey(
        AssistantSession, on_delete=models.CASCADE, related_name="escalations",
    )
    user        = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="escalation_tickets",
    )
    reason      = models.CharField(max_length=30, choices=Reason.choices)
    status      = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN, db_index=True
    )
    # The original question that triggered the escalation
    original_question  = models.TextField()
    # Full session context snapshot at time of escalation
    context_snapshot   = models.JSONField(default=dict, blank=True)
    user_email         = models.EmailField(blank=True, help_text="Contact email (from user or entered manually)")
    assigned_to        = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="assigned_escalations",
    )
    resolution_notes   = models.TextField(blank=True)
    resolved_at        = models.DateTimeField(null=True, blank=True)
    created_at         = models.DateTimeField(auto_now_add=True)
    updated_at         = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "assistant_escalation_tickets"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Ticket({self.reason}) [{self.status}] — {self.created_at:%Y-%m-%d}"
