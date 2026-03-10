"""
apps/matching/serializers.py
"""
from rest_framework import serializers
from .models import JobMatchScore


class JobMatchScoreSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source='candidate.get_full_name', read_only=True)
    job_title      = serializers.CharField(source='job.title', read_only=True)

    class Meta:
        model  = JobMatchScore
        fields = [
            'id', 'candidate', 'candidate_name', 'job', 'job_title',
            'similarity_score', 'rerank_score', 'ranking_score',
            'confidence', 'justification', 'strengths', 'gaps', 'recommendation',
            'computed', 'llm_reviewed', 'computed_at', 'created_at',
        ]
        read_only_fields = fields