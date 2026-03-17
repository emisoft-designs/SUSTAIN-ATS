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


class JobMatchScoreSerializer(serializers.ModelSerializer):
    candidate_detail = CandidateSummarySerializer(source='*', read_only=True)
    job_title        = serializers.CharField(source='job.title', read_only=True)

    class Meta:
        model  = JobMatchScore
        fields = [
            'id',
            'candidate', 'candidate_detail',
            'job', 'job_title',
            'similarity_score', 'rerank_score', 'ranking_score',
            'confidence', 'justification', 'strengths', 'gaps', 'recommendation',
            'computed', 'llm_reviewed', 'computed_at', 'created_at',
        ]
        read_only_fields = fields
