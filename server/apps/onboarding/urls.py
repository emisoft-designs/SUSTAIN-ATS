"""
server/apps/onboarding/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import OnboardingProcessViewSet, OnboardingTaskViewSet

app_name = 'onboarding'
router   = DefaultRouter()
router.register(r'processes', OnboardingProcessViewSet, basename='onboarding-process')
router.register(r'tasks',     OnboardingTaskViewSet,    basename='onboarding-task')

urlpatterns = [
    path('', include(router.urls)),
]