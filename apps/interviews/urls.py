"""
server/apps/interviews/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    InterviewProcessViewSet, LiveInterviewViewSet,
    WrittenAssessmentViewSet, InterviewerProfileViewSet,
)
app_name = 'interviews'
router   = DefaultRouter()
# router.register(r'processes',      InterviewProcessViewSet, basename='interview-process')
# router.register(r'live',           LiveInterviewViewSet,    basename='live-interview')
# router.register(r'assessments',    WrittenAssessmentViewSet, basename='written-assessment')

router.register(r'processes',             InterviewProcessViewSet,  basename='interview-process')
router.register(r'live',                  LiveInterviewViewSet,     basename='live-interview')
router.register(r'assessments',           WrittenAssessmentViewSet, basename='written-assessment')
router.register(r'interviewer-profiles',  InterviewerProfileViewSet, basename='interviewer-profile')

urlpatterns = [
    path('', include(router.urls)),
]