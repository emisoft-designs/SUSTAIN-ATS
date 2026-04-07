"""
apps/assistant/admin.py

Django admin registrations for the assistant app.
"""
from django.contrib import admin
from .models import KnowledgeDocument, AssistantSession, EscalationTicket


@admin.register(KnowledgeDocument)
class KnowledgeDocumentAdmin(admin.ModelAdmin):
    list_display  = ["title", "version", "source_type", "embed_status", "is_active", "uploaded_by", "created_at"]
    list_filter   = ["is_active", "source_type", "embed_status"]
    search_fields = ["title", "version"]
    readonly_fields = ["embed_status", "embed_error", "chunk_count", "created_at", "updated_at"]
    actions       = ["activate_document"]

    @admin.action(description="Activate selected document (deactivates others)")
    def activate_document(self, request, queryset):
        if queryset.count() != 1:
            self.message_user(request, "Select exactly one document to activate.", level="error")
            return
        doc = queryset.first()
        from .knowledge import KnowledgeService
        KnowledgeService.activate(str(doc.id), activated_by=request.user)
        self.message_user(request, f"'{doc.title}' v{doc.version} is now active.")


@admin.register(AssistantSession)
class AssistantSessionAdmin(admin.ModelAdmin):
    list_display  = ["session_id", "user", "user_type", "message_count", "escalated", "created_at"]
    list_filter   = ["user_type", "escalated"]
    search_fields = ["session_id", "user__email"]
    readonly_fields = ["session_id", "user", "user_type", "message_count",
                       "escalated", "knowledge_version", "created_at", "updated_at"]


@admin.register(EscalationTicket)
class EscalationTicketAdmin(admin.ModelAdmin):
    list_display  = ["id", "reason", "status", "user", "assigned_to", "created_at"]
    list_filter   = ["status", "reason"]
    search_fields = ["original_question", "user__email", "user_email"]
    readonly_fields = ["session", "user", "reason", "original_question",
                       "context_snapshot", "created_at"]
    fields = [
        "session", "user", "reason", "status",
        "original_question", "context_snapshot",
        "user_email", "assigned_to", "resolution_notes", "resolved_at",
        "created_at",
    ]
