"""
apps/jobs/admin.py
"""
from django.contrib import admin
from .models import JobPost


@admin.register(JobPost)
class JobPostAdmin(admin.ModelAdmin):
    list_display   = ['title', 'company_name', 'recruiter', 'job_type', 'is_active', 'is_published', 'deadline', 'applications_count']
    list_filter    = ['job_type', 'experience_level', 'is_active', 'is_published', 'remote']
    search_fields  = ['title', 'company_name', 'recruiter__email']
    readonly_fields = ['id', 'slug', 'applications_count', 'created_at', 'updated_at', 'embedding_updated_at']
    ordering       = ['-created_at']