"""
server/config/urls.py — Main URL configuration

Root URL Configuration — Enterprise ATS
All API endpoints are prefixed with /api/v1/

Apps:
  users/           → auth + user management
  admin/           → admin panel (admin_app)
  candidates/      → candidate profiles
  recruiters/      → recruiter profiles + companies
  jobs/            → job postings
  applications/    → application pipeline
  interviews/      → interview processes
  matching/        → AI matching scores
  onboarding/      → post-hire onboarding
  analytics/       → reporting + analytics (merged)
  notifications/   → in-app notification inbox
  chat/            → candidate ↔ recruiter messaging
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.http import JsonResponse
from django.conf.urls.static import static
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView, SpectacularRedocView

API_V1 = 'api/v1/'

def health_check(request):
    return JsonResponse({"status": "ok"})

urlpatterns = [
    # Admin
    path('admin/', admin.site.urls),
    
    # ── Admin Panel ───────────────────────────────────────────────────────
    path(f'{API_V1}admin/',         include('apps.admins.urls',     namespace='admins')),

    # ── App routes ───────────────────────────────────────────────────────────
    path(f'{API_V1}accounts/',      include('apps.users.urls', namespace='users')),
    
    # ── Core ATS ──────────────────────────────────────────────────────────
    path(f'{API_V1}candidates/',    include('apps.candidates.urls', namespace='candidates')),
    path(f'{API_V1}recruiters/',    include('apps.recruiters.urls', namespace='recruiters')),
    path(f'{API_V1}jobs/',          include('apps.jobs.urls', namespace='jobs')),
    path(f'{API_V1}applications/',  include('apps.applications.urls', namespace='applications')),
    path(f'{API_V1}interviews/',    include('apps.interviews.urls', namespace='interviews')),
    
    # ── AI / Matching ─────────────────────────────────────────────────────
    path(f'{API_V1}matching/',      include('apps.matching.urls', namespace='matching')),
    
    # ── Post-hire ─────────────────────────────────────────────────────────
    path(f'{API_V1}onboarding/',    include('apps.onboarding.urls', namespace='onboarding')),
    
    # ── Analytics & Reporting ─────────────────────────────────────────────
    path(f'{API_V1}analytics/', include('apps.analytics.urls', namespace='analytics')),
    
    # ── Notifications ─────────────────────────────────────────────────────
    path(f'{API_V1}notifications/', include('apps.notifications.urls', namespace='notifications')),

    # ── Messaging ─────────────────────────────────────────────────────────
    path(f'{API_V1}chat/', include('apps.chats.urls', namespace='chat')),

    # ── AI Assistant ───────────────────────────────────────────
    path(f'{API_V1}assistant/', include('apps.assistant.urls', namespace='assistant')),
    
    # ── API Docs ─────────────────────────────────────────────────────────────
    path(f'{API_V1}schema/', SpectacularAPIView.as_view(), name='schema'),
    path(f'{API_V1}docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path(f'{API_V1}redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),

    # ── Home / Dashboard ──────────────────────────────────────────────────────
    path(f'{API_V1}home/',          include('apps.home.urls', namespace='home')),

    # ── Health check ─────────────────────────────────────────────────────────────
    path("api/v1/health/", health_check, name="health-check"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)