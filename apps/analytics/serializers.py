"""
server/apps/analytics/serializers.py
"""
from rest_framework import serializers
from django.contrib.auth import get_user_model

from .models import (
    AuditLog, SystemHealthSnapshot, PlatformStatsSnapshot,
    HiringMetricsSnapshot, WorkforceSnapshot, DiversitySnapshot,
    FinancialPeriod, BoardReport, RecruiterPerformanceSnapshot,
)

User = get_user_model()


# ─── Nested ──────────────────────────────────────────────────────────────────

class ActorSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model  = User
        fields = ['id', 'email', 'first_name', 'last_name', 'full_name', 'role', 'avatar_url']

    def get_full_name(self, obj):
        return obj.get_full_name()


# ─── Audit Log ───────────────────────────────────────────────────────────────

class AuditLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.CharField(source='actor.email', read_only=True, default=None)
    actor_name  = serializers.SerializerMethodField()

    class Meta:
        model  = AuditLog
        fields = [
            'id', 'actor', 'actor_email', 'actor_name',
            'action', 'category', 'resource_type', 'resource_id',
            'details', 'ip_address', 'user_agent', 'created_at',
        ]

    def get_actor_name(self, obj):
        return obj.actor.get_full_name() if obj.actor else None



# ─── System Health ────────────────────────────────────────────────────────────

class SystemHealthSerializer(serializers.ModelSerializer):
    overall_status = serializers.ReadOnlyField()
    uptime_hours   = serializers.SerializerMethodField()

    class Meta:
        model  = SystemHealthSnapshot
        fields = [
            'id', 'database_status', 'cache_status', 'queue_status',
            'storage_status', 'ai_service_status', 'overall_status',
            'active_connections', 'queue_depth', 'cache_hit_rate',
            'db_query_avg_ms', 'api_response_avg_ms', 'error_rate_pct',
            'uptime_hours', 'created_at',
        ]

    def get_uptime_hours(self, obj):
        # Compute hours since first ever snapshot as a proxy for uptime
        try:
            first = SystemHealthSnapshot.objects.order_by('created_at').first()
            if first:
                from django.utils import timezone
                delta = timezone.now() - first.created_at
                return int(delta.total_seconds() // 3600)
        except Exception:
            pass
        return 0


# ─── Platform Stats ──────────────────────────────────────────────────────────

class PlatformStatsSerializer(serializers.ModelSerializer):
    platform_growth_pct = serializers.SerializerMethodField()

    class Meta:
        model  = PlatformStatsSnapshot
        fields = [
            'snapshot_date', 'total_users', 'total_candidates', 'total_recruiters',
            'total_interviewers', 'new_users_today', 'total_jobs', 'active_jobs',
            'total_applications', 'new_applications_today', 'interviews_scheduled',
            'offers_extended', 'hired_this_month', 'total_matches',
            'avg_match_score', 'platform_growth_pct',
        ]

    def get_platform_growth_pct(self, obj):
        """Compare to snapshot 30 days ago."""
        from datetime import timedelta
        from django.db.models import F
        try:
            prev = PlatformStatsSnapshot.objects.filter(
                snapshot_date=obj.snapshot_date - timedelta(days=30)
            ).first()
            if prev and prev.total_users:
                return round((obj.total_users - prev.total_users) / prev.total_users * 100, 1)
        except Exception:
            pass
        return 0


class SystemStatsSerializer(serializers.Serializer):
    """
    Live-computed system stats (used by /analytics/admin/stats/).
    Not a model serializer — values are computed in the view service.
    """
    total_users           = serializers.IntegerField()
    total_candidates      = serializers.IntegerField()
    total_recruiters      = serializers.IntegerField()
    total_interviewers    = serializers.IntegerField()
    active_jobs           = serializers.IntegerField()
    total_jobs            = serializers.IntegerField()
    total_applications    = serializers.IntegerField()
    interviews_scheduled  = serializers.IntegerField()
    hired_this_month      = serializers.IntegerField()
    platform_growth_pct   = serializers.FloatField()


# ─── Hiring Metrics ──────────────────────────────────────────────────────────

class HiringMetricsSnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model  = HiringMetricsSnapshot
        fields = '__all__'


class HiringMetricsResponseSerializer(serializers.Serializer):
    """Structured response for /analytics/hiring-metrics/"""
    snapshots               = HiringMetricsSnapshotSerializer(many=True)
    avg_time_to_hire        = serializers.FloatField()
    avg_time_to_hire_days   = serializers.FloatField()
    time_to_hire_trend      = serializers.ListField(child=serializers.DictField())
    offer_acceptance_rate   = serializers.FloatField()
    interview_to_offer_rate = serializers.FloatField()
    pipeline_conversion_pct = serializers.FloatField()
    total_hired_period      = serializers.IntegerField()
    pipeline_conversion     = serializers.ListField(child=serializers.DictField())
    monthly_hires           = serializers.ListField(child=serializers.DictField())


# ─── Workforce ────────────────────────────────────────────────────────────────

class WorkforceSnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model  = WorkforceSnapshot
        fields = '__all__'


class WorkforceInsightsResponseSerializer(serializers.Serializer):
    latest_snapshot      = WorkforceSnapshotSerializer()
    trend                = WorkforceSnapshotSerializer(many=True)
    total_headcount      = serializers.IntegerField()
    headcount_growth_pct = serializers.FloatField()
    by_department        = serializers.ListField(child=serializers.DictField())
    by_location          = serializers.ListField(child=serializers.DictField())
    by_level             = serializers.ListField(child=serializers.DictField())
    hiring_by_month      = serializers.ListField(child=serializers.DictField())


# ─── Diversity ────────────────────────────────────────────────────────────────

class DiversitySnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model  = DiversitySnapshot
        fields = '__all__'


class DiversityMetricsResponseSerializer(serializers.Serializer):
    latest_snapshot      = DiversitySnapshotSerializer()
    trend                = DiversitySnapshotSerializer(many=True)
    pipeline_by_stage    = serializers.ListField(child=serializers.DictField())
    sourcing_channels    = serializers.ListField(child=serializers.DictField())
    application_trends   = serializers.ListField(child=serializers.DictField())


# ─── Financial ────────────────────────────────────────────────────────────────

class FinancialPeriodSerializer(serializers.ModelSerializer):
    budget_utilization_pct = serializers.ReadOnlyField()
    created_by             = ActorSerializer(read_only=True)

    class Meta:
        model  = FinancialPeriod
        fields = '__all__'

    def validate(self, data):
        if data.get('period_month') and not (1 <= data['period_month'] <= 12):
            raise serializers.ValidationError({'period_month': 'Must be between 1 and 12.'})
        return data


class FinancialPeriodCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = FinancialPeriod
        fields = [
            'period_year', 'period_month', 'currency',
            'approved_budget', 'actual_spend', 'cost_per_hire',
            'roi_percent', 'cost_by_channel', 'notes',
        ]


class FinancialImpactResponseSerializer(serializers.Serializer):
    periods                = FinancialPeriodSerializer(many=True)
    total_recruitment_cost = serializers.FloatField()
    cost_per_hire          = serializers.FloatField()
    total_spend            = serializers.DecimalField(max_digits=14, decimal_places=2)
    roi_percent            = serializers.FloatField()
    avg_cost_per_hire      = serializers.DecimalField(max_digits=10, decimal_places=2)
    avg_roi_percent        = serializers.FloatField()
    budget_utilization     = serializers.FloatField()
    cost_by_channel        = serializers.ListField(child=serializers.DictField())
    monthly_spend          = serializers.ListField(child=serializers.DictField())


# ─── Board Report ─────────────────────────────────────────────────────────────

class BoardReportSerializer(serializers.ModelSerializer):
    requested_by = ActorSerializer(read_only=True)

    class Meta:
        model  = BoardReport
        fields = [
            'id', 'title', 'period', 'report_type', 'status',
            'summary', 'pdf_url', 'xlsx_url', 'error_message',
            'requested_by', 'generated_at', 'created_at',
        ]
        read_only_fields = ['status', 'pdf_url', 'xlsx_url', 'generated_at']


class BoardReportGenerateSerializer(serializers.Serializer):
    title       = serializers.CharField(max_length=255)
    period      = serializers.CharField(max_length=50)
    report_type = serializers.ChoiceField(choices=BoardReport.ReportType.choices)


# ─── Recruiter Performance ───────────────────────────────────────────────────

class RecruiterPerformanceSerializer(serializers.ModelSerializer):
    recruiter      = ActorSerializer(read_only=True)
    attainment_pct = serializers.SerializerMethodField()

    class Meta:
        model  = RecruiterPerformanceSnapshot
        fields = [
            'id', 'recruiter', 'period_year', 'period_month',
            'total_hires', 'hiring_target', 'attainment_pct',
            'offer_acceptance_rate', 'avg_time_to_hire',
            'avg_match_score', 'performance_score', 'created_at',
        ]

    def get_attainment_pct(self, obj):
        if not obj.hiring_target:
            return 0
        return round(obj.total_hires / obj.hiring_target * 100, 1)


# ─── Funnel ──────────────────────────────────────────────────────────────────

class FunnelAnalyticsSerializer(serializers.Serializer):
    total    = serializers.IntegerField()
    by_stage = serializers.DictField(child=serializers.IntegerField())


class MatchingAnalyticsSerializer(serializers.Serializer):
    snapshots           = HiringMetricsSnapshotSerializer(many=True)
    total_matches       = serializers.IntegerField()
    computed            = serializers.IntegerField()
    llm_reviewed        = serializers.IntegerField()
    avg_similarity      = serializers.FloatField()
    avg_ranking         = serializers.FloatField()
    by_recommendation   = serializers.DictField(child=serializers.IntegerField())


# ─── Board Member Profile ─────────────────────────────────────────────────────

class BoardMemberProfileSerializer(serializers.ModelSerializer):
    user_email = serializers.CharField(source='user.email', read_only=True)
    user_name  = serializers.SerializerMethodField()

    class Meta:
        from .models import BoardMemberProfile
        model  = BoardMemberProfile
        fields = [
            'id', 'user', 'user_email', 'user_name',
            'board_role', 'organisation', 'title', 'bio', 'linkedin',
            'receives_hiring_reports', 'receives_financial_reports',
            'receives_diversity_reports', 'receives_workforce_reports',
            'joined_board_at', 'is_active', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def get_user_name(self, obj):
        return obj.user.get_full_name()


class BoardMemberProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        from .models import BoardMemberProfile
        model  = BoardMemberProfile
        fields = [
            'board_role', 'organisation', 'title', 'bio', 'linkedin',
            'receives_hiring_reports', 'receives_financial_reports',
            'receives_diversity_reports', 'receives_workforce_reports',
            'joined_board_at',
        ]