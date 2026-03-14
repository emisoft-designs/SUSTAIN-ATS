"""
apps/interviews/admin.py
"""
from django.contrib import admin
from .models import (
    InterviewProcess, QuestionBank, WrittenAssessment,
    LiveInterview, InterviewPanelist, InterviewRescheduleRequest, 
    InterviewerProfile
)


class QuestionBankInline(admin.TabularInline):
    model  = QuestionBank
    extra  = 0
    readonly_fields = ['ai_generated', 'created_at']


@admin.register(InterviewProcess)
class InterviewProcessAdmin(admin.ModelAdmin):
    list_display  = ['application', 'status', 'ai_score', 'human_score', 'final_score', 'created_at']
    list_filter   = ['status']
    inlines       = [QuestionBankInline]
    readonly_fields = ['final_score', 'created_at', 'updated_at']


@admin.register(LiveInterview)
class LiveInterviewAdmin(admin.ModelAdmin):
    list_display   = ['process', 'status', 'scheduled_at', 'ai_score', 'human_score', 'final_score']
    list_filter    = ['status']
    readonly_fields = ['final_score', 'created_at', 'updated_at']


@admin.register(InterviewRescheduleRequest)
class RescheduleRequestAdmin(admin.ModelAdmin):
    list_display  = ['interview', 'requested_by', 'status', 'created_at']
    list_filter   = ['status']


@admin.register(InterviewerProfile)
class InterviewerProfileAdmin(admin.ModelAdmin):
    list_display  = ['user', 'department', 'is_available', 'years_of_experience',
                     'total_interviews_conducted', 'avg_score_given', 'created_at']
    list_filter   = ['is_available', 'department']
    search_fields = ['user__email', 'user__first_name', 'user__last_name']
    readonly_fields = ['total_interviews_conducted', 'avg_score_given', 'created_at', 'updated_at']