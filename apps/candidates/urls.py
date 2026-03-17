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
    DocumentUploadView, CVGenerateView, GenerateBioView,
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
    # ── Verification (candidate self-service) ─────────────────────────────────
    # Must be declared before the router to avoid conflicts.
    path('verifications/me/', MyVerificationView.as_view(http_method_names=['get']),  name='my-verification'),
    path('verifications/me/request-recheck/', MyVerificationView.as_view(),           name='my-verification-recheck'),

    # ── Document upload / delete ──────────────────────────────────────────────
    # POST   /documents/{doc_type}/upload/  → upload file, trigger CV processing
    # DELETE /documents/{doc_type}/upload/  → remove document
    path(
        'documents/<str:doc_type>/upload/',
        DocumentUploadView.as_view(),
        name='document-upload',
    ),

    # ── CV generation ─────────────────────────────────────────────────────────
    # GET /documents/generate-cv/ → returns profile data for frontend PDF render
    path(
        'documents/generate-cv/',
        CVGenerateView.as_view(),
        name='cv-generate',
    ),

    # ── AI professional summary generation ────────────────────────────────────
    # POST /profiles/me/generate-bio/ → returns { bio: "..." }
    path(
        'profiles/me/generate-bio/',
        GenerateBioView.as_view(),
        name='generate-bio',
    ),

    path('', include(router.urls)),
]