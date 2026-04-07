"""
apps/analytics/routing.py

WebSocket URL patterns for the real-time analytics channel.
Included in config/asgi.py.
"""
from django.urls import re_path
from .consumers import AnalyticsConsumer

websocket_urlpatterns = [
    re_path(r"^ws/analytics/$", AnalyticsConsumer.as_asgi()),
]
