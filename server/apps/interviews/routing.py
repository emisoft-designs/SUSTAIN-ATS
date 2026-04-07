"""
server/apps/interviews/routing.py — WebSocket routes for live interviews
"""
from django.urls import re_path
from . import consumers

websocket_urlpatterns = [
    re_path(r'ws/interviews/(?P<interview_id>[^/]+)/$', consumers.LiveInterviewConsumer.as_asgi()),
]