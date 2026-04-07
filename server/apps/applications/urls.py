"""
server/apps/applications/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ApplicationViewSet, ApplicationVideoViewSet

app_name = 'applications'
router   = DefaultRouter()
router.register(r'', ApplicationViewSet, basename='application')

# Video viewset — manually nested under the application resource.
# /api/v1/applications/{application_pk}/videos/
# /api/v1/applications/{application_pk}/videos/{pk}/
video_list   = ApplicationVideoViewSet.as_view({'get': 'list', 'post': 'create'})
video_detail = ApplicationVideoViewSet.as_view({'get': 'retrieve'})

urlpatterns = [
    path('', include(router.urls)),
    path('<uuid:application_pk>/videos/',      video_list,   name='application-video-list'),
    path('<uuid:application_pk>/videos/<pk>/', video_detail, name='application-video-detail'),
]