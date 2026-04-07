"""
apps/assistant/models.py

Models powering the assistant intelligence layer — now with pgvector RAG.

  KnowledgeDocument
    Admin-uploaded Markdown document.  On activation, a background Celery
    task chunks the document, generates embeddings, and populates
    KnowledgeChunk.  Only one document can be active at a time.

  KnowledgeChunk
    A single semantic chunk derived from a KnowledgeDocument.
    Stores the raw text, its pgvector embedding, and a min_role access tag
    so the retriever can filter chunks the querying party is not permitted
    to see.  Chunk-level ACL is the primary security boundary for RAG.

  AssistantSession
    Persisted chat session.

    Visitor  → session_id comes from sessionStorage (frontend generates a
               UUID on page load).  A new session_id on every page load means
               a new session row; old rows are pruned by a periodic task.
    Auth user → session_id is tied to the auth token.  Destroyed on sign-out.

  AssistantMessage
    Individual message persisted per session (role = user | assistant).
    Retained for auth users across sessions; visitor messages are deleted
    with their session.

  EscalationTicket
    Created when the assistant cannot answer or the user requests human
    support.  Notifies the admin team.
"""
import uuid
from pgvector.django import VectorField
from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()

# Embedding dimension — must match the model used in knowledge.py
# all-MiniLM-L6-v2 produces 384-dim vectors (matches settings.EMBEDDING_DIMENSIONS)
EMBEDDING_DIM = 384


# ─────────────────────────────────────────────────────────────────────────────
# Role hierarchy (lowest → highest privilege)
# Used to filter KnowledgeChunks at retrieval time.
# A chunk with min_role="recruiter" is NOT returned to candidates or visitors.
# ─────────────────────────────────────────────────────────────────────────────
ROLE_RANK = {
    "public":    0,
    "visitor":   0,
    "candidate": 1,
    "recruiter": 2,
    "interviewer": 2,
    "board":     3,
    "admin":     4,
    "super_admin": 4,
}


def user_role_rank(user) -> int:
    if user is None:
        return ROLE_RANK["visitor"]
    return ROLE_RANK.get(getattr(user, "role", "visitor"), 0)


class KnowledgeDocument(models.Model):
    """
    A versioned Markdown knowledge document uploaded by an admin.

    Lifecycle
    ---------
    1. Admin uploads a .md file → document_url stored here.
    2. POST /activate/ → KnowledgeService.activate(doc) sets is_active=True
       and triggers a Celery task (embed_knowledge_document) that:
         a. Chunks the document (RecursiveCharacterTextSplitter).
         b. Generates embeddings (sentence-transformers all-MiniLM-L6-v2).
         c. Bulk-inserts KnowledgeChunk rows with their embeddings.
    3. On each chat request the retriever queries KnowledgeChunk via pgvector
       cosine similarity, filtered by the user's role rank.
    """
    class Status(models.TextChoices):
        PENDING    = "pending",    "Pending embedding"
        EMBEDDING  = "embedding",  "Embedding in progress"
        READY      = "ready",      "Ready"
        FAILED     = "failed",     "Embedding failed"

    class SourceType(models.TextChoices):
        URL    = "url",    "URL (Markdown, PDF, or DOCX)"
        GDRIVE = "gdrive", "Google Drive (folder or document)"

    id            = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title         = models.CharField(max_length=255)
    version       = models.CharField(max_length=50, default="1.0")
    source_type   = models.CharField(
        max_length=20, choices=SourceType.choices, default=SourceType.URL, db_index=True,
        help_text="How the document content is fetched during embedding.",
    )
    document_url  = models.URLField(
        help_text=(
            "For 'url': direct link to a .md, .pdf, or .docx file. "
            "For 'gdrive': full Google Drive folder or document URL."
        )
    )
    is_active     = models.BooleanField(
        default=False, db_index=True,
        help_text="Only one document should be active at a time.",
    )
    embed_status  = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    embed_error   = models.TextField(blank=True)
    chunk_count   = models.PositiveIntegerField(default=0)
    uploaded_by   = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="uploaded_knowledge_docs",
    )
    notes         = models.TextField(blank=True)
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "assistant_knowledge_documents"
        ordering = ["-created_at"]
        verbose_name = "Knowledge Document"
        verbose_name_plural = "Knowledge Documents"

    def __str__(self):
        return f"{self.title} v{self.version} ({'active' if self.is_active else 'inactive'})"


class KnowledgeChunk(models.Model):
    """
    A single semantic chunk from a KnowledgeDocument, with its pgvector embedding.

    Access control
    --------------
    min_role controls which users can retrieve this chunk.  Annotate sections
    of the knowledge document with a front-matter tag:

        <!-- role: admin -->
        ## Internal SLA Targets
        ...

    The ingestion pipeline parses these tags and sets min_role accordingly.
    Chunks without a tag default to 'public'.

    Available min_role values (maps to ROLE_RANK):
        public      → all users including unauthenticated visitors
        candidate   → authenticated candidates and above
        recruiter   → recruiters and above
        admin       → admins only
    """
    class MinRole(models.TextChoices):
        PUBLIC     = "public",    "Public (all users)"
        CANDIDATE  = "candidate", "Candidate and above"
        RECRUITER  = "recruiter", "Recruiter and above"
        ADMIN      = "admin",     "Admin only"

    id         = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    document   = models.ForeignKey(
        KnowledgeDocument, on_delete=models.CASCADE, related_name="chunks",
    )
    chunk_index = models.PositiveIntegerField(
        help_text="Position of this chunk within the document."
    )
    content    = models.TextField()
    min_role   = models.CharField(
        max_length=20, choices=MinRole.choices, default=MinRole.PUBLIC, db_index=True,
        help_text="Minimum role required to retrieve this chunk.",
    )
    # Heading / section breadcrumb for better LLM context
    section    = models.CharField(max_length=255, blank=True)
    # pgvector column — HNSW index is created in the migration
    embedding  = VectorField(dimensions=EMBEDDING_DIM, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "assistant_knowledge_chunks"
        ordering = ["document", "chunk_index"]
        indexes = [
            models.Index(fields=["document", "min_role"]),
        ]

    def __str__(self):
        return f"Chunk {self.chunk_index} [{self.min_role}] — {self.section or 'no section'}"


class AssistantSession(models.Model):
    """
    A persistent chat session.

    Visitor sessions
    ----------------
    - Frontend generates a UUID in sessionStorage on page load.
    - This UUID is sent as session_id on every chat request.
    - A page refresh generates a NEW UUID → new session row.
    - Old visitor sessions are purged after SESSION_VISITOR_TTL_HOURS (default 4h)
      by a Celery beat task (prune_visitor_sessions).

    Authenticated sessions
    ----------------------
    - session_id is the user's JWT jti (or a derivative) so it is stable
      across page reloads within the same login session.
    - The session row is explicitly ended (ended_at set, is_active=False) on
      sign-out, and the user receives a SESSION_ENDED notification.
    - Messages are retained after sign-out (is_active=False but row persists).
    """
    class UserType(models.TextChoices):
        VISITOR    = "visitor",    "Visitor (unauthenticated)"
        CANDIDATE  = "candidate",  "Candidate"
        RECRUITER  = "recruiter",  "Recruiter"
        ADMIN      = "admin",      "Admin / Staff"

    id                = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session_id        = models.CharField(max_length=128, unique=True, db_index=True)
    user              = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="assistant_sessions",
    )
    user_type         = models.CharField(
        max_length=20, choices=UserType.choices, default=UserType.VISITOR,
    )
    is_active         = models.BooleanField(default=True, db_index=True)
    # Snapshot of knowledge doc version used in this session
    knowledge_version = models.CharField(max_length=50, blank=True)
    message_count     = models.PositiveIntegerField(default=0)
    escalated         = models.BooleanField(default=False)
    # Populated on sign-out (auth users) or expiry (visitors)
    ended_at          = models.DateTimeField(null=True, blank=True)
    created_at        = models.DateTimeField(auto_now_add=True)
    updated_at        = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "assistant_sessions"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "is_active"]),
            models.Index(fields=["user_type", "is_active"]),
        ]

    def __str__(self):
        label = self.user.email if self.user else "visitor"
        return f"Session({label}) [{self.user_type}] {'active' if self.is_active else 'ended'}"


class AssistantMessage(models.Model):
    """
    An individual message in an AssistantSession.

    Persisted for all users.  Visitor messages are deleted when the
    session is pruned.  Auth user messages are kept even after sign-out
    for audit and re-hydration on the next sign-in.

    role = 'user'      → message typed by the human
    role = 'assistant' → response generated by the LLM
    """
    class Role(models.TextChoices):
        USER      = "user",      "User"
        ASSISTANT = "assistant", "Assistant"

    id         = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session    = models.ForeignKey(
        AssistantSession, on_delete=models.CASCADE, related_name="messages",
    )
    role       = models.CharField(max_length=10, choices=Role.choices)
    content    = models.TextField()
    # Chunks used to generate this assistant message (for auditability)
    chunk_ids  = models.JSONField(default=list, blank=True)
    escalated  = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "assistant_messages"
        ordering = ["created_at"]
        indexes = [
            models.Index(fields=["session", "created_at"]),
        ]

    def __str__(self):
        return f"[{self.role}] {self.content[:60]}"


class EscalationTicket(models.Model):
    """
    Created when the assistant escalates to human support.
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

    id                 = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session            = models.ForeignKey(
        AssistantSession, on_delete=models.CASCADE, related_name="escalations",
    )
    user               = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="escalation_tickets",
    )
    reason             = models.CharField(max_length=30, choices=Reason.choices)
    status             = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN, db_index=True
    )
    original_question  = models.TextField()
    context_snapshot   = models.JSONField(default=dict, blank=True)
    user_email         = models.EmailField(blank=True)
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