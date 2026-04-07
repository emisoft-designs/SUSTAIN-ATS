"""
apps/home/serializers.py — Response shapes for the home/dashboard endpoint
"""
from rest_framework import serializers


class UserStatsSerializer(serializers.Serializer):
    total_registered   = serializers.IntegerField()
    total_candidates   = serializers.IntegerField()
    total_recruiters   = serializers.IntegerField()
    total_interviewers = serializers.IntegerField()
    total_admins       = serializers.IntegerField()
    total_board        = serializers.IntegerField()


class JobStatsSerializer(serializers.Serializer):
    total_jobs          = serializers.IntegerField()
    open_opportunities  = serializers.IntegerField()
    total_published     = serializers.IntegerField()
    total_unpublished   = serializers.IntegerField()
    remote_jobs         = serializers.IntegerField()
    by_type             = serializers.DictField(child=serializers.IntegerField())
    by_experience_level = serializers.DictField(child=serializers.IntegerField())


class ApplicationStatsSerializer(serializers.Serializer):
    total_applications          = serializers.IntegerField()
    total_hired                 = serializers.IntegerField()
    total_rejected              = serializers.IntegerField()
    total_active_in_pipeline    = serializers.IntegerField()
    application_to_hire_ratio_pct = serializers.FloatField()
    rejection_rate_pct          = serializers.FloatField()
    by_stage                    = serializers.DictField(child=serializers.IntegerField())


class InterviewStatsSerializer(serializers.Serializer):
    total_interview_processes = serializers.IntegerField()
    completed_interviews      = serializers.IntegerField()
    total_live_interviews     = serializers.IntegerField()
    scheduled_interviews      = serializers.IntegerField()
    avg_ai_score              = serializers.FloatField()
    avg_human_score           = serializers.FloatField()


class MatchingStatsSerializer(serializers.Serializer):
    total_match_scores = serializers.IntegerField()
    computed_matches   = serializers.IntegerField()
    avg_ranking_score  = serializers.FloatField()
    strong_matches     = serializers.IntegerField()
    matches            = serializers.IntegerField()
    weak_matches       = serializers.IntegerField()


class OnboardingStatsSerializer(serializers.Serializer):
    total_onboarding_processes = serializers.IntegerField()
    completed_onboardings      = serializers.IntegerField()
    in_progress_onboardings    = serializers.IntegerField()
    total_tasks                = serializers.IntegerField()
    completed_tasks            = serializers.IntegerField()
    blocked_tasks              = serializers.IntegerField()


class PlatformStatsSerializer(serializers.Serializer):
    users        = UserStatsSerializer()
    jobs         = JobStatsSerializer()
    applications = ApplicationStatsSerializer()
    interviews   = InterviewStatsSerializer()
    matching     = MatchingStatsSerializer()
    onboarding   = OnboardingStatsSerializer()
