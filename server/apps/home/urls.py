"""
apps/home/urls.py
"""
from django.urls import path
from .views import PlatformStatsView

app_name = 'home'

urlpatterns = [
    path('stats/', PlatformStatsView.as_view(), name='platform-stats'),
]
