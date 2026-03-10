"""
apps/candidates/admin.py
"""
from django.contrib import admin
from .models import (
    CandidateProfile, Skill, CandidateSkill, WorkExperience,
    Education, Project, Certification, CandidateLanguage, CandidateVideo,
    CandidateVerification, VerificationCheckLog,
)


class CandidateSkillInline(admin.TabularInline):
    model = CandidateSkill
    extra = 0


class WorkExperienceInline(admin.TabularInline):
    model = WorkExperience
    extra = 0


class EducationInline(admin.TabularInline):
    model = Education
    extra = 0


@admin.register(CandidateProfile)
class CandidateProfileAdmin(admin.ModelAdmin):
    list_display    = ['user', 'headline', 'location', 'profile_completed', 'is_open_to_work', 'created_at']
    list_filter     = ['profile_completed', 'is_open_to_work']
    search_fields   = ['user__email', 'user__first_name', 'user__last_name', 'headline']
    inlines         = [CandidateSkillInline, WorkExperienceInline, EducationInline]
    readonly_fields = ['created_at', 'updated_at', 'embedding_updated_at']


@admin.register(Skill)
class SkillAdmin(admin.ModelAdmin):
    list_display  = ['name']
    search_fields = ['name']


@admin.register(CandidateVideo)
class CandidateVideoAdmin(admin.ModelAdmin):
    list_display    = ['candidate', 'video_type', 'duration_sec', 'reviewed', 'ai_score', 'created_at']
    list_filter     = ['video_type', 'reviewed']
    readonly_fields = ['ai_score', 'ai_feedback', 'transcript']


# ─── Verification ─────────────────────────────────────────────────────────────

class VerificationCheckLogInline(admin.TabularInline):
    model           = VerificationCheckLog
    extra           = 0
    readonly_fields = [
        'check_type', 'result', 'notes', 'triggered_by',
        'application', 'duration_ms', 'created_at',
    ]
    can_delete = False
    ordering   = ['-created_at']


@admin.register(CandidateVerification)
class CandidateVerificationAdmin(admin.ModelAdmin):
    list_display    = [
        'candidate', 'overall_status',
        'education_status', 'employment_status',
        'last_checked_at', 'updated_at',
    ]
    list_filter     = ['overall_status', 'education_status', 'employment_status']
    search_fields   = ['candidate__email', 'candidate__first_name', 'candidate__last_name', 'candidate__supabase_uid']
    readonly_fields = [
        'id', 'candidate',
        'education_data_hash', 'employment_data_hash',
        'last_checked_at', 'created_at', 'updated_at',
        'provider_results',
    ]
    inlines         = [VerificationCheckLogInline]

    def has_add_permission(self, request):
        # Created automatically via get_or_create; block manual creation.
        return False


@admin.register(VerificationCheckLog)
class VerificationCheckLogAdmin(admin.ModelAdmin):
    list_display    = [
        'verification', 'check_type', 'result',
        'triggered_by', 'duration_ms', 'created_at',
    ]
    list_filter     = ['check_type', 'result', 'triggered_by']
    search_fields   = ['verification__candidate__email']
    readonly_fields = [
        f.name for f in VerificationCheckLog._meta.get_fields()
                       if hasattr(f, 'name') and not f.is_relation #  Exclude reverse relation descriptors
                    ]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False