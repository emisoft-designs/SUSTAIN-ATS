"""
apps/applications/admin.py
"""
from django.contrib import admin
from .models import Application, ApplicationStageLog, RecruiterApproval


class ApplicationStageLogInline(admin.TabularInline):
    model           = ApplicationStageLog
    extra           = 0
    readonly_fields = ['from_stage', 'to_stage', 'changed_by', 'notes', 'changed_at']
    can_delete      = False


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display    = [
        'candidate', 'job', 'stage', 'status',
        'is_cleared', 'match_score', 'final_score', 'created_at',
    ]
    list_filter     = ['stage', 'status', 'is_cleared']
    search_fields   = ['candidate__email', 'job__title']
    readonly_fields = [
        'id', 'is_cleared',
        'match_score', 'interview_score', 'final_score', 'confidence',
        'created_at', 'updated_at',
    ]
    inlines         = [ApplicationStageLogInline]


@admin.register(RecruiterApproval)
class RecruiterApprovalAdmin(admin.ModelAdmin):
    list_display    = ['application', 'recruiter', 'decision', 'decided_at']
    list_filter     = ['decision']
    readonly_fields = ['decided_at', 'created_at']