"""
server/apps/analytics/urls.py
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    # Admin
    AdminSystemStatsView,
    SystemHealthView,
    SystemHealthHistoryView,
    AuditLogViewSet,
    PlatformStatsHistoryView,
    FunnelAnalyticsView,
    MatchingAnalyticsView,
    # Board
    HiringMetricsView,
    HiringMetricsSnapshotViewSet,
    WorkforceInsightsView,
    DiversityMetricsView,
    FinancialImpactView,
    FinancialPeriodViewSet,
    RecruiterPerformanceView,
    BoardReportViewSet,
    # Legacy recruitment
    RecruitmentFunnelView,
    RecruiterDashboardView,
    CandidateDashboardView,
)

app_name = 'analytics'

router = DefaultRouter()
router.register(r'audit-logs',               AuditLogViewSet,             basename='audit-log')
router.register(r'hiring-metrics-snapshots', HiringMetricsSnapshotViewSet, basename='hiring-metrics-snapshot')
router.register(r'financial-periods',        FinancialPeriodViewSet,       basename='financial-period')
router.register(r'board-reports',            BoardReportViewSet,           basename='board-report')

urlpatterns = [
    # ── Admin ─────────────────────────────────────────────────────────────
    path('admin/stats/',            AdminSystemStatsView.as_view(),    name='admin-stats'),
    path('system-health/',          SystemHealthView.as_view(),        name='system-health'),
    path('system-health/history/',  SystemHealthHistoryView.as_view(), name='system-health-history'),
    path('platform/',               PlatformStatsHistoryView.as_view(),name='platform-stats'),
    path('funnel/',                 FunnelAnalyticsView.as_view(),     name='funnel'),
    path('matching/',               MatchingAnalyticsView.as_view(),   name='matching'),

    # ── Board / Executive ─────────────────────────────────────────────────
    path('hiring-metrics/',         HiringMetricsView.as_view(),       name='hiring-metrics'),
    path('workforce/',              WorkforceInsightsView.as_view(),   name='workforce'),
    path('diversity/',              DiversityMetricsView.as_view(),    name='diversity'),
    path('financial-impact/',       FinancialImpactView.as_view(),     name='financial-impact'),
    path('recruiter-performance/',  RecruiterPerformanceView.as_view(),name='recruiter-performance'),

    # ── Legacy / Recruiter dashboards ─────────────────────────────────────
    path('recruitment-funnel/',     RecruitmentFunnelView.as_view(),   name='recruitment-funnel'),
    path('recruiter-dashboard/',    RecruiterDashboardView.as_view(),  name='recruiter-dashboard'),
    path('candidate-dashboard/',    CandidateDashboardView.as_view(),  name='candidate-dashboard'),

    # ── Router-based viewsets ─────────────────────────────────────────────
    path('', include(router.urls)),
]