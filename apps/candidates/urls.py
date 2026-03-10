"""
apps/candidates/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CandidateProfileViewSet, CandidateSkillViewSet, WorkExperienceViewSet,
    EducationViewSet, ProjectViewSet, CertificationViewSet,
    CandidateLanguageViewSet, CandidateVideoViewSet,
    CandidateVerificationViewSet, MyVerificationView,
)

app_name = 'candidates'
router   = DefaultRouter()

router.register(r'profiles',       CandidateProfileViewSet,      basename='candidate-profile')
router.register(r'skills',         CandidateSkillViewSet,        basename='candidate-skill')
router.register(r'experience',     WorkExperienceViewSet,        basename='candidate-experience')
router.register(r'education',      EducationViewSet,             basename='candidate-education')
router.register(r'projects',       ProjectViewSet,               basename='candidate-project')
router.register(r'certifications', CertificationViewSet,         basename='candidate-certification')
router.register(r'languages',      CandidateLanguageViewSet,     basename='candidate-language')
router.register(r'videos',         CandidateVideoViewSet,        basename='candidate-video')
router.register(r'verifications',  CandidateVerificationViewSet, basename='candidate-verification')

urlpatterns = [
    # Candidate's own verification — must be declared before the router
    # GET /verifications/me/ → candidate reads their verification summary
    path('verifications/me/', MyVerificationView.as_view(http_method_names=['get']), name='my-verification',),
    # POST /verifications/me/request-recheck/ → candidate requests a new check
    path('verifications/me/request-recheck/', MyVerificationView.as_view(), name='my-verification-recheck',),
    path('', include(router.urls)),
]