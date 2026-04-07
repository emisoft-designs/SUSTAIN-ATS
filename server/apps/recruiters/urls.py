"""
server/apps/recruiters/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CompanyViewSet, RecruiterProfileViewSet, HiringTeamViewSet

app_name = 'recruiters'
router   = DefaultRouter()
router.register(r'companies', CompanyViewSet,        basename='company')
router.register(r'profiles',  RecruiterProfileViewSet, basename='recruiter-profile')
router.register(r'teams',     HiringTeamViewSet,     basename='hiring-team')

urlpatterns = [
    path('', include(router.urls)),
]