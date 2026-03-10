"""
server/apps/notifications/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    NotificationViewSet,
    NotificationPreferenceView,
    PushSubscriptionViewSet,
    NotificationTemplateViewSet,
)

app_name = 'notifications'

router = DefaultRouter()
router.register(r'',                   NotificationViewSet,        basename='notification')
router.register(r'push-subscriptions', PushSubscriptionViewSet,    basename='push-subscription')
router.register(r'templates',          NotificationTemplateViewSet, basename='notification-template')

urlpatterns = [
    path('preferences/', NotificationPreferenceView.as_view(), name='notification-preferences'),
    path('', include(router.urls)),
]