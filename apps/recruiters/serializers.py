"""
apps/recruiters/serializers.py
"""
from rest_framework import serializers
from .models import Company, RecruiterProfile, HiringTeam, HiringTeamMember


class CompanySerializer(serializers.ModelSerializer):
    class Meta:
        model  = Company
        fields = '__all__'


class RecruiterSerializer(serializers.ModelSerializer):
    company = CompanySerializer(read_only=True)

    class Meta:
        model  = RecruiterProfile
        fields = '__all__'


class HiringTeamMemberSerializer(serializers.ModelSerializer):
    recruiter = RecruiterSerializer(read_only=True)

    class Meta:
        model  = HiringTeamMember
        fields = '__all__'


class HiringTeamSerializer(serializers.ModelSerializer):
    members = HiringTeamMemberSerializer(many=True, read_only=True)

    class Meta:
        model  = HiringTeam
        fields = '__all__'