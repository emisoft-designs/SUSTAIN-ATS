"""
apps/jobs/serializers.py
"""
from rest_framework import serializers
from .models import JobPost


class JobPostSerializer(serializers.ModelSerializer):
    recruiter_name = serializers.CharField(source='recruiter.get_full_name', read_only=True)

    class Meta:
        model  = JobPost
        fields = [
            'id', 'recruiter', 'recruiter_name', 'title', 'slug', 'description',
            'company_name', 'department', 'location', 'remote',
            'job_type', 'experience_level', 'salary_min', 'salary_max', 'currency',
            'responsibilities', 'requirements', 'benefits', 'required_skills',
            'deadline', 'is_active', 'is_published', 'applications_count',
            'ai_summary', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'slug', 'recruiter', 'applications_count', 'created_at', 'updated_at']


class JobPostSummarySerializer(serializers.ModelSerializer):
    """Lightweight listing serializer — safe for guest/public use."""
    class Meta:
        model  = JobPost
        fields = [
            'id', 'title', 'slug', 'company_name', 'location', 'remote',
            'job_type', 'experience_level', 'salary_min', 'salary_max', 'currency',
            'deadline', 'is_active', 'created_at',
        ]


class JobPostCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = JobPost
        fields = [
            'title', 'description', 'company_name', 'department', 'location', 'remote',
            'job_type', 'experience_level', 'salary_min', 'salary_max', 'currency',
            'responsibilities', 'requirements', 'benefits', 'required_skills', 'deadline',
        ]