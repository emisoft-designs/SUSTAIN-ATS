"""
apps/candidates/routing.py
WebSocket URL patterns for the candidates app.
"""
from django.urls import re_path
from .consumers import CVProcessingConsumer

websocket_urlpatterns = [
    re_path(r'^ws/cv-processing/$', CVProcessingConsumer.as_asgi()),
]
