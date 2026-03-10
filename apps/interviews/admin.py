"""
apps/interviews/admin.py
"""
from django.contrib import admin
from .models import (
    InterviewProcess, QuestionBank, WrittenAssessment,
    LiveInterview, InterviewPanelist, InterviewRescheduleRequest,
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