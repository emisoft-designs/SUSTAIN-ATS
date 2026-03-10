"""
server/apps/analytics/services.py

Business logic for computing analytics metrics.
All heavy DB work is here so views stay thin.
"""
import logging
from datetime import date, timedelta
from decimal import Decimal
from django.db.models import Count, Avg, Q, F, Sum, Min, Max
from django.utils import timezone
from django.contrib.auth import get_user_model
from .models import (
    AuditLog, SystemHealthSnapshot, PlatformStatsSnapshot,
    HiringMetricsSnapshot, WorkforceSnapshot, DiversitySnapshot,
    FinancialPeriod, BoardReport, RecruiterPerformanceSnapshot,
)

logger = logging.getLogger('apps.analytics')
User = get_user_model()

class AuditService:
    """Centralised audit log writer — call from signals or service layer."""

    @classmethod
    def log(
        cls,
        actor,
        action: str,
        category: str,
        resource_type: str,
        resource_id: str = '',
        details: dict = None,
        request=None,
    ) -> AuditLog:
        ip = None
        ua = ''
        if request:
            ip = cls._get_client_ip(request)
            ua = request.META.get('HTTP_USER_AGENT', '') if request else ''

        return AuditLog.objects.create(
            actor=actor,
            action=action,
            category=category,
            resource_type=resource_type,
            resource_id=str(resource_id),
            details=details or {},
            ip_address=ip,
            user_agent=ua,
        )

    @staticmethod
    def _get_client_ip(request):
        x_forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded:
            return x_forwarded.split(',')[0].strip()
        return request.META.get('REMOTE_ADDR')

class SystemStatsService:
    """Compute live platform-wide statistics for Admin dashboard."""

    @classmethod
    def get_stats(cls) -> dict:
        from datetime import date, timedelta
        from django.utils import timezone
        from apps.jobs.models import JobPost
        from apps.applications.models import Application
        from apps.interviews.models import LiveInterview
        from apps.matching.models import JobMatchScore
        from apps.analytics.models import PlatformStatsSnapshot

        now = timezone.now()
        today = now.date()
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

        # ---------------- USERS ----------------
        user_qs = User.objects.filter(is_active=True)

        total_users = user_qs.count()
        total_candidates = user_qs.filter(role="candidate").count()
        total_recruiters = user_qs.filter(role="recruiter").count()
        total_interviewers = user_qs.filter(role="interviewer").count()

        new_users_today = user_qs.filter(created_at__date=today).count()

        # ---------------- JOBS ----------------
        job_qs = JobPost.objects.all()

        total_jobs = job_qs.count()
        active_jobs = job_qs.filter(
            is_active=True,
            is_published=True
        ).count()

        # ---------------- APPLICATIONS ----------------
        app_qs = Application.objects.all()

        total_applications = app_qs.count()

        total_pending_review = app_qs.filter(
            recruiter_approved__isnull=True,
            status="active",
        ).count()

        hired_this_month = app_qs.filter(
            stage="hired",
            updated_at__gte=month_start,
        ).count()

        new_applications_today = app_qs.filter(
            created_at__date=today
        ).count()

        # ---------------- INTERVIEWS ----------------
        interviews_scheduled = LiveInterview.objects.filter(
            status="scheduled"
        ).count()

        # ---------------- MATCHING ----------------
        total_matches = JobMatchScore.objects.filter(
            computed=True
        ).count()

        # ---------------- PLATFORM GROWTH ----------------
        prev_snapshot = PlatformStatsSnapshot.objects.filter(
            snapshot_date=today - timedelta(days=30)
        ).first()

        if prev_snapshot and prev_snapshot.total_users:
            growth_pct = round(
                (total_users - prev_snapshot.total_users)
                / prev_snapshot.total_users * 100,
                1,
            )
        else:
            growth_pct = 0.0

        # ---------------- RETURN ----------------
        return {
            "total_users": total_users,
            "new_users_today": new_users_today,
            "total_candidates": total_candidates,
            "total_recruiters": total_recruiters,
            "total_interviewers": total_interviewers,

            "active_jobs": active_jobs,
            "total_jobs": total_jobs,

            "total_job_matches": total_matches,

            "total_applications": total_applications,
            "total_pending_review": total_pending_review,
            "new_applications_today": new_applications_today,

            "interviews_scheduled": interviews_scheduled,

            "hired_this_month": hired_this_month,
            "platform_growth_pct": growth_pct,
        }

class SystemHealthService:
    """Platform service health monitoring and probes."""

    # ---------------------------------------------------------
    # PUBLIC ENTRYPOINT
    # ---------------------------------------------------------

    @classmethod
    def get_current_health(cls) -> dict:
        """
        Return latest persisted snapshot.
        If none exists, run live probe.
        """
        from apps.analytics.models import SystemHealthSnapshot
        from apps.analytics.serializers import SystemHealthSerializer

        try:
            snap = SystemHealthSnapshot.objects.latest("created_at")

            data = SystemHealthSerializer(snap).data
            data["overall_status"] = snap.overall_status
            return data

        except SystemHealthSnapshot.DoesNotExist:
            return cls._probe_services()

    # ---------------------------------------------------------
    # MAIN PROBE
    # ---------------------------------------------------------

    @classmethod
    def _probe_services(cls) -> dict:
        """Run full system health probes."""
        from django.db import connection
        from django.conf import settings
        import redis
        import time

        health = {
            "database_status": "healthy",
            "cache_status": "healthy",
            "queue_status": "healthy",
            "storage_status": "healthy",
            "ai_service_status": "healthy",
            "active_connections": 0,
            "queue_depth": 0,
            "cache_hit_rate": 0,
            "db_query_avg_ms": 0,
            "api_response_avg_ms": 0,
            "error_rate_pct": 0,
            "uptime_hours": 0,
        }

        # ---------------- Database check ----------------
        try:
            t0 = time.monotonic()

            with connection.cursor() as cur:
                cur.execute("SELECT 1")

            health["db_query_avg_ms"] = round((time.monotonic() - t0) * 1000, 2)
            health["active_connections"] = cls._get_db_connections()

        except Exception as exc:
            logger.error(f"DB health probe failed: {exc}")
            health["database_status"] = "down"

        # ---------------- Redis / Cache ----------------
        try:
            r_url = getattr(settings, "CELERY_BROKER_URL", "redis://localhost:6379/0")
            r = redis.from_url(r_url, socket_connect_timeout=2)

            info = r.info()
            hits = info.get("keyspace_hits", 0)
            misses = info.get("keyspace_misses", 1)

            health["cache_hit_rate"] = round(hits / max(hits + misses, 1) * 100, 1)

        except Exception as exc:
            logger.warning(f"Redis health probe failed: {exc}")
            health["cache_status"] = "degraded"

        # ---------------- Queue depth ----------------
        try:
            r_url = getattr(settings, "CELERY_BROKER_URL", "redis://localhost:6379/0")
            r = redis.from_url(r_url, socket_connect_timeout=2)

            health["queue_depth"] = r.llen("celery") or 0

        except Exception:
            health["queue_status"] = "degraded"

        health["overall_status"] = cls._calculate_overall_status(health)

        return health

    # ---------------------------------------------------------
    # LIGHTWEIGHT FALLBACK
    # ---------------------------------------------------------

    @classmethod
    def _live_check(cls) -> dict:
        """Minimal fallback health check."""
        import django.db

        db_ok = True
        try:
            django.db.connection.ensure_connection()
        except Exception:
            db_ok = False

        try:
            from django.core.cache import cache

            cache.set("health_probe", 1, 5)
            cache_ok = cache.get("health_probe") == 1
        except Exception:
            cache_ok = False

        return {
            "database_status": "healthy" if db_ok else "down",
            "cache_status": "healthy" if cache_ok else "down",
            "queue_status": "healthy",
            "storage_status": "healthy",
            "ai_service_status": "healthy",
            "overall_status": "healthy" if (db_ok and cache_ok) else "degraded",
            "active_connections": 0,
            "queue_depth": 0,
            "cache_hit_rate": 0,
            "db_query_avg_ms": 0,
            "api_response_avg_ms": 0,
            "error_rate_pct": 0,
            "uptime_hours": 0,
        }

    # ---------------------------------------------------------
    # HELPERS
    # ---------------------------------------------------------

    @classmethod
    def _calculate_overall_status(cls, health: dict) -> str:
        """Determine overall platform health."""

        if health["database_status"] == "down":
            return "down"

        degraded = any(
            health[k] in ("degraded", "down")
            for k in [
                "cache_status",
                "queue_status",
                "storage_status",
                "ai_service_status",
            ]
        )

        return "degraded" if degraded else "healthy"

    @classmethod
    def _get_db_connections(cls) -> int:
        """Return number of active PostgreSQL connections."""
        from django.db import connection

        try:
            with connection.cursor() as cur:
                cur.execute(
                    """
                    SELECT count(*)
                    FROM pg_stat_activity
                    WHERE state = 'active'
                    AND datname = current_database()
                    """
                )
                return cur.fetchone()[0]

        except Exception:
            return 0

    # ---------------------------------------------------------
    # SNAPSHOT CREATION
    # ---------------------------------------------------------

    @classmethod
    def write_snapshot(cls):
        """Persist health snapshot (Celery beat)."""
        from apps.analytics.models import SystemHealthSnapshot

        data = cls._probe_services()

        snapshot_fields = [
            f.name for f in SystemHealthSnapshot._meta.get_fields()
        ]

        filtered = {k: v for k, v in data.items() if k in snapshot_fields}

        return SystemHealthSnapshot.objects.create(**filtered)
    

class FunnelService:
    """Recruitment pipeline funnel metrics."""

    @classmethod
    def get_funnel(cls, job_id=None) -> dict:
        from apps.applications.models import Application

        qs = Application.objects.all()

        if job_id:
            qs = qs.filter(job_id=job_id)

        total = qs.count()

        funnel = {}
        for stage, _ in Application.Stage.choices:
            funnel[stage] = qs.filter(stage=stage).count()

        return {
            "total": total,
            "by_stage": funnel,
        }
    
class HiringMetricsService:
    """Board-level hiring performance metrics and analytics."""

    # ---------------------------------------------------------
    # MAIN DASHBOARD METRICS
    # ---------------------------------------------------------

    @classmethod
    def get_metrics(cls, months: int = 6) -> dict:
        """
        Return hiring analytics using snapshots where available.
        Falls back to live computation if snapshot missing.
        """
        from apps.analytics.models import HiringMetricsSnapshot
        from apps.analytics.serializers import HiringMetricsSnapshotSerializer
        from django.utils import timezone
        from datetime import timedelta

        now = timezone.now()

        data = []

        for i in range(months - 1, -1, -1):
            d = (now - timedelta(days=30 * i)).replace(day=1)
            year, month = d.year, d.month

            snap = HiringMetricsSnapshot.objects.filter(
                period_year=year,
                period_month=month
            ).first()

            if snap:
                data.append({
                    "year": year,
                    "month": month,
                    "hired": snap.total_hired,
                    "target": snap.hiring_target,
                    "avg_time_to_hire": snap.avg_time_to_hire_days,
                    "offer_acceptance_rate": snap.offer_acceptance_rate,
                    "interview_to_offer_rate": getattr(
                        snap, "interview_to_offer_rate", 0
                    ),
                    "stage_counts": snap.stage_counts,
                })
            else:
                data.append(cls._compute_live(year, month))

        month_names = [
            "Jan","Feb","Mar","Apr","May","Jun",
            "Jul","Aug","Sep","Oct","Nov","Dec"
        ]

        monthly_hires = [
            {
                "month": month_names[d["month"] - 1],
                "hired": d["hired"],
                "target": d["target"],
            }
            for d in data
        ]

        tth_trend = [
            {
                "month": month_names[d["month"] - 1],
                "days": round(d["avg_time_to_hire"], 1),
            }
            for d in data
        ]

        latest = data[-1] if data else {}

        pipeline = cls._pipeline_conversion()

        snaps = HiringMetricsSnapshot.objects.order_by(
            "-period_year", "-period_month"
        )[:months]

        snap_data = HiringMetricsSnapshotSerializer(snaps, many=True).data

        return {
            "avg_time_to_hire": round(latest.get("avg_time_to_hire", 0), 1),
            "time_to_hire_trend": tth_trend,
            "offer_acceptance_rate": round(
                latest.get("offer_acceptance_rate", 0), 1
            ),
            "interview_to_offer_rate": round(
                latest.get("interview_to_offer_rate", 0), 1
            ),
            "pipeline_conversion": pipeline,
            "monthly_hires": monthly_hires,
            "snapshots": snap_data,
        }

    # ---------------------------------------------------------
    # LIVE COMPUTATION
    # ---------------------------------------------------------

    @classmethod
    def _compute_live(cls, year: int, month: int) -> dict:
        from apps.applications.models import Application
        from apps.interviews.models import LiveInterview
        from django.utils import timezone

        month_start = timezone.datetime(year, month, 1, tzinfo=timezone.utc)

        if month == 12:
            month_end = timezone.datetime(year + 1, 1, 1, tzinfo=timezone.utc)
        else:
            month_end = timezone.datetime(year, month + 1, 1, tzinfo=timezone.utc)

        qs = Application.objects.filter(
            updated_at__gte=month_start,
            updated_at__lt=month_end
        )

        hired = qs.filter(stage="hired").count()

        hired_apps = qs.filter(stage="hired")

        avg_tth = 0
        if hired_apps.exists():
            deltas = [(a.updated_at - a.created_at).days for a in hired_apps]
            avg_tth = sum(deltas) / len(deltas)

        offers = qs.filter(stage="offer").count() + hired

        interviews = LiveInterview.objects.filter(
            scheduled_at__gte=month_start,
            scheduled_at__lt=month_end,
            status="completed",
        ).count()

        oar = round(hired / max(offers, 1) * 100, 1)
        itor = round(offers / max(interviews, 1) * 100, 1)

        return {
            "year": year,
            "month": month,
            "hired": hired,
            "target": max(hired, 10),
            "avg_time_to_hire": avg_tth,
            "offer_acceptance_rate": oar,
            "interview_to_offer_rate": itor,
            "stage_counts": {},
        }

    # ---------------------------------------------------------
    # PIPELINE CONVERSION
    # ---------------------------------------------------------

    @classmethod
    def _pipeline_conversion(cls):
        from apps.applications.models import Application

        total = Application.objects.count() or 1

        stages = [
            ("applied", "Applied"),
            ("screening", "Screening"),
            ("background", "Background"),
            ("assessment", "Assessment"),
            ("video_intro", "Video Intro"),
            ("interview", "Interview"),
            ("offer", "Offer"),
            ("hired", "Hired"),
        ]

        result = []

        for key, label in stages:
            count = Application.objects.filter(
                stage__in=[s for s, _ in stages[stages.index((key, label)):]]
            ).count()

            result.append({
                "stage": label,
                "count": count,
                "rate": round(count / total * 100, 1),
            })

        return result

    # ---------------------------------------------------------
    # SNAPSHOT GENERATION (CELERY)
    # ---------------------------------------------------------

    @classmethod
    def compute_monthly(cls, year: int, month: int):
        """Persist hiring metrics snapshot."""
        from apps.analytics.models import HiringMetricsSnapshot
        from apps.applications.models import Application
        from django.utils import timezone as tz

        start = tz.datetime(year, month, 1, tzinfo=tz.utc)

        if month == 12:
            end = tz.datetime(year + 1, 1, 1, tzinfo=tz.utc)
        else:
            end = tz.datetime(year, month + 1, 1, tzinfo=tz.utc)

        apps = Application.objects.filter(
            created_at__gte=start,
            created_at__lt=end
        )

        hired = apps.filter(stage="hired")

        tth_list = []

        for a in hired:
            logs = a.stage_logs.filter(to_stage="hired").first()
            if logs:
                delta = (logs.changed_at - a.created_at).days
                tth_list.append(delta)

        avg_tth = sum(tth_list) / len(tth_list) if tth_list else 0

        offers = apps.filter(stage__in=["offer", "hired"]).count()

        snap, _ = HiringMetricsSnapshot.objects.update_or_create(
            period_year=year,
            period_month=month,
            defaults={
                "total_applications": apps.count(),
                "total_hired": hired.count(),
                "avg_time_to_hire_days": avg_tth,
                "offer_acceptance_rate": round(
                    hired.count() / offers * 100, 1
                ) if offers else 0,
                "pipeline_conversion_pct": round(
                    hired.count() / apps.count() * 100, 1
                ) if apps.count() else 0,
                "stage_counts": {
                    stage: apps.filter(stage=stage).count()
                    for stage, _ in Application.Stage.choices
                },
            },
        )

        return snap


class MatchingAnalyticsService:
    """AI matching quality statistics."""

    @classmethod
    def get_stats(cls) -> dict:
        from apps.matching.models import JobMatchScore
        from django.db.models import Avg

        qs = JobMatchScore.objects.all()

        agg = qs.aggregate(
            avg_similarity=Avg("similarity_score"),
            avg_ranking=Avg("ranking_score"),
        )

        return {
            "total_matches": qs.count(),
            "computed": qs.filter(computed=True).count(),
            "llm_reviewed": qs.filter(llm_reviewed=True).count(),
            "avg_similarity": round(agg["avg_similarity"] or 0, 4),
            "avg_ranking": round(agg["avg_ranking"] or 0, 4),
            "by_recommendation": {
                rec: qs.filter(recommendation=rec).count()
                for rec in (
                    "strong_match",
                    "match",
                    "weak_match",
                    "no_match",
                )
            },
        }


class WorkforceService:
    """Compute workforce composition insights."""

    # ---------------------------------------------------------
    # MAIN ENTRYPOINT
    # ---------------------------------------------------------

    @classmethod
    def get_insights(cls) -> dict:
        from apps.analytics.models import WorkforceSnapshot
        from apps.analytics.serializers import WorkforceSnapshotSerializer

        try:
            latest = WorkforceSnapshot.objects.latest("snapshot_date")
            trend  = WorkforceSnapshot.objects.order_by("-snapshot_date")[:6]

            growth = cls._headcount_growth(latest)

            return {
                "latest_snapshot": WorkforceSnapshotSerializer(latest).data,
                "trend": WorkforceSnapshotSerializer(trend, many=True).data,

                # Dashboard convenience fields
                "total_headcount": latest.total_headcount,
                "headcount_growth_pct": growth,
                "by_department": latest.by_department,
                "by_location": latest.by_location,
                "by_level": latest.by_level,
                "hiring_by_month": cls._hiring_by_month(),
            }

        except WorkforceSnapshot.DoesNotExist:
            return cls._compute_live()

    # ---------------------------------------------------------
    # HEADCOUNT GROWTH
    # ---------------------------------------------------------

    @classmethod
    def _headcount_growth(cls, snap) -> float:
        from apps.analytics.models import WorkforceSnapshot

        try:
            prev = (
                WorkforceSnapshot.objects
                .filter(snapshot_date__lt=snap.snapshot_date)
                .order_by("-snapshot_date")
                .first()
            )

            if prev and prev.total_headcount:
                return round(
                    (snap.total_headcount - prev.total_headcount)
                    / prev.total_headcount * 100,
                    1,
                )

        except Exception:
            pass

        return 0.0

    # ---------------------------------------------------------
    # HIRING TREND
    # ---------------------------------------------------------

    @classmethod
    def _hiring_by_month(cls, months: int = 6) -> list:
        from apps.applications.models import Application
        from django.utils import timezone
        from datetime import timedelta

        now = timezone.now()

        month_names = [
            "Jan","Feb","Mar","Apr","May","Jun",
            "Jul","Aug","Sep","Oct","Nov","Dec"
        ]

        result = []

        for i in range(months - 1, -1, -1):
            d = (now - timedelta(days=30 * i)).replace(day=1)
            y, m = d.year, d.month

            count = Application.objects.filter(
                stage="hired",
                updated_at__year=y,
                updated_at__month=m,
            ).count()

            result.append({
                "month": month_names[m - 1],
                "hired": count
            })

        return result

    # ---------------------------------------------------------
    # LIVE FALLBACK
    # ---------------------------------------------------------

    @classmethod
    def _compute_live(cls) -> dict:
        """Derive workforce metrics from hired applications."""
        from apps.applications.models import Application

        hired_apps = (
            Application.objects
            .filter(stage="hired")
            .select_related("job", "candidate")
        )

        total = hired_apps.count()

        by_dept = {}

        for app in hired_apps:
            dept = getattr(app.job, "department", None) or "Other"
            by_dept[dept] = by_dept.get(dept, 0) + 1

        by_dept_list = [
            {
                "department": k,
                "count": v,
                "growth_pct": 0.0
            }
            for k, v in sorted(by_dept.items(), key=lambda x: -x[1])
        ]

        return {
            "latest_snapshot": None,
            "trend": [],
            "total_headcount": total,
            "headcount_growth_pct": 0.0,
            "by_department": by_dept_list,
            "by_location": [],
            "by_level": [],
            "hiring_by_month": cls._hiring_by_month(),
        }

    # ---------------------------------------------------------
    # SNAPSHOT CREATION (CELERY)
    # ---------------------------------------------------------

    @classmethod
    def take_snapshot(cls):
        """Build workforce snapshot from current platform data."""
        from django.utils import timezone as tz
        from django.db.models import Count
        from apps.analytics.models import WorkforceSnapshot
        from apps.users.models import User
        from apps.recruiters.models import RecruiterProfile

        today = tz.now().date()

        hired_users = User.objects.filter(
            role="candidate",
            is_active=True,
        )

        dept_qs = (
            RecruiterProfile.objects
            .values("company__name")
            .annotate(count=Count("id"))
            .order_by("-count")
        )

        return WorkforceSnapshot.objects.update_or_create(
            snapshot_date=today,
            defaults={
                "total_headcount": hired_users.count(),
                "new_hires_this_month": hired_users.filter(
                    created_at__month=today.month,
                    created_at__year=today.year,
                ).count(),
                "attrition_this_month": 0,
                "by_department": [
                    {
                        "department": d["company__name"],
                        "count": d["count"],
                    }
                    for d in dept_qs
                ],
            },
        )

class DiversityService:
    """Anonymised Diversity & Inclusion analytics (no PII stored)."""

    @classmethod
    def get_metrics(cls) -> dict:
        from apps.analytics.models import DiversitySnapshot
        from apps.analytics.serializers import DiversitySnapshotSerializer

        try:
            latest = DiversitySnapshot.objects.latest("snapshot_date")
            trend = DiversitySnapshot.objects.order_by("-snapshot_date")[:6]

            latest_data = DiversitySnapshotSerializer(latest).data
            trend_data  = DiversitySnapshotSerializer(trend, many=True).data

            return {
                "latest_snapshot": latest_data,
                "trend": trend_data,

                # Dashboard helpers
                "pipeline_by_stage": latest.pipeline_by_stage,
                "sourcing_channels": latest.sourcing_channels,
                "application_trends": latest.application_trends,
            }

        except DiversitySnapshot.DoesNotExist:
            return {
                "latest_snapshot": None,
                "trend": [],
                "pipeline_by_stage": [],
                "sourcing_channels": [],
                "application_trends": [],
            }


class FinancialService:
    """Recruitment financial analytics and ROI metrics."""

    @classmethod
    def get_impact(cls, months: int = 6) -> dict:
        from apps.analytics.models import FinancialPeriod
        from apps.analytics.serializers import FinancialPeriodSerializer
        from django.db.models import Sum, Avg
        from django.utils import timezone
        from datetime import timedelta
        from decimal import Decimal

        now = timezone.now()

        periods = (
            FinancialPeriod.objects
            .order_by("-period_year", "-period_month")[:months]
        )

        serialized = FinancialPeriodSerializer(periods, many=True).data

        agg = periods.aggregate(
            total_spend=Sum("actual_spend"),
            avg_cph=Avg("cost_per_hire"),
            avg_roi=Avg("roi_percent"),
        )

        total_budget = sum((p.approved_budget or Decimal("0")) for p in periods)
        total_spend = agg["total_spend"] or Decimal("0")

        budget_utilization = (
            round(float(total_spend) / float(total_budget) * 100, 1)
            if total_budget else 0
        )

        # ---------------- Monthly spend ----------------

        month_names = [
            "Jan","Feb","Mar","Apr","May","Jun",
            "Jul","Aug","Sep","Oct","Nov","Dec"
        ]

        monthly_spend = []

        for p in periods:
            monthly_spend.append({
                "month": month_names[p.period_month - 1],
                "spend": float(p.actual_spend or 0),
                "budget": float(p.approved_budget or 0),
            })

        # ---------------- Cost by channel ----------------

        channel_map = {}

        for fp in periods:
            for ch in fp.cost_by_channel or []:
                name = ch.get("channel", "Unknown")

                if name not in channel_map:
                    channel_map[name] = {
                        "channel": name,
                        "cost": 0,
                        "hires": 0,
                    }

                channel_map[name]["cost"] += ch.get("cost", 0)
                channel_map[name]["hires"] += ch.get("hires", 0)

        return {
            "periods": serialized,
            "total_recruitment_cost": total_spend,
            "avg_cost_per_hire": agg["avg_cph"] or Decimal("0"),
            "avg_roi_percent": round(agg["avg_roi"] or 0, 1),
            "budget_utilization": budget_utilization,
            "cost_by_channel": list(channel_map.values()),
            "monthly_spend": monthly_spend,
        }
    
class RecruiterPerformanceService:
    """Recruiter hiring performance leaderboard."""

    # ---------------------------------------------------------
    # LEADERBOARD
    # ---------------------------------------------------------

    @classmethod
    def get_leaderboard(cls, year: int = None, month: int = None) -> list:
        from apps.analytics.models import RecruiterPerformanceSnapshot
        from apps.analytics.serializers import RecruiterPerformanceSerializer
        from django.utils import timezone

        now = timezone.now()
        year = year or now.year
        month = month or now.month

        snaps = (
            RecruiterPerformanceSnapshot.objects
            .filter(period_year=year, period_month=month)
            .select_related("recruiter")
            .order_by("-performance_score")
        )

        if snaps.exists():
            return RecruiterPerformanceSerializer(snaps, many=True).data

        return cls._compute_live(year, month)

    # ---------------------------------------------------------
    # LIVE FALLBACK
    # ---------------------------------------------------------

    @classmethod
    def _compute_live(cls, year: int, month: int) -> list:
        from apps.applications.models import Application
        from django.db.models import Avg
        from django.utils import timezone

        recruiters = User.objects.filter(
            role__in=["recruiter", "admin", "super_admin"]
        )

        result = []

        for rec in recruiters:

            hired = Application.objects.filter(
                job__recruiter=rec,
                stage="hired",
                updated_at__year=year,
                updated_at__month=month,
            )

            count = hired.count()

            if count == 0:
                continue

            avg_score = hired.aggregate(a=Avg("match_score"))["a"] or 0

            result.append({
                "recruiter": {
                    "id": str(rec.id),
                    "email": rec.email,
                    "first_name": rec.first_name,
                    "last_name": rec.last_name,
                    "full_name": rec.get_full_name(),
                    "role": rec.role,
                    "avatar_url": rec.avatar_url,
                },
                "period_year": year,
                "period_month": month,
                "total_hires": count,
                "hiring_target": max(count, 10),
                "attainment_pct": 100.0,
                "offer_acceptance_rate": 0.0,
                "avg_time_to_hire": 0.0,
                "avg_match_score": round(avg_score, 2),
                "performance_score": round(min(count * 3.5, 100), 1),
                "created_at": timezone.now().isoformat(),
            })

        return sorted(result, key=lambda x: -x["performance_score"])

    # ---------------------------------------------------------
    # SNAPSHOT GENERATION
    # ---------------------------------------------------------

    @classmethod
    def compute_monthly(cls, year: int, month: int):
        """Compute recruiter metrics snapshot (Celery)."""
        from apps.analytics.models import RecruiterPerformanceSnapshot
        from apps.applications.models import Application
        from django.utils import timezone as tz
        from django.db.models import Avg

        start = tz.datetime(year, month, 1, tzinfo=tz.utc)

        if month == 12:
            end = tz.datetime(year + 1, 1, 1, tzinfo=tz.utc)
        else:
            end = tz.datetime(year, month + 1, 1, tzinfo=tz.utc)

        recruiters = User.objects.filter(
            role__in=["recruiter", "admin", "super_admin"]
        )

        for rec in recruiters:

            apps = Application.objects.filter(
                job__recruiter=rec,
                created_at__gte=start,
                created_at__lt=end,
            )

            hired = apps.filter(stage="hired").count()
            offers = apps.filter(stage__in=["offer", "hired"]).count()

            avg_ms = apps.aggregate(avg=Avg("match_score"))["avg"] or 0

            oar = round(hired / offers * 100, 1) if offers else 0

            perf_score = round(
                (hired * 0.5) +
                (oar * 0.3) +
                (avg_ms * 0.2),
                2
            )

            RecruiterPerformanceSnapshot.objects.update_or_create(
                recruiter=rec,
                period_year=year,
                period_month=month,
                defaults={
                    "total_hires": hired,
                    "offer_acceptance_rate": oar,
                    "avg_match_score": avg_ms,
                    "performance_score": perf_score,
                },
            )


import logging
from datetime import date

from django.utils import timezone as tz

logger = logging.getLogger(__name__)


class BoardReportService:
    """Board report generation orchestration."""

    @classmethod
    def request_report(cls, title: str, period: str, report_type: str, user):
        """
        Create a board report request and queue async generation.
        """
        from apps.analytics.models import BoardReport
        from apps.analytics.tasks import generate_board_report

        report = BoardReport.objects.create(
            title=title,
            period=period,
            report_type=report_type,
            status=BoardReport.Status.PENDING,
            requested_by=user,
        )

        generate_board_report.delay(str(report.id))
        logger.info("Board report %s queued by %s", report.id, user)

        return report

    @classmethod
    def build_report_data(cls, report) -> dict:
        """
        Aggregate all relevant metrics into the board report payload.
        """
        data = {}

        try:

            data = {
                "system_stats": SystemStatsService.get_stats(),
                "funnel": FunnelService.get_funnel(),
                "hiring_metrics": HiringMetricsService.get_metrics(months=3),
                "matching": MatchingAnalyticsService.get_stats(),
                "workforce": WorkforceService.get_insights(),
                "diversity": DiversityService.get_metrics(),
                "financial": FinancialService.get_impact(months=3),
                "recruiter_perf": RecruiterPerformanceService.get_leaderboard(),
            }

        except Exception as exc:
            logger.error("BoardReport data build error: %s", exc, exc_info=True)

        return data


class SnapshotService:
    """
    Snapshot orchestration service for periodic analytics snapshots.
    Called by Celery beat.
    """

    @classmethod
    def write_platform_stats(cls):
        """
        Write daily platform statistics snapshot.
        """
        from apps.analytics.models import PlatformStatsSnapshot

        today = tz.now().date()
        stats = SystemStatsService.get_stats()

        PlatformStatsSnapshot.objects.update_or_create(
            snapshot_date=today,
            defaults={
                "total_users": stats["total_users"],
                "total_candidates": stats["total_candidates"],
                "total_recruiters": stats["total_recruiters"],
                "total_interviewers": stats["total_interviewers"],
                "new_users_today": stats.get("new_users_today", 0),
                "total_jobs": stats["total_jobs"],
                "active_jobs": stats["active_jobs"],
                "total_applications": stats["total_applications"],
                "new_applications_today": stats.get("new_applications_today", 0),
                "total_matches": stats.get("total_matches", 0),
                "interviews_scheduled": stats.get("interviews_scheduled", 0),
                "hired_this_month": stats.get("hired_this_month", 0),
            },
        )

        logger.info("PlatformStatsSnapshot written for %s", today)

    @classmethod
    def write_hiring_metrics(cls, year: int, month: int):
        """
        Write monthly hiring metrics snapshot.
        """
        from apps.analytics.models import HiringMetricsSnapshot
        from apps.analytics.services import HiringMetricsService

        live = HiringMetricsService._compute_live(year, month)

        HiringMetricsSnapshot.objects.update_or_create(
            period_year=year,
            period_month=month,
            defaults={
                "total_hired": live["hired"],
                "hiring_target": live["target"],
                "avg_time_to_hire_days": live["avg_time_to_hire"],
                "offer_acceptance_rate": live["offer_acceptance_rate"],
                "interview_to_offer_rate": live["interview_to_offer_rate"],
            },
        )

        logger.info("HiringMetricsSnapshot written for %s-%02d", year, month)


