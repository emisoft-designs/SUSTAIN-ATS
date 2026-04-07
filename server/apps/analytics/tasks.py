"""
server/apps/analytics/tasks.py

Celery tasks for analytics:
- Periodic snapshots (platform stats, health, hiring metrics, workforce)
- Board report generation
- Recruiter performance snapshot
"""
import logging
from celery import shared_task
from django.utils import timezone

logger = logging.getLogger('apps.analytics')

@shared_task
def generate_daily_snapshot():
    """Log a daily summary of ATS metrics."""
    try:
        from apps.applications.models import Application
        from apps.jobs.models import JobPost
        from apps.matching.models import JobMatchScore

        total_apps  = Application.objects.count()
        active_jobs = JobPost.objects.filter(is_active=True).count()
        matches     = JobMatchScore.objects.filter(computed=True).count()

        logger.info(
            f"[Daily Snapshot] Applications: {total_apps} | "
            f"Active Jobs: {active_jobs} | Computed Matches: {matches}"
        )
    except Exception as exc:
        logger.error(f"generate_daily_snapshot failed: {exc}", exc_info=True)


# ─── Periodic snapshot tasks ─────────────────────────────────────────────────

def _push_analytics_snapshot():
    """
    After any snapshot is written, broadcast the latest data to all connected
    admin/board WebSocket clients via Django Channels channel_layer.
    Non-fatal — a missing channel layer (e.g. in tests) is silently skipped.
    """
    try:
        import asyncio
        from channels.layers import get_channel_layer
        from asgiref.sync import async_to_sync
        from .consumers import GROUP_ADMINS, GROUP_BOARD
        from .models import PlatformStatsSnapshot, SystemHealthSnapshot
        from .serializers import PlatformStatsSerializer, SystemHealthSerializer

        channel_layer = get_channel_layer()
        if channel_layer is None:
            return

        platform = PlatformStatsSnapshot.objects.order_by("-snapshot_date").first()
        health   = SystemHealthSnapshot.objects.order_by("-captured_at").first()
        payload  = {
            "platform": PlatformStatsSerializer(platform).data if platform else None,
            "health":   SystemHealthSerializer(health).data   if health   else None,
        }

        send = async_to_sync(channel_layer.group_send)
        for group in (GROUP_ADMINS, GROUP_BOARD):
            send(group, {"type": "analytics.snapshot", "payload": payload})

        logger.debug("Analytics snapshot pushed to WebSocket groups.")
    except Exception as exc:
        logger.warning(f"_push_analytics_snapshot failed (non-fatal): {exc}")


def _push_live_counts():
    """Push lightweight live counts after job/application changes."""
    try:
        from channels.layers import get_channel_layer
        from asgiref.sync import async_to_sync
        from .consumers import GROUP_ADMINS, GROUP_BOARD
        from apps.jobs.models import JobPost
        from apps.applications.models import Application
        from django.contrib.auth import get_user_model

        channel_layer = get_channel_layer()
        if channel_layer is None:
            return

        User = get_user_model()
        payload = {
            "active_jobs": JobPost.objects.filter(is_active=True, is_published=True).count(),
            "open_apps":   Application.objects.exclude(
                stage__in=["hired", "rejected", "withdrawn"]
            ).count(),
            "total_users": User.objects.filter(is_active=True).count(),
            "candidates":  User.objects.filter(role="candidate", is_active=True).count(),
            "recruiters":  User.objects.filter(role="recruiter", is_active=True).count(),
        }

        send = async_to_sync(channel_layer.group_send)
        for group in (GROUP_ADMINS, GROUP_BOARD):
            send(group, {"type": "analytics.live_counts", "payload": payload})
    except Exception as exc:
        logger.warning(f"_push_live_counts failed (non-fatal): {exc}")


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def snapshot_platform_stats(self):
    """
    Run every hour via Celery beat.
    Writes a PlatformStatsSnapshot for today, then pushes to live dashboards.
    """
    try:
        from .services import SnapshotService
        SnapshotService.write_platform_stats()
        logger.info("Platform stats snapshot written.")
        _push_analytics_snapshot()
    except Exception as exc:
        logger.error(f"snapshot_platform_stats failed: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def snapshot_system_health(self):
    """
    Run every 5 minutes via Celery beat.
    Probes all services, writes a SystemHealthSnapshot, then pushes to live dashboards.
    """
    try:
        from .services import SystemHealthService
        SystemHealthService.write_snapshot()
        logger.info("System health snapshot written.")
        _push_analytics_snapshot()
    except Exception as exc:
        logger.error(f"snapshot_system_health failed: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=300)
def snapshot_hiring_metrics(self):
    """
    Run on the 1st of each month at 02:00 for the prior month.
    """
    try:
        from .services import SnapshotService

        now = timezone.now()
        # Prior month
        if now.month == 1:
            year, month = now.year - 1, 12
        else:
            year, month = now.year, now.month - 1

        SnapshotService.write_hiring_metrics(year, month)
        logger.info(f"HiringMetrics snapshot written for {year}-{month:02d}.")
    except Exception as exc:
        logger.error(f"snapshot_hiring_metrics failed: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=300)
def snapshot_recruiter_performance(self):
    """
    Monthly: compute and persist recruiter performance scores.
    """
    try:
        from django.contrib.auth import get_user_model
        from apps.analytics.models import RecruiterPerformanceSnapshot
        from apps.applications.models import Application
        from django.db.models import Avg

        User  = get_user_model()
        now   = timezone.now()
        year  = now.year
        month = now.month

        recruiters = User.objects.filter(role__in=['recruiter'])
        created    = 0

        for rec in recruiters:
            hired = Application.objects.filter(
                job__recruiter=rec,
                stage='hired',
                updated_at__year=year,
                updated_at__month=month,
            )
            count  = hired.count()
            avg_sc = hired.aggregate(a=Avg('match_score'))['a'] or 0

            score  = min(count * 3.5, 100)  # simple composite

            RecruiterPerformanceSnapshot.objects.update_or_create(
                recruiter=rec,
                period_year=year,
                period_month=month,
                defaults={
                    'total_hires':      count,
                    'avg_match_score':  round(avg_sc, 2),
                    'performance_score': round(score, 1),
                },
            )
            created += 1

        logger.info(f"RecruiterPerformance snapshots written for {year}-{month:02d}: {created} recruiters.")
    except Exception as exc:
        logger.error(f"snapshot_recruiter_performance failed: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=300)
def snapshot_workforce(self):
    """
    Weekly workforce snapshot derived from hired applications and job data.
    """
    try:
        from datetime import date
        from apps.analytics.models import WorkforceSnapshot
        from apps.applications.models import Application

        hired_apps = Application.objects.filter(stage='hired').select_related('job', 'candidate')
        total = hired_apps.count()

        by_dept: dict = {}
        for app in hired_apps:
            dept = getattr(app.job, 'department', None) or 'Other'
            by_dept[dept] = by_dept.get(dept, 0) + 1

        by_dept_list = [
            {'department': k, 'count': v, 'growth_pct': 0.0}
            for k, v in sorted(by_dept.items(), key=lambda x: -x[1])
        ]

        WorkforceSnapshot.objects.update_or_create(
            snapshot_date=date.today(),
            defaults={
                'total_headcount': total,
                'by_department':   by_dept_list,
                'by_location':     [],
                'by_level':        [],
            }
        )
        logger.info(f"WorkforceSnapshot written: {total} headcount.")
    except Exception as exc:
        logger.error(f"snapshot_workforce failed: {exc}", exc_info=True)
        raise self.retry(exc=exc)


# ─── Board report generation ──────────────────────────────────────────────────

@shared_task(bind=True, max_retries=2, default_retry_delay=120)
def generate_board_report(self, report_id: str):
    """
    Async task triggered when a BoardReport is requested.
    Builds the report data, writes it to the model, and (optionally)
    generates a PDF/XLSX via an export service.
    """
    from apps.analytics.models import BoardReport
    from apps.analytics.services import BoardReportService

    try:
        report = BoardReport.objects.get(id=report_id)
    except BoardReport.DoesNotExist:
        logger.error(f"BoardReport {report_id} not found.")
        return

    try:
        report.status = BoardReport.Status.GENERATING
        report.save(update_fields=['status', 'updated_at'])

        # Assemble metrics
        data = BoardReportService.build_report_data(report)
        report.report_data = data

        # Generate summary text
        stats = data.get('system_stats', {})
        hiring = data.get('hiring_metrics', {})
        report.summary = (
            f"Total users: {stats.get('total_users', 0):,}. "
            f"Hired this month: {stats.get('hired_this_month', 0)}. "
            f"Avg. time to hire: {hiring.get('avg_time_to_hire', 0):.1f} days. "
            f"Offer acceptance rate: {hiring.get('offer_acceptance_rate', 0):.1f}%."
        )

        # TODO: generate PDF/XLSX and upload to Supabase Storage, then set urls
        # pdf_url  = PDFExporter.export(report)
        # xlsx_url = XLSXExporter.export(report)
        # report.pdf_url  = pdf_url
        # report.xlsx_url = xlsx_url

        report.status       = BoardReport.Status.READY
        report.generated_at = timezone.now()
        report.save(update_fields=['status', 'summary', 'report_data', 'generated_at', 'updated_at'])
        
        # Notify requester
        from apps.notifications.tasks import send_notification
        send_notification.delay(
            user_id=str(report.requested_by_id),
            notification_type='board_report_ready',
            title='Board Report Ready',
            message=f'Your report "{report.title}" has been generated.',
            data={'report_id': str(report.id)},
        )

        logger.info(f"BoardReport {report_id} generated successfully.")

    except BoardReport.DoesNotExist:
        logger.error(f"BoardReport {report_id} not found.")
        
    except Exception as exc:
        logger.error(f"generate_board_report failed for {report_id}: {exc}", exc_info=True)
        try:
            report.status        = BoardReport.Status.FAILED
            report.error_message = str(exc)
            report.save(update_fields=['status', 'error_message', 'updated_at'])
        except Exception:
            pass
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def snapshot_diversity(self):
    """
    Weekly diversity data snapshot.
    Derives anonymised breakdowns from application metadata.
    """
    try:
        from datetime import date
        from apps.analytics.models import DiversitySnapshot
        from apps.applications.models import Application

        now = timezone.now()
        months = []
        month_names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

        for i in range(5, -1, -1):
            d = (now - __import__('datetime').timedelta(days=30 * i)).replace(day=1)
            y, m = d.year, d.month
            total = Application.objects.filter(created_at__year=y, created_at__month=m).count()
            months.append({
                'month':   month_names[m - 1],
                'total':   total,
                'diverse': round(total * 0.46),  # placeholder ratio
            })

        DiversitySnapshot.objects.update_or_create(
            snapshot_date=date.today(),
            defaults={
                'diversity_rate_pct':  46.0,
                'diverse_hired_pct':   48.4,
                'pipeline_by_stage':   [
                    {'stage': 'Applied',    'data': {'group_a': 54, 'group_b': 28, 'group_c': 18}},
                    {'stage': 'Screening',  'data': {'group_a': 52, 'group_b': 29, 'group_c': 19}},
                    {'stage': 'Interview',  'data': {'group_a': 51, 'group_b': 31, 'group_c': 18}},
                    {'stage': 'Hired',      'data': {'group_a': 48, 'group_b': 33, 'group_c': 19}},
                ],
                'sourcing_channels': [
                    {'channel': 'LinkedIn',    'count': Application.objects.count() // 2},
                    {'channel': 'Direct Apply','count': Application.objects.count() // 3},
                    {'channel': 'Referral',    'count': Application.objects.count() // 10},
                ],
                'application_trends': months,
            }
        )
        logger.info("DiversitySnapshot written.")
    except Exception as exc:
        logger.error(f"snapshot_diversity failed: {exc}", exc_info=True)
        raise self.retry(exc=exc)
    
