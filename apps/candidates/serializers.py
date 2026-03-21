"""
apps/candidates/serializers.py
"""
from rest_framework import serializers
from .models import (
    CandidateProfile, Skill, CandidateSkill, WorkExperience,
    Education, Project, Certification, CandidateLanguage, CandidateVideo,
    CandidateVerification, VerificationCheckLog,
)


class SkillSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Skill
        fields = ['id', 'name']


class CandidateSkillSerializer(serializers.ModelSerializer):
    skill       = SkillSerializer(read_only=True)
    skill_id    = serializers.UUIDField(write_only=True, required=False)
    skill_name  = serializers.CharField(write_only=True, required=False, max_length=100)

    class Meta:
        model  = CandidateSkill
        fields = ['id', 'skill', 'skill_id', 'skill_name', 'level', 'years_experience']

    def validate(self, attrs):
        # On PATCH (partial=True) the skill identity fields are optional —
        # the caller is only updating level / years_experience on an existing
        # CandidateSkill record, so there is no need to re-supply skill_id or
        # skill_name.  We only require them when creating a new record (POST).
        if not self.partial:
            if not attrs.get('skill_id') and not attrs.get('skill_name'):
                raise serializers.ValidationError(
                    'Provide either skill_id (UUID) or skill_name.'
                )
        return attrs

    def create(self, validated_data):
        skill_id   = validated_data.pop('skill_id',   None)
        skill_name = validated_data.pop('skill_name', None)

        if skill_id:
            try:
                skill = Skill.objects.get(id=skill_id)
            except Skill.DoesNotExist:
                raise serializers.ValidationError(
                    {'skill_id': f'Skill with id={skill_id} does not exist.'}
                )
        else:
            # Normalise: strip whitespace, title-case for consistent deduplication
            skill, _ = Skill.objects.get_or_create(
                name__iexact=skill_name.strip(),
                defaults={'name': skill_name.strip().title()},
            )

        return CandidateSkill.objects.create(skill=skill, **validated_data)

    def update(self, instance, validated_data):
        # skill_id and skill_name are ignored on update — the skill FK is
        # immutable once the CandidateSkill record has been created.
        validated_data.pop('skill_id',   None)
        validated_data.pop('skill_name', None)
        return super().update(instance, validated_data)


class WorkExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model  = WorkExperience
        fields = [
            'id', 'title', 'company', 'location',
            'start_date', 'end_date', 'current', 'description',
        ]


class EducationSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Education
        fields = [
            'id', 'school', 'degree', 'field_of_study',
            'start_year', 'end_year', 'description',
        ]


class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Project
        fields = ['id', 'name', 'link', 'description', 'created_at']


class CertificationSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Certification
        fields = ['id', 'name', 'issuer', 'year']


class CandidateLanguageSerializer(serializers.ModelSerializer):
    class Meta:
        model  = CandidateLanguage
        fields = ['id', 'language', 'proficiency']


class CandidateVideoSerializer(serializers.ModelSerializer):
    class Meta:
        model  = CandidateVideo
        fields = [
            'id', 'application', 'video_type', 'video_url',
            'duration_sec', 'transcript', 'ai_score', 'ai_feedback',
            'reviewed', 'created_at',
        ]
        read_only_fields = ['ai_score', 'ai_feedback', 'reviewed', 'transcript', 'created_at']


class CandidateProfileSerializer(serializers.ModelSerializer):
    skills         = CandidateSkillSerializer(many=True, read_only=True)
    experiences    = WorkExperienceSerializer(many=True, read_only=True)
    education      = EducationSerializer(many=True, read_only=True)
    projects       = ProjectSerializer(many=True, read_only=True)
    certifications = CertificationSerializer(many=True, read_only=True)
    languages      = CandidateLanguageSerializer(many=True, read_only=True)
    videos         = CandidateVideoSerializer(many=True, read_only=True)
    full_name      = serializers.CharField(source='user.get_full_name', read_only=True)
    email          = serializers.EmailField(source='user.email', read_only=True)

    # Surfaced so the frontend always knows the current check state
    # without a separate request.
    verification_status = serializers.SerializerMethodField()

    class Meta:
        model  = CandidateProfile
        fields = [
            'id', 'full_name', 'email', 'headline', 'bio', 'phone', 'location',
            'website', 'github', 'linkedin', 'twitter', 'avatar_url',
            'total_experience_years', 'resume_url', 'cover_letter_url', 'harmonized_cv_url',
            'is_open_to_work', 'notice_period_days', 'profile_completed',
            'skills', 'experiences', 'education', 'projects',
            'certifications', 'languages', 'videos',
            'verification_status',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'profile_completed', 'harmonized_cv_url', 'created_at', 'updated_at']

    def get_verification_status(self, obj) -> str:
        try:
            return obj.user.verification.overall_status
        except (AttributeError, CandidateVerification.DoesNotExist):
            return CandidateVerification.Status.PENDING


class CandidateProfileSummarySerializer(serializers.ModelSerializer):
    """Lightweight serializer for list views."""
    full_name           = serializers.CharField(source='user.get_full_name', read_only=True)
    verification_status = serializers.SerializerMethodField()

    class Meta:
        model  = CandidateProfile
        fields = [
            'id', 'full_name', 'headline', 'location', 'avatar_url',
            'total_experience_years', 'is_open_to_work', 'profile_completed',
            'verification_status',
        ]

    def get_verification_status(self, obj) -> str:
        try:
            return obj.user.verification.overall_status
        except Exception:
            return CandidateVerification.Status.PENDING


# ─────────────────────────────────────────────────────────────────────────────
# Verification serializers
# ─────────────────────────────────────────────────────────────────────────────

class VerificationCheckLogSerializer(serializers.ModelSerializer):
    class Meta:
        model  = VerificationCheckLog
        fields = [
            'id', 'check_type', 'result', 'notes',
            'triggered_by', 'duration_ms', 'created_at',
        ]


class CandidateVerificationSerializer(serializers.ModelSerializer):
    """Full record — internal staff only."""
    check_logs        = VerificationCheckLogSerializer(many=True, read_only=True)
    is_fully_verified = serializers.BooleanField(read_only=True)
    has_missing_data  = serializers.BooleanField(read_only=True)
    candidate_name    = serializers.SerializerMethodField()
    candidate_email   = serializers.CharField(source='candidate.email', read_only=True)

    class Meta:
        model  = CandidateVerification
        fields = [
            'id', 'candidate', 'candidate_email', 'candidate_name',
            'education_status', 'education_verified_at', 'education_notes',
            'employment_status', 'employment_verified_at', 'employment_notes',
            'overall_status', 'last_checked_at',
            'is_fully_verified', 'has_missing_data',
            'check_logs', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'candidate', 'candidate_email', 'candidate_name',
                            'education_status', 'education_verified_at', 'education_notes',
                            'employment_status', 'employment_verified_at', 'employment_notes',
                            'overall_status', 'last_checked_at',
                            'is_fully_verified', 'has_missing_data',
                            'check_logs', 'created_at', 'updated_at',
                        ]   # Explicit copy — avoids shared mutable reference with fields

    def get_candidate_name(self, obj):
        return obj.candidate.get_full_name()


class CandidateVerificationSummarySerializer(serializers.ModelSerializer):
    """
    Safe to expose to the candidate themselves.
    Includes which fields are still missing so the frontend can guide them.
    """
    is_fully_verified = serializers.BooleanField(read_only=True)
    has_missing_data  = serializers.BooleanField(read_only=True)
    missing_fields    = serializers.SerializerMethodField()

    class Meta:
        model  = CandidateVerification
        fields = [
            'overall_status',
            'education_status', 'education_verified_at', 'education_notes',
            'employment_status', 'employment_verified_at', 'employment_notes',
            'last_checked_at',
            'is_fully_verified', 'has_missing_data', 'missing_fields',
        ]

    def get_missing_fields(self, obj) -> list:
        # Lazy import to avoid circular dependency:
        # serializers → services → models → serializers
        # This is intentional; keep import inside method.
        from apps.candidates.services import BackgroundCheckService
        # noqa: PLC0415
        try:
            _, missing = BackgroundCheckService.has_sufficient_data(obj.candidate)
            return missing
        except Exception:
            return []