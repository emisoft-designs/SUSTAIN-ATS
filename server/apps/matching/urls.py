"""
server/apps/matching/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import JobMatchScoreViewSet

app_name = 'matching'
router   = DefaultRouter()
router.register(r'scores', JobMatchScoreViewSet, basename='match-score')

urlpatterns = [
    path('', include(router.urls)),
]