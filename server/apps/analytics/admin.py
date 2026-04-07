"""
server/apps/analytics/admin.py
"""
from django.contrib import admin
from django.utils.html import format_html
from .models import (
    AuditLog, SystemHealthSnapshot, PlatformStatsSnapshot,
    HiringMetricsSnapshot, WorkforceSnapshot, DiversitySnapshot,
    FinancialPeriod, BoardReport, RecruiterPerformanceSnapshot, 
    BoardMemberProfile,
) 


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display   = ['created_at', 'actor', 'action', 'category', 'resource_type', 'resource_id', 'ip_address']
    list_filter    = ['category', 'action']
    search_fields  = ['action', 'resource_type', 'resource_id', 'actor__email']
    readonly_fields = ['id', 'actor', 'action', 'category', 'resource_type', 'resource_id', 'details', 'ip_address', 'user_agent', 'created_at']
    ordering       = ['-created_at']
    date_hierarchy = 'created_at'

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser

@admin.register(SystemHealthSnapshot)
class SystemHealthSnapshotAdmin(admin.ModelAdmin):
    list_display  = ['created_at', 'database_status', 'cache_status', 'queue_status', 'storage_status', 'ai_service_status', 'active_connections', 'queue_depth', 'overall_status']
    list_filter   = ['database_status', 'cache_status']
    readonly_fields = [f.name for f in SystemHealthSnapshot._meta.get_fields() if not f.many_to_many and not f.one_to_many]
    ordering      = ['-created_at']
    date_hierarchy = 'created_at'

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(PlatformStatsSnapshot)
class PlatformStatsSnapshotAdmin(admin.ModelAdmin):
    list_display  = ['snapshot_date', 'total_users', 'total_applications', 'active_jobs', 'hired_this_month']
    readonly_fields = [f.name for f in PlatformStatsSnapshot._meta.get_fields() if not f.many_to_many and not f.one_to_many]
    ordering      = ['-snapshot_date']


@admin.register(HiringMetricsSnapshot)
class HiringMetricsSnapshotAdmin(admin.ModelAdmin):
    list_display  = ['period_year', 'total_applications', 'period_month', 'total_hired', 'hiring_target', 'avg_time_to_hire_days', 'offer_acceptance_rate']
    list_filter   = ['period_year']
    ordering      = ['-period_year', '-period_month']


@admin.register(WorkforceSnapshot)
class WorkforceSnapshotAdmin(admin.ModelAdmin):
    list_display  = ['snapshot_date', 'total_headcount', 'new_hires_this_month']
    ordering      = ['-snapshot_date']


@admin.register(DiversitySnapshot)
class DiversitySnapshotAdmin(admin.ModelAdmin):
    list_display  = ['snapshot_date', 'diversity_rate_pct', 'diverse_hired_pct']
    ordering      = ['-snapshot_date']


@admin.register(FinancialPeriod)
class FinancialPeriodAdmin(admin.ModelAdmin):
    list_display  = ['period_year', 'period_month', 'currency', 'approved_budget', 'actual_spend', 'cost_per_hire', 'roi_percent', 'created_by']
    list_filter   = ['period_year', 'currency']
    search_fields = ['notes']
    ordering      = ['-period_year', '-period_month']
    raw_id_fields = ['created_by']


@admin.register(BoardReport)
class BoardReportAdmin(admin.ModelAdmin):
    list_display   = ['title', 'period', 'report_type', 'status_badge', 'requested_by', 'generated_at', 'created_at']
    list_filter    = ['status', 'report_type']
    search_fields  = ['title', 'period']
    readonly_fields = ['id', 'status', 'summary', 'pdf_url', 'xlsx_url', 'report_data', 'error_message', 'generated_at', 'created_at']
    raw_id_fields  = ['requested_by']
    ordering       = ['-created_at']

    def status_badge(self, obj):
        colors = {
            'pending':    '#6b7280',
            'generating': '#d97706',
            'ready':      '#059669',
            'failed':     '#dc2626',
        }
        color = colors.get(obj.status, '#6b7280')
        return format_html(
            '<span style="background:{};color:white;padding:2px 8px;border-radius:12px;font-size:11px">{}</span>',
            color, obj.get_status_display()
        )
    status_badge.short_description = 'Status'


@admin.register(RecruiterPerformanceSnapshot)
class RecruiterPerformanceSnapshotAdmin(admin.ModelAdmin):
    list_display  = ['recruiter', 'period_year', 'period_month', 'total_hires', 'hiring_target', 'performance_score']
    list_filter   = ['period_year', 'period_month']
    search_fields = ['recruiter__email', 'recruiter__first_name', 'recruiter__last_name']
    raw_id_fields = ['recruiter']
    ordering      = ['-period_year', '-period_month', '-performance_score']


@admin.register(BoardMemberProfile)
class BoardMemberProfileAdmin(admin.ModelAdmin):
    list_display  = ['user', 'board_role', 'organisation', 'title', 'is_active', 'joined_board_at']
    list_filter   = ['board_role', 'is_active']
    search_fields = ['user__email', 'user__first_name', 'user__last_name', 'organisation']
    raw_id_fields = ['user']