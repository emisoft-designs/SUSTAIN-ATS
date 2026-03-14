"""
server/apps/analytics/models.py

Shared analytics models used by both Admin and Board apps.
Stores audit logs, system metrics, platform stats snapshots,
board reports, and recruitment analytics aggregates.
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model
from django.utils import timezone

User = get_user_model()


class AuditLog(models.Model):
    """
    Immutable audit trail for all administrative actions.
    Created via signals and explicit service calls.
    """
    class ActionCategory(models.TextChoices):
        USER        = 'user',        'User Management'
        JOB         = 'job',         'Job Management'
        APPLICATION = 'application', 'Application'
        INTERVIEW   = 'interview',   'Interview'
        SYSTEM      = 'system',      'System'
        ANALYTICS   = 'analytics',   'Analytics'
        PERMISSION  = 'permission',  'Permission'
        ONBOARDING  = 'onboarding',  'Onboarding'

    id            = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    actor         = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True,
        related_name='audit_logs', db_index=True
    )
    action        = models.CharField(max_length=100, db_index=True)  # e.g. "user.role_updated"
    category      = models.CharField(
        max_length=20, choices=ActionCategory.choices,
        default=ActionCategory.SYSTEM, db_index=True
    )
    resource_type = models.CharField(max_length=50, db_index=True)   # e.g. "User", "JobPost"
    resource_id   = models.CharField(max_length=100, blank=True, db_index=True)
    details       = models.JSONField(default=dict, blank=True)       # before/after state, metadata
    ip_address    = models.GenericIPAddressField(null=True, blank=True)
    user_agent    = models.TextField(blank=True)
    created_at    = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'analytics_audit_logs'
        ordering = ['-created_at']
        indexes  = [
            models.Index(fields=['actor', '-created_at']),
            models.Index(fields=['category', '-created_at']),
            models.Index(fields=['resource_type', 'resource_id']),
        ]

    def __str__(self):
        return f"[{self.category}] {self.action} by {self.actor} at {self.created_at}"


class SystemHealthSnapshot(models.Model):
    """
    Periodic snapshots of platform health metrics.
    Written by a Celery beat task every 5 minutes.
    """
    id                  = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    database_status     = models.CharField(max_length=10, default='healthy')
    cache_status        = models.CharField(max_length=10, default='healthy')
    queue_status        = models.CharField(max_length=10, default='healthy')
    storage_status      = models.CharField(max_length=10, default='healthy')
    ai_service_status   = models.CharField(max_length=10, default='healthy')

    active_connections  = models.PositiveIntegerField(default=0)
    queue_depth         = models.PositiveIntegerField(default=0)
    cache_hit_rate      = models.FloatField(default=0)
    db_query_avg_ms     = models.FloatField(default=0)
    api_response_avg_ms = models.FloatField(default=0)
    error_rate_pct      = models.FloatField(default=0)

    # Raw metric payloads from each service
    database_metrics  = models.JSONField(default=dict, blank=True)
    queue_metrics     = models.JSONField(default=dict, blank=True)
    cache_metrics     = models.JSONField(default=dict, blank=True)

    created_at        = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'analytics_system_health_snapshots'
        ordering = ['-created_at']
        get_latest_by = 'created_at'

    def __str__(self):
        return f"HealthSnapshot @ {self.created_at}"

    @property
    def overall_status(self):
        statuses = [
            self.database_status, self.cache_status,
            self.queue_status, self.storage_status, self.ai_service_status,
        ]
        if any(s == 'down' for s in statuses):
            return 'down'
        if any(s == 'degraded' for s in statuses):
            return 'degraded'
        return 'healthy'


class PlatformStatsSnapshot(models.Model):
    """
    Daily snapshot of platform-wide aggregate statistics.
    Computed by Celery beat and used for trend charts.
    """
    id                    = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    snapshot_date         = models.DateField(unique=True, db_index=True)

    # User counts
    total_users           = models.PositiveIntegerField(default=0)
    total_candidates      = models.PositiveIntegerField(default=0)
    total_recruiters      = models.PositiveIntegerField(default=0)
    total_interviewers    = models.PositiveIntegerField(default=0)
    new_users_today       = models.PositiveIntegerField(default=0)

    # Job / application counts
    total_jobs            = models.PositiveIntegerField(default=0)
    active_jobs           = models.PositiveIntegerField(default=0)
    total_applications    = models.PositiveIntegerField(default=0)
    new_applications_today = models.PositiveIntegerField(default=0)

    # Hiring pipeline
    interviews_scheduled  = models.PositiveIntegerField(default=0)
    offers_extended       = models.PositiveIntegerField(default=0)
    hired_this_month      = models.PositiveIntegerField(default=0)

    # AI matching
    total_matches         = models.PositiveIntegerField(default=0)
    avg_match_score       = models.FloatField(default=0)

    created_at            = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'analytics_platform_stats_snapshots'
        ordering = ['-snapshot_date']

    def __str__(self):
        return f"PlatformStats {self.snapshot_date}"


class HiringMetricsSnapshot(models.Model):
    """
    Monthly hiring performance metrics for Board reporting.
    Computed on the 1st of each month for the prior month.
    """
    id                      = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    period_year             = models.PositiveIntegerField()
    period_month            = models.PositiveIntegerField()   # 1–12

    # Volume
    total_applications      = models.PositiveIntegerField(default=0)
    total_hired             = models.PositiveIntegerField(default=0)
    hiring_target           = models.PositiveIntegerField(default=0)

    # Speed
    avg_time_to_hire_days   = models.FloatField(default=0)   # offer_date - applied_date

    # Quality
    offer_acceptance_rate   = models.FloatField(default=0)   # accepted / offers * 100
    interview_to_offer_rate = models.FloatField(default=0)   # offers / interviews * 100
    pipeline_conversion_pct = models.FloatField(default=0)   # hired / applied * 100

    # Cost (populated from FinancialPeriod)
    total_recruitment_cost  = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    cost_per_hire           = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Stage breakdown (counts)
    stage_counts            = models.JSONField(default=dict, blank=True)

    created_at              = models.DateTimeField(auto_now_add=True)
    updated_at              = models.DateTimeField(auto_now=True)

    class Meta:
        db_table        = 'analytics_hiring_metrics_snapshots'
        unique_together = ('period_year', 'period_month')
        ordering        = ['-period_year', '-period_month']

    def __str__(self):
        return f"HiringMetrics {self.period_year}-{self.period_month:02d}"


class WorkforceSnapshot(models.Model):
    """
    Periodic workforce composition snapshot for Board insights.
    """
    id                      = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    snapshot_date           = models.DateField(unique=True)

    total_headcount         = models.PositiveIntegerField(default=0)
    new_hires_this_month    = models.PositiveIntegerField(default=0)
    attrition_this_month    = models.PositiveIntegerField(default=0)

    # Breakdowns stored as JSON for flexibility
    by_department           = models.JSONField(default=list, blank=True)
    # [{"department": "Engineering", "count": 624, "growth_pct": 22.1}, ...]

    by_location             = models.JSONField(default=list, blank=True)
    # [{"location": "Berlin", "count": 542}, ...]

    by_level                = models.JSONField(default=list, blank=True)
    # [{"level": "senior", "count": 512}, ...]

    created_at              = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table  = 'analytics_workforce_snapshots'
        ordering  = ['-snapshot_date']
        get_latest_by = 'snapshot_date'

    def __str__(self):
        return f"WorkforceSnapshot {self.snapshot_date}"


class DiversitySnapshot(models.Model):
    """
    Anonymised diversity pipeline data for Board D&I reporting.
    No PII is stored — only aggregate percentages.
    """
    id              = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    snapshot_date   = models.DateField(unique=True)

    # Application-level diversity rate (% flagged as diverse pipeline)
    diversity_rate_pct          = models.FloatField(default=0)
    diverse_hired_pct           = models.FloatField(default=0)

    # Pipeline breakdown by anonymised group
    pipeline_by_stage           = models.JSONField(default=list, blank=True)
    # [{"stage": "Applied", "data": {"group_a": 54, "group_b": 28, "group_c": 18}}, ...]

    # Sourcing channel breakdown
    sourcing_channels           = models.JSONField(default=list, blank=True)
    # [{"channel": "LinkedIn", "count": 8234}, ...]

    # Monthly trend: total vs diverse
    application_trends          = models.JSONField(default=list, blank=True)

    created_at      = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table  = 'analytics_diversity_snapshots'
        ordering  = ['-snapshot_date']
        get_latest_by = 'snapshot_date'

    def __str__(self):
        return f"DiversitySnapshot {self.snapshot_date}"


class FinancialPeriod(models.Model):
    """
    Monthly recruitment financial data entered / imported by HR/Finance.
    Used by Board financial impact dashboards.
    """
    id                      = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    period_year             = models.PositiveIntegerField()
    period_month            = models.PositiveIntegerField()
    currency                = models.CharField(max_length=10, default='EUR')

    # Budget vs actual
    approved_budget         = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    actual_spend            = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    # Computed
    cost_per_hire           = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    roi_percent             = models.FloatField(default=0)

    # Channel breakdown [{"channel": "LinkedIn", "cost": 840000, "hires": 78}, ...]
    cost_by_channel         = models.JSONField(default=list, blank=True)

    notes                   = models.TextField(blank=True)
    created_by              = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name='financial_periods'
    )
    created_at              = models.DateTimeField(auto_now_add=True)
    updated_at              = models.DateTimeField(auto_now=True)

    class Meta:
        db_table        = 'analytics_financial_periods'
        unique_together = ('period_year', 'period_month')
        ordering        = ['-period_year', '-period_month']

    def __str__(self):
        return f"FinancialPeriod {self.period_year}-{self.period_month:02d}"

    @property
    def budget_utilization_pct(self):
        if not self.approved_budget:
            return 0
        return round(float(self.actual_spend) / float(self.approved_budget) * 100, 1)


class BoardReport(models.Model):
    """
    Generated executive board reports (PDF/XLSX exports).
    """
    class Status(models.TextChoices):
        PENDING    = 'pending',    'Pending'
        GENERATING = 'generating', 'Generating'
        READY      = 'ready',      'Ready'
        FAILED     = 'failed',     'Failed'

    class ReportType(models.TextChoices):
        HIRING      = 'hiring',      'Hiring Performance'
        WORKFORCE   = 'workforce',   'Workforce Analytics'
        DIVERSITY   = 'diversity',   'Diversity & Inclusion'
        FINANCIAL   = 'financial',   'Financial Impact'
        COMPREHENSIVE = 'comprehensive', 'Comprehensive'

    id            = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title         = models.CharField(max_length=255)
    period        = models.CharField(max_length=50)          # "Q4 2024", "FY 2024", etc.
    report_type   = models.CharField(
        max_length=20, choices=ReportType.choices, default=ReportType.COMPREHENSIVE
    )
    status        = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    summary       = models.TextField(blank=True)
    pdf_url       = models.URLField(blank=True)
    xlsx_url      = models.URLField(blank=True)
    report_data   = models.JSONField(default=dict, blank=True)  # cached metrics at time of gen
    error_message = models.TextField(blank=True)

    requested_by  = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name='requested_reports'
    )
    generated_at  = models.DateTimeField(null=True, blank=True)
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'analytics_board_reports'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} [{self.status}]"


class RecruiterPerformanceSnapshot(models.Model):
    """
    Monthly per-recruiter performance metrics.
    """
    id                  = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recruiter           = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='performance_snapshots'
    )
    period_year         = models.PositiveIntegerField()
    period_month        = models.PositiveIntegerField()

    total_hires         = models.PositiveIntegerField(default=0)
    hiring_target       = models.PositiveIntegerField(default=0)
    offer_acceptance_rate = models.FloatField(default=0)
    avg_time_to_hire    = models.FloatField(default=0)
    avg_match_score     = models.FloatField(default=0)
    performance_score   = models.FloatField(default=0)   # composite 0–100

    created_at          = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table        = 'analytics_recruiter_performance_snapshots'
        unique_together = ('recruiter', 'period_year', 'period_month')
        ordering        = ['-period_year', '-period_month', '-performance_score']

    def __str__(self):
        return f"RecruiterPerf {self.recruiter} {self.period_year}-{self.period_month:02d}"

class BoardMemberProfile(models.Model):
    """
    Profile for Board-level users: funders, project managers, executives.
    Minimal data — these users consume analytics and approve strategy,
    they do not operate the ATS day-to-day.
    """

    class BoardRole(models.TextChoices):
        FUNDER          = 'funder',          'Funder / Investor'
        CHAIR           = 'chair',           'Board Chair'
        PROJECT_MANAGER = 'project_manager', 'Overall Project Manager'
        EXECUTIVE       = 'executive',       'Executive (C-Suite)'
        NON_EXECUTIVE   = 'non_executive',   'Non-Executive Director'
        ADVISOR         = 'advisor',         'Strategic Advisor'

    id              = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user            = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name='board_profile'
    )
    board_role      = models.CharField(
        max_length=30, choices=BoardRole.choices, default=BoardRole.NON_EXECUTIVE
    )
    organisation    = models.CharField(max_length=255, blank=True)  # company/fund they represent
    title           = models.CharField(max_length=150, blank=True)  # formal job title
    bio             = models.TextField(blank=True)
    linkedin        = models.URLField(blank=True)

    # Access control — which report types they should receive
    receives_hiring_reports     = models.BooleanField(default=True)
    receives_financial_reports  = models.BooleanField(default=True)
    receives_diversity_reports  = models.BooleanField(default=False)
    receives_workforce_reports  = models.BooleanField(default=False)

    joined_board_at = models.DateField(null=True, blank=True)
    is_active       = models.BooleanField(default=True)
    created_at      = models.DateTimeField(auto_now_add=True)
    updated_at      = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'analytics_board_member_profiles'
        ordering = ['board_role', 'user__last_name']

    def __str__(self):
        return f"BoardProfile({self.user.email} — {self.get_board_role_display()})"