"""
apps/matching/serializers.py
"""
from rest_framework import serializers
from .models import JobMatchScore


class CandidateSummarySerializer(serializers.Serializer):
    """Lightweight candidate snapshot embedded in match results."""
    id         = serializers.UUIDField(source='candidate.id', read_only=True)
    full_name  = serializers.CharField(source='candidate.get_full_name', read_only=True)
    email      = serializers.EmailField(source='candidate.email', read_only=True)
    headline   = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    location   = serializers.SerializerMethodField()

    def get_headline(self, obj):
        profile = getattr(obj.candidate, 'candidate_profile', None)
        return profile.headline if profile else None

    def get_avatar_url(self, obj):
        profile = getattr(obj.candidate, 'candidate_profile', None)
        return profile.avatar_url if profile else None

    def get_location(self, obj):
        profile = getattr(obj.candidate, 'candidate_profile', None)
        return profile.location if profile else None


class JobSummarySerializer(serializers.Serializer):
    """Lightweight job snapshot embedded in match results (candidate-facing)."""
    id           = serializers.UUIDField(source='job.id', read_only=True)
    title        = serializers.CharField(source='job.title', read_only=True)
    company_name = serializers.CharField(source='job.company_name', read_only=True)
    location     = serializers.CharField(source='job.location', read_only=True)
    job_type     = serializers.CharField(source='job.job_type', read_only=True)
    salary_min   = serializers.DecimalField(
        source='job.salary_min', max_digits=12, decimal_places=2,
        read_only=True, allow_null=True,
    )
    salary_max   = serializers.DecimalField(
        source='job.salary_max', max_digits=12, decimal_places=2,
        read_only=True, allow_null=True,
    )
    is_published = serializers.BooleanField(source='job.is_published', read_only=True)


class JobMatchScoreSerializer(serializers.ModelSerializer):
    candidate_detail = CandidateSummarySerializer(source='*', read_only=True)
    job_detail       = JobSummarySerializer(source='*', read_only=True)
    # Keep bare FK for filtering convenience; job_detail has the full nested object
    job_title        = serializers.CharField(source='job.title', read_only=True)
    # Expose ranking_score as a 0–100 percentage for the frontend
    match_percentage = serializers.SerializerMethodField()

    def get_match_percentage(self, obj):
        return round(obj.ranking_score * 100, 1) if obj.ranking_score is not None else None

    class Meta:
        model  = JobMatchScore
        fields = [
            'id',
            'candidate', 'candidate_detail',
            'job', 'job_title', 'job_detail',
            'similarity_score', 'rerank_score', 'llm_score', 'ranking_score', 'match_percentage',
            'confidence', 'justification', 'strengths', 'gaps', 'recommendation',
            'computed', 'llm_reviewed', 'computed_at', 'created_at',
        ]
        read_only_fields = fields
