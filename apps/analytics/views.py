"""
server/apps/analytics/views.py

Analytics API views — consumed by both Admin and Board frontends.
All endpoints require IsAuthenticated.  Board-specific endpoints
additionally require IsInternalStaff or a board role check.
"""
import logging
import logging
from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet, ReadOnlyModelViewSet
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from django.utils import timezone
from django.core.cache import cache
from django.db.models import Count, Avg, Q

from core.permissions import IsInternalStaff, IsRecruiterOrAdmin
from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsInternalStaff, IsRecruiterOrAdmin
from core.pagination import StandardPagination

from .models import (
    AuditLog, SystemHealthSnapshot, PlatformStatsSnapshot,
    HiringMetricsSnapshot, WorkforceSnapshot, DiversitySnapshot,
    FinancialPeriod, BoardReport, RecruiterPerformanceSnapshot,
)
from .serializers import (
    AuditLogSerializer, SystemHealthSerializer, PlatformStatsSerializer,
    SystemStatsSerializer, HiringMetricsResponseSerializer,
    WorkforceInsightsResponseSerializer, DiversityMetricsResponseSerializer,
    FinancialImpactResponseSerializer, FinancialPeriodSerializer,
    FinancialPeriodCreateSerializer, BoardReportSerializer,
    BoardReportGenerateSerializer, RecruiterPerformanceSerializer,
    FunnelAnalyticsSerializer, MatchingAnalyticsSerializer,
)
from .services import (
    SystemStatsService, SystemHealthService, FunnelService,
    HiringMetricsService, WorkforceService, DiversityService,
    FinancialService, RecruiterPerformanceService,
    MatchingAnalyticsService, BoardReportService,
)


logger = logging.getLogger('apps.analytics')

CACHE_SHORT  = 60
CACHE_MEDIUM = 60 * 5
CACHE_LONG   = 60 * 60


# ─── Legacy / Recruiter dashboards ────────────────────────────────────────────

class RecruitmentFunnelView(APIView):
    """GET /api/v1/analytics/recruitment-funnel/"""
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        try:
            from apps.applications.models import Application
            qs     = Application.objects.all()
            job_id = request.query_params.get('job_id')
            if job_id:
                qs = qs.filter(job_id=job_id)
            funnel = {stage: qs.filter(stage=stage).count() for stage, _ in Application.Stage.choices}
            return Response({'total': qs.count(), 'by_stage': funnel})
        except Exception as exc:
            logger.error(f"Funnel analytics error: {exc}", exc_info=True)
            return Response({'error': 'Failed to load funnel.'}, status=500)


class RecruiterDashboardView(APIView):
    """GET /api/v1/analytics/recruiter-dashboard/"""
    permission_classes = [IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        try:
            from apps.jobs.models import JobPost
            from apps.applications.models import Application

            jobs = JobPost.objects.filter(recruiter=request.user)
            apps = Application.objects.filter(job__recruiter=request.user)
            return Response({
                'open_jobs':        jobs.filter(is_active=True).count(),
                'total_jobs':       jobs.count(),
                'total_applicants': apps.count(),
                'by_stage': {
                    stage: apps.filter(stage=stage).count()
                    for stage, _ in Application.Stage.choices
                },
                'avg_match_score': apps.aggregate(avg=Avg('match_score'))['avg'] or 0,
            })
        except Exception as exc:
            logger.error(f"Recruiter dashboard error: {exc}", exc_info=True)
            return Response({'error': 'Failed to load dashboard.'}, status=500)


class CandidateDashboardView(APIView):
    """GET /api/v1/analytics/candidate-dashboard/"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            from apps.applications.models import Application
            apps = Application.objects.filter(candidate=request.user)
            return Response({
                'total_applications': apps.count(),
                'active':   apps.filter(status='active').count(),
                'by_stage': {
                    stage: apps.filter(stage=stage).count()
                    for stage, _ in Application.Stage.choices
                },
            })
        except Exception as exc:
            logger.error(f"Candidate dashboard error: {exc}", exc_info=True)
            return Response({'error': 'Failed to load dashboard.'}, status=500)


# ─── Admin: System Stats ──────────────────────────────────────────────────────

class AdminSystemStatsView(APIView):
    """
    GET /api/v1/analytics/admin/stats/
    Live platform statistics for the Admin dashboard.
    Cached for 1 minute to avoid hammering the DB on repeated loads.
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        cache_key = 'analytics:admin:stats'
        data = cache.get(cache_key)
        if not data:
            try:
                data = SystemStatsService.get_stats()
                cache.set(cache_key, data, CACHE_SHORT)
            except Exception as exc:
                logger.error(f"AdminSystemStatsView error: {exc}", exc_info=True)
                return Response({'error': 'Failed to compute system stats.'}, status=500)
        return Response(data)


# ─── System Health ────────────────────────────────────────────────────────────

class SystemHealthView(APIView):
    """
    GET /api/v1/analytics/system-health/
    Current platform service health.
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        cache_key = 'analytics:system-health'
        data = cache.get(cache_key)
        if not data:
            try:
                data = SystemHealthService.get_current_health()
                cache.set(cache_key, data, CACHE_SHORT)
            except Exception as exc:
                logger.error(f"SystemHealthView error: {exc}", exc_info=True)
                return Response({'error': 'Failed to fetch system health.'}, status=500)
        return Response(data)


class SystemHealthHistoryView(APIView):
    """
    GET /api/v1/analytics/system-health/history/
    Last N health snapshots for trend charting.
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        limit = min(int(request.query_params.get('limit', 20)), 100)
        snaps = SystemHealthSnapshot.objects.order_by('-created_at')[:limit]
        return Response(SystemHealthSerializer(snaps, many=True).data)


# ─── Audit Logs ───────────────────────────────────────────────────────────────

class AuditLogViewSet(LoggingMixin, ReadOnlyModelViewSet):
    """
    GET /api/v1/analytics/audit-logs/
    GET /api/v1/analytics/audit-logs/{id}/
    Filterable by category, actor, resource_type, date range.
    """
    queryset           = AuditLog.objects.select_related('actor').order_by('-created_at')
    serializer_class   = AuditLogSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]
    pagination_class   = StandardPagination

    def get_queryset(self):
        qs = super().get_queryset()
        p  = self.request.query_params

        if category := p.get('category'):               qs = qs.filter(category=category)
        if actor_id := p.get('actor_id'):               qs = qs.filter(actor_id=actor_id)
        if resource_type := p.get('resource_type'):     qs = qs.filter(resource_type=resource_type)
        if action := p.get('action'):                   qs = qs.filter(action__icontains=action)
        if date_from := p.get('date_from'):             qs = qs.filter(created_at__date__gte=date_from)
        if date_to := p.get('date_to'):                 qs = qs.filter(created_at__date__lte=date_to)
        return qs


# ─── Platform Stats History ───────────────────────────────────────────────────

class PlatformStatsHistoryView(APIView):
    """
    GET /api/v1/analytics/platform/
    Last N daily snapshots for trend charts.
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        days  = min(int(request.query_params.get('days', 30)), 365)
        snaps = PlatformStatsSnapshot.objects.order_by('-snapshot_date')[:days]
        return Response(PlatformStatsSerializer(snaps, many=True).data)


# ─── Funnel Analytics ─────────────────────────────────────────────────────────

class FunnelAnalyticsView(APIView):
    """
    GET /api/v1/analytics/funnel/
    Recruitment pipeline stage counts. Optionally filtered by ?job_id=
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        job_id = request.query_params.get('job_id')
        cache_key = f'analytics:funnel:{job_id or "all"}'
        data = cache.get(cache_key)
        if not data:
            try:
                data = FunnelService.get_funnel(job_id=job_id)
                cache.set(cache_key, data, CACHE_MEDIUM)
            except Exception as exc:
                logger.error(f"FunnelAnalyticsView error: {exc}", exc_info=True)
                return Response({'error': 'Failed to compute funnel.'}, status=500)
        return Response(data)


# ─── Matching Analytics ───────────────────────────────────────────────────────

class MatchingAnalyticsView(APIView):
    """
    GET /api/v1/analytics/matching/
    AI matching quality statistics.
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        cache_key = 'analytics:matching'
        data = cache.get(cache_key)
        if not data:
            try:
                data = MatchingAnalyticsService.get_stats()
                cache.set(cache_key, data, CACHE_MEDIUM)
            except Exception as exc:
                logger.error(f"MatchingAnalyticsView error: {exc}", exc_info=True)
                return Response({'error': 'Failed to load matching analytics.'}, status=500)
        return Response(data)


# ─── Board: Hiring Metrics ────────────────────────────────────────────────────

class HiringMetricsView(APIView):
    """
    GET /api/v1/analytics/hiring-metrics/
    Board-level hiring performance metrics.
    Accessible by board members and internal staff.
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        months = min(int(request.query_params.get('months', 6)), 24)
        cache_key = f'analytics:hiring-metrics:{months}'
        data = cache.get(cache_key)
        if not data:
            try:
                data = HiringMetricsService.get_metrics(months=months)
                cache.set(cache_key, data, CACHE_MEDIUM)
            except Exception as exc:
                logger.error(f"HiringMetricsView error: {exc}", exc_info=True)
                return Response({'error': 'Failed to load hiring metrics.'}, status=500)
        return Response(data)


class HiringMetricsSnapshotViewSet(LoggingMixin, ReadOnlyModelViewSet):
    """
    GET /api/v1/analytics/hiring-metrics-snapshots/
    Raw monthly snapshots for advanced querying.
    """
    queryset           = HiringMetricsSnapshot.objects.all()
    serializer_class   = __import__(
        'apps.analytics.serializers', fromlist=['HiringMetricsSnapshotSerializer']
    ).HiringMetricsSnapshotSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]
    pagination_class   = StandardPagination


# ─── Board: Workforce ─────────────────────────────────────────────────────────

class WorkforceInsightsView(APIView):
    """
    GET /api/v1/analytics/workforce/
    Headcount, department, level, and location breakdown.
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        cache_key = 'analytics:workforce'
        data = cache.get(cache_key)
        if not data:
            try:
                data = WorkforceService.get_insights()
                cache.set(cache_key, data, CACHE_LONG)
            except Exception as exc:
                logger.error(f"WorkforceInsightsView error: {exc}", exc_info=True)
                return Response({'error': 'Failed to load workforce insights.'}, status=500)
        return Response(data)


# ─── Board: Diversity ─────────────────────────────────────────────────────────

class DiversityMetricsView(APIView):
    """
    GET /api/v1/analytics/diversity/
    Anonymised D&I pipeline metrics for the Board.
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        cache_key = 'analytics:diversity'
        data = cache.get(cache_key)
        if not data:
            try:
                data = DiversityService.get_metrics()
                cache.set(cache_key, data, CACHE_LONG)
            except Exception as exc:
                logger.error(f"DiversityMetricsView error: {exc}", exc_info=True)
                return Response({'error': 'Failed to load diversity metrics.'}, status=500)
        return Response(data)


# ─── Board: Financial Impact ──────────────────────────────────────────────────

class FinancialImpactView(APIView):
    """
    GET /api/v1/analytics/financial-impact/
    Aggregated recruitment cost and ROI metrics.
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        months = min(int(request.query_params.get('months', 6)), 24)
        cache_key = f'analytics:financial-impact:{months}'
        data = cache.get(cache_key)
        if not data:
            try:
                data = FinancialService.get_impact(months=months)
                cache.set(cache_key, data, CACHE_LONG)
            except Exception as exc:
                logger.error(f"FinancialImpactView error: {exc}", exc_info=True)
                return Response({'error': 'Failed to load financial impact.'}, status=500)
        return Response(data)


class FinancialPeriodViewSet(LoggingMixin, ActionResponseMixin, ModelViewSet):
    """
    CRUD for monthly financial period data.
    POST /api/v1/analytics/financial-periods/
    """
    queryset           = FinancialPeriod.objects.all()
    serializer_class   = FinancialPeriodSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]
    pagination_class   = StandardPagination

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return FinancialPeriodCreateSerializer
        return FinancialPeriodSerializer

    def perform_create(self, serializer):
        fp = serializer.save(created_by=self.request.user)
        cache.delete_pattern('analytics:financial-impact:*')
        logger.info(f"FinancialPeriod {fp} created by {self.request.user}")

    def perform_update(self, serializer):
        fp = serializer.save()
        cache.delete_pattern('analytics:financial-impact:*')
        logger.info(f"FinancialPeriod {fp} updated by {self.request.user}")


# ─── Board: Recruiter Performance ─────────────────────────────────────────────

class RecruiterPerformanceView(APIView):
    """
    GET /api/v1/analytics/recruiter-performance/
    Recruiter leaderboard for the Board dashboard.
    Optional ?year=&month= query params.
    """
    permission_classes = [IsAuthenticated, IsInternalStaff]

    def get(self, request):
        now   = timezone.now()
        year  = int(request.query_params.get('year',  now.year))
        month = int(request.query_params.get('month', now.month))
        cache_key = f'analytics:recruiter-perf:{year}:{month}'
        data = cache.get(cache_key)
        if not data:
            try:
                data = RecruiterPerformanceService.get_leaderboard(year=year, month=month)
                cache.set(cache_key, data, CACHE_LONG)
            except Exception as exc:
                logger.error(f"RecruiterPerformanceView error: {exc}", exc_info=True)
                return Response({'error': 'Failed to load recruiter performance.'}, status=500)
        return Response(data)


# ─── Board Reports ────────────────────────────────────────────────────────────

class BoardReportViewSet(LoggingMixin, ActionResponseMixin, ModelViewSet):
    """
    GET    /api/v1/analytics/board-reports/
    GET    /api/v1/analytics/board-reports/{id}/
    POST   /api/v1/analytics/board-reports/generate/   (custom action)
    DELETE /api/v1/analytics/board-reports/{id}/
    """
    queryset           = BoardReport.objects.select_related('requested_by').order_by('-created_at')
    serializer_class   = BoardReportSerializer
    permission_classes = [IsAuthenticated, IsInternalStaff]
    pagination_class   = StandardPagination
    http_method_names  = ['get', 'post', 'delete', 'head', 'options']

    def get_queryset(self):
        qs = super().get_queryset()
        if status_filter := self.request.query_params.get('status'):
            qs = qs.filter(status=status_filter)
        if report_type := self.request.query_params.get('report_type'):
            qs = qs.filter(report_type=report_type)
        return qs

    @action(detail=False, methods=['post'], url_path='generate')
    def generate(self, request):
        """Queue a new board report for async generation."""
        serializer = BoardReportGenerateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            report = BoardReportService.request_report(
                title=serializer.validated_data['title'],
                period=serializer.validated_data['period'],
                report_type=serializer.validated_data['report_type'],
                user=request.user,
            )
            return self.success_response(
                data=BoardReportSerializer(report).data,
                message='Report generation queued. You will be notified when ready.',
                status_code=status.HTTP_202_ACCEPTED,
            )
        except Exception as exc:
            logger.error(f"BoardReport generate failed: {exc}", exc_info=True)
            return self.error_response('Failed to queue report generation.')

    def destroy(self, request, *args, **kwargs):
        report = self.get_object()
        if report.status == BoardReport.Status.GENERATING:
            return self.error_response('Cannot delete a report that is currently being generated.')
        report.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
