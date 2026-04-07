"""
server/apps/jobs/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import JobPostViewSet

app_name = 'jobs'
router   = DefaultRouter()
router.register(r'', JobPostViewSet, basename='job')

urlpatterns = [
    path('', include(router.urls)),
]