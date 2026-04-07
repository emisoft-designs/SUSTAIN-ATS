"""
apps/applications/serializers.py
"""
from rest_framework import serializers
from django.utils import timezone
from .models import Application, ApplicationStageLog, ApplicationVideo, RecruiterApproval


class ApplicationStageLogSerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source='changed_by.get_full_name', read_only=True)

    class Meta:
        model  = ApplicationStageLog
        fields = ['id', 'from_stage', 'to_stage', 'changed_by_name', 'notes', 'changed_at']


class ApplicationSerializer(serializers.ModelSerializer):
    candidate_name     = serializers.CharField(source='candidate.get_full_name', read_only=True)
    job_title          = serializers.CharField(source='job.title', read_only=True)
    stage_logs         = ApplicationStageLogSerializer(many=True, read_only=True)
    verification_status = serializers.SerializerMethodField()

    class Meta:
        model  = Application
        fields = [
            'id', 'candidate', 'candidate_name', 'job', 'job_title',
            'stage', 'status',
            'match_score', 'interview_score', 'final_score', 'confidence',
            'is_cleared', 'verification_status',
            'recruiter_approved', 'recruiter_notes',
            'resume_url', 'cover_letter', 'feedback',
            'stage_logs', 'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'candidate', 'is_cleared',
            'match_score', 'interview_score', 'final_score', 'confidence',
            'recruiter_approved', 'created_at', 'updated_at',
        ]

    def get_verification_status(self, obj) -> str:
        """
        Inline verification status so the frontend doesn't need a separate call.
        Returns the overall_status string from CandidateVerification, or 'pending'
        if the record doesn't exist yet.
        """
        try:
            return obj.candidate.verification.overall_status
        except Exception:
            return 'pending'


class ApplicationCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Application
        fields = ['job', 'resume_url', 'cover_letter']


class StageAdvanceSerializer(serializers.Serializer):
    next_stage = serializers.ChoiceField(choices=Application.Stage.choices)
    notes      = serializers.CharField(required=False, allow_blank=True)

    def validate(self, data):
        application = self.context['application']
        if not application.can_advance_to(data['next_stage']):
            raise serializers.ValidationError(
                f"Cannot transition from '{application.stage}' to '{data['next_stage']}'."
            )
        return data


class RecruiterApprovalSerializer(serializers.ModelSerializer):
    class Meta:
        model  = RecruiterApproval
        fields = ['id', 'application', 'recruiter', 'decision', 'notes', 'decided_at', 'created_at']
        read_only_fields = ['id', 'recruiter', 'decided_at', 'created_at']


class RecruiterDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=RecruiterApproval.Decision.choices)
    notes    = serializers.CharField(required=False, allow_blank=True)


class ApplicationVideoSerializer(serializers.ModelSerializer):
    class Meta:
        model  = ApplicationVideo
        fields = [
            'id', 'application', 'video_type', 'video_url',
            'duration_sec', 'transcript', 'ai_score', 'ai_feedback',
            'reviewed', 'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'application', 'transcript', 'ai_score', 'ai_feedback',
            'reviewed', 'created_at', 'updated_at',
        ]