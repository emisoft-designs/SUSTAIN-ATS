"""
server/apps/interviews/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    InterviewProcessViewSet, LiveInterviewViewSet,
    WrittenAssessmentViewSet, InterviewerProfileViewSet,
    InterviewerCompanyViewSet,
    AIChatView,
)

app_name = 'interviews'
router   = DefaultRouter()
router.register(r'processes',              InterviewProcessViewSet,   basename='interview-process')
router.register(r'live',                   LiveInterviewViewSet,      basename='live-interview')
router.register(r'assessments',            WrittenAssessmentViewSet,  basename='written-assessment')
router.register(r'interviewer-profiles',   InterviewerProfileViewSet, basename='interviewer-profile')
router.register(r'interviewer-companies',  InterviewerCompanyViewSet, basename='interviewer-company')  # [ADDED]

urlpatterns = [
    path('', include(router.urls)),
    path('ai-chat/', AIChatView.as_view(), name='ai-chat'),
]