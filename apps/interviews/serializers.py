"""
apps/interviews/serializers.py
"""
from rest_framework import serializers
from .models import (
    InterviewProcess, QuestionBank, WrittenAssessment, WrittenAssessmentAnswer,
    LiveInterview, InterviewAvailabilitySlot, InterviewPanelist, InterviewRescheduleRequest,
    InterviewerProfile,
)


class QuestionBankSerializer(serializers.ModelSerializer):
    class Meta:
        model  = QuestionBank
        fields = ['id', 'question', 'question_type', 'ai_generated', 'selected', 'order', 'created_at']
        read_only_fields = ['id', 'ai_generated', 'created_at']


class QuestionSelectionSerializer(serializers.Serializer):
    question_ids = serializers.ListField(child=serializers.UUIDField())


class WrittenAssessmentAnswerSerializer(serializers.ModelSerializer):
    class Meta:
        model  = WrittenAssessmentAnswer
        fields = ['id', 'question', 'answer', 'ai_score', 'ai_comment', 'submitted_at']
        read_only_fields = ['id', 'ai_score', 'ai_comment', 'submitted_at']


class WrittenAssessmentSerializer(serializers.ModelSerializer):
    answers = WrittenAssessmentAnswerSerializer(many=True, read_only=True)

    class Meta:
        model  = WrittenAssessment
        fields = ['id', 'process', 'status', 'deadline', 'submitted_at', 'ai_score', 'ai_feedback', 'answers', 'created_at']
        read_only_fields = ['id', 'submitted_at', 'ai_score', 'ai_feedback', 'created_at']


class InterviewAvailabilitySlotSerializer(serializers.ModelSerializer):
    class Meta:
        model  = InterviewAvailabilitySlot
        fields = ['id', 'start_time', 'end_time', 'selected', 'selected_at']
        read_only_fields = ['id', 'selected', 'selected_at']


class InterviewPanelistSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)

    class Meta:
        model  = InterviewPanelist
        fields = ['id', 'user', 'user_name', 'role', 'joined_at']
        read_only_fields = ['id', 'joined_at']


class LiveInterviewSerializer(serializers.ModelSerializer):
    availability_slots = InterviewAvailabilitySlotSerializer(many=True, read_only=True)
    panelists          = InterviewPanelistSerializer(many=True, read_only=True)

    class Meta:
        model  = LiveInterview
        fields = [
            'id', 'process', 'status', 'scheduled_at', 'duration_min',
            'meeting_link', 'location',
            'ai_score', 'ai_notes', 'ai_metrics',
            'human_score', 'human_notes', 'final_score',
            'availability_slots', 'panelists',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'ai_score', 'ai_notes', 'ai_metrics', 'final_score', 'created_at', 'updated_at']


class InterviewProcessSerializer(serializers.ModelSerializer):
    written_assessment = WrittenAssessmentSerializer(read_only=True)
    live_interviews    = LiveInterviewSerializer(many=True, read_only=True)
    question_bank      = QuestionBankSerializer(many=True, read_only=True)

    class Meta:
        model  = InterviewProcess
        fields = [
            'id', 'application', 'status', 'ai_score', 'human_score', 'final_score',
            'written_assessment', 'live_interviews', 'question_bank',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'ai_score', 'human_score', 'final_score', 'created_at', 'updated_at']


class RescheduleRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model  = InterviewRescheduleRequest
        fields = ['id', 'interview', 'reason', 'status', 'created_at']
        read_only_fields = ['id', 'status', 'created_at']


class HumanScoreSerializer(serializers.Serializer):
    score = serializers.FloatField(min_value=0, max_value=10)
    notes = serializers.CharField(required=False, allow_blank=True)


class SlotSelectionSerializer(serializers.Serializer):
    slot_id = serializers.UUIDField()


class InterviewerProfileSerializer(serializers.ModelSerializer):
    user_email    = serializers.CharField(source='user.email', read_only=True)
    user_name     = serializers.SerializerMethodField()

    class Meta:
        model  = InterviewerProfile
        fields = [
            'id', 'user', 'user_email', 'user_name',
            'department', 'expertise_areas', 'specialisations',
            'years_of_experience', 'max_interviews_per_week',
            'is_available', 'bio', 'linkedin',
            'total_interviews_conducted', 'avg_score_given',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user', 'total_interviews_conducted',
                            'avg_score_given', 'created_at', 'updated_at']

    def get_user_name(self, obj):
        return obj.user.get_full_name()


class InterviewerProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = InterviewerProfile
        fields = [
            'department', 'expertise_areas', 'specialisations',
            'years_of_experience', 'max_interviews_per_week',
            'is_available', 'bio', 'linkedin',
        ]