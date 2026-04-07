"""
apps/interviews/admin.py
"""
from django.contrib import admin
from .models import (
    InterviewerCompany,                                          # [ADDED]
    InterviewProcess, QuestionBank, WrittenAssessment,
    LiveInterview, InterviewPanelist, InterviewRescheduleRequest,
    InterviewerProfile,
)


# =============================================================================
# Interviewer company admin  [ADDED]
# =============================================================================

@admin.register(InterviewerCompany)
class InterviewerCompanyAdmin(admin.ModelAdmin):
    list_display   = ['name', 'location', 'industry', 'company_size', 'interviewer_count', 'created_at']
    list_filter    = ['industry']
    search_fields  = ['name', 'location']
    readonly_fields = ['created_at', 'updated_at']

    @admin.display(description='Interviewers')
    def interviewer_count(self, obj):
        return obj.interviewers.count()


# =============================================================================
# Unchanged admin classes
# =============================================================================

class QuestionBankInline(admin.TabularInline):
    model           = QuestionBank
    extra           = 0
    readonly_fields = ['ai_generated', 'created_at']


@admin.register(InterviewProcess)
class InterviewProcessAdmin(admin.ModelAdmin):
    list_display    = ['application', 'status', 'ai_score', 'human_score', 'final_score', 'created_at']
    list_filter     = ['status']
    inlines         = [QuestionBankInline]
    readonly_fields = ['final_score', 'created_at', 'updated_at']


@admin.register(LiveInterview)
class LiveInterviewAdmin(admin.ModelAdmin):
    list_display    = ['process', 'status', 'scheduled_at', 'ai_score', 'human_score', 'final_score']
    list_filter     = ['status']
    readonly_fields = ['final_score', 'created_at', 'updated_at']


@admin.register(InterviewRescheduleRequest)
class RescheduleRequestAdmin(admin.ModelAdmin):
    list_display = ['interview', 'requested_by', 'status', 'created_at']
    list_filter  = ['status']


@admin.register(InterviewerProfile)
class InterviewerProfileAdmin(admin.ModelAdmin):
    list_display    = [
        'user', 'company', 'is_consulting_firm',              # [ADDED] company, is_consulting_firm
        'department', 'is_available', 'years_of_experience',
        'total_interviews_conducted', 'avg_score_given', 'created_at',
    ]
    list_filter     = ['is_available', 'is_consulting_firm', 'department']  # [ADDED] is_consulting_firm
    search_fields   = ['user__email', 'user__first_name', 'user__last_name', 'company__name']  # [ADDED] company__name
    readonly_fields = ['total_interviews_conducted', 'avg_score_given', 'created_at', 'updated_at']
    autocomplete_fields = ['company']                          # [ADDED]