"""
server/apps/chat/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ChatRoomViewSet, AssistantChatView

app_name = 'chat'
router   = DefaultRouter()
router.register(r'rooms', ChatRoomViewSet, basename='chat-room')

urlpatterns = [
    path('', include(router.urls)),
    path('assistant/', AssistantChatView.as_view(), name='assistant'),
]