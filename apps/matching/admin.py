"""
apps/matching/admin.py
"""
from django.contrib import admin
from .models import JobMatchScore


@admin.register(JobMatchScore)
class JobMatchScoreAdmin(admin.ModelAdmin):
    list_display   = ['candidate', 'job', 'similarity_score', 'rerank_score', 'ranking_score', 'recommendation', 'computed', 'llm_reviewed', 'computed_at']
    list_filter    = ['computed', 'llm_reviewed', 'recommendation']
    search_fields  = ['candidate__email', 'job__title']
    readonly_fields = ['id', 'computed_at', 'created_at']
    ordering       = ['-ranking_score']