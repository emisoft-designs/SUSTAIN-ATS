"""
apps/onboarding/serializers.py
"""
from rest_framework import serializers
from .models import OnboardingProcess, OnboardingTask


class OnboardingTaskSerializer(serializers.ModelSerializer):
    class Meta:
        model  = OnboardingTask
        fields = ['id', 'title', 'description', 'category', 'status', 'assigned_to', 'due_date', 'completed_at', 'created_at']
        read_only_fields = ['id', 'completed_at', 'created_at']


class OnboardingProcessSerializer(serializers.ModelSerializer):
    tasks = OnboardingTaskSerializer(many=True, read_only=True)

    class Meta:
        model  = OnboardingProcess
        fields = ['id', 'application', 'status', 'start_date', 'notes', 'tasks', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']