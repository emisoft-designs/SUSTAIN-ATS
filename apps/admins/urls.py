"""
server/apps/admin_app/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    AdminUserViewSet,
    AdminEmailTemplateViewSet,
    AdminEmailLogViewSet,
    AdminSendEmailView,
    AdminBulkEmailView,
    AdminChatViewSet,
    AdminNoteViewSet,
    SystemConfigViewSet,
    AdminJobViewSet,
    AdminApplicationViewSet,
)

app_name = 'admin_app'

router = DefaultRouter()
router.register(r'users',           AdminUserViewSet,          basename='admin-user')
router.register(r'email-templates', AdminEmailTemplateViewSet, basename='admin-email-template')
router.register(r'email-logs',      AdminEmailLogViewSet,      basename='admin-email-log')
router.register(r'chat',            AdminChatViewSet,          basename='admin-chat')
router.register(r'notes',           AdminNoteViewSet,          basename='admin-note')
router.register(r'system-config',   SystemConfigViewSet,       basename='system-config')
router.register(r'jobs',            AdminJobViewSet,           basename='admin-job')
router.register(r'applications',    AdminApplicationViewSet,   basename='admin-application')

urlpatterns = [
    # Standalone email sending endpoints
    path('email/send/', AdminSendEmailView.as_view(),  name='admin-send-email'),
    path('email/bulk/', AdminBulkEmailView.as_view(),  name='admin-bulk-email'),

    # Router-registered viewsets
    path('', include(router.urls)),
]