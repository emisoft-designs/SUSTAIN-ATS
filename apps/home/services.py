"""
apps/home/services.py — Platform-wide statistics for the home/dashboard endpoint

HomeStatsService aggregates live counts and KPIs from across all apps.
Results are cached in Redis for 5 minutes to avoid hammering the DB on every page load.
"""
import logging
from django.core.cache import cache
from django.contrib.auth import get_user_model
from django.db.models import Avg, Count, Q

logger = logging.getLogger('apps.home')

User = get_user_model()
CACHE_TTL = 300  # 5 minutes


class HomeStatsService:

    CACHE_KEY = 'home:platform_stats'

    @classmethod
    def get_stats(cls, use_cache: bool = True) -> dict:
        """
        Return a snapshot of platform-wide statistics.
        Data is cached for CACHE_TTL seconds to reduce DB load.
        """
        if use_cache:
            cached = cache.get(cls.CACHE_KEY)
            if cached is not None:
                return cached

        stats = {
            'users':        cls._user_stats(),
            'jobs':         cls._job_stats(),
            'applications': cls._application_stats(),
            'interviews':   cls._interview_stats(),
            'matching':     cls._matching_stats(),
            'onboarding':   cls._onboarding_stats(),
        }

        if use_cache:
            cache.set(cls.CACHE_KEY, stats, CACHE_TTL)

        return stats

    # ── Section builders ──────────────────────────────────────────────────────

    @staticmethod
    def _user_stats() -> dict:
        try:
            qs = User.objects.filter(is_active=True)
            return {
                'total_registered':  qs.count(),
                'total_candidates':  qs.filter(role='candidate').count(),
                'total_recruiters':  qs.filter(role='recruiter').count(),
                'total_interviewers':qs.filter(role='interviewer').count(),
                'total_admins':      qs.filter(role__in=['admin', 'super_admin']).count(),
                'total_board':       qs.filter(role='board').count(),
            }
        except Exception as exc:
            logger.warning(f"_user_stats failed: {exc}")
            return {}

    @staticmethod
    def _job_stats() -> dict:
        try:
            from apps.jobs.models import JobPost
            qs = JobPost.objects.all()
            return {
                'total_jobs':          qs.count(),
                'open_opportunities':  qs.filter(is_active=True, is_published=True).count(),
                'total_published':     qs.filter(is_published=True).count(),
                'total_unpublished':   qs.filter(is_published=False).count(),
                'remote_jobs':         qs.filter(is_active=True, is_published=True, remote=True).count(),
                'by_type': {
                    jt: qs.filter(job_type=jt, is_active=True, is_published=True).count()
                    for jt, _ in JobPost.JobType.choices
                },
                'by_experience_level': {
                    lvl: qs.filter(experience_level=lvl, is_active=True, is_published=True).count()
                    for lvl, _ in JobPost.ExperienceLevel.choices
                },
            }
        except Exception as exc:
            logger.warning(f"_job_stats failed: {exc}")
            return {}

    @staticmethod
    def _application_stats() -> dict:
        try:
            from apps.applications.models import Application
            qs = Application.objects.all()
            total = qs.count()
            hired = qs.filter(stage=Application.Stage.HIRED).count()
            rejected = qs.filter(stage=Application.Stage.REJECTED).count()
            active   = qs.filter(
                status=Application.Status.ACTIVE
            ).exclude(
                stage__in=[Application.Stage.HIRED, Application.Stage.REJECTED]
            ).count()

            hire_ratio = round(hired / total * 100, 2) if total else 0
            rejection_rate = round(rejected / total * 100, 2) if total else 0

            return {
                'total_applications':      total,
                'total_hired':             hired,
                'total_rejected':          rejected,
                'total_active_in_pipeline':active,
                'application_to_hire_ratio_pct': hire_ratio,
                'rejection_rate_pct':      rejection_rate,
                'by_stage': {
                    stage: qs.filter(stage=stage).count()
                    for stage, _ in Application.Stage.choices
                },
            }
        except Exception as exc:
            logger.warning(f"_application_stats failed: {exc}")
            return {}

    @staticmethod
    def _interview_stats() -> dict:
        try:
            from apps.interviews.models import InterviewProcess, LiveInterview
            processes = InterviewProcess.objects.all()
            live      = LiveInterview.objects.all()
            return {
                'total_interview_processes': processes.count(),
                'completed_interviews':      processes.filter(status='completed').count(),
                'total_live_interviews':     live.count(),
                'scheduled_interviews':      live.filter(status='scheduled').count(),
                'avg_ai_score': round(
                    processes.aggregate(avg=Avg('ai_score'))['avg'] or 0, 2
                ),
                'avg_human_score': round(
                    processes.aggregate(avg=Avg('human_score'))['avg'] or 0, 2
                ),
            }
        except Exception as exc:
            logger.warning(f"_interview_stats failed: {exc}")
            return {}

    @staticmethod
    def _matching_stats() -> dict:
        try:
            from apps.matching.models import JobMatchScore
            qs = JobMatchScore.objects.all()
            computed = qs.filter(computed=True)
            return {
                'total_match_scores':   qs.count(),
                'computed_matches':     computed.count(),
                'avg_ranking_score':    round(
                    computed.aggregate(avg=Avg('ranking_score'))['avg'] or 0, 4
                ),
                'strong_matches':       computed.filter(recommendation='strong_match').count(),
                'matches':              computed.filter(recommendation='match').count(),
                'weak_matches':         computed.filter(recommendation='weak_match').count(),
            }
        except Exception as exc:
            logger.warning(f"_matching_stats failed: {exc}")
            return {}

    @staticmethod
    def _onboarding_stats() -> dict:
        try:
            from apps.onboarding.models import OnboardingProcess, OnboardingTask
            processes = OnboardingProcess.objects.all()
            tasks     = OnboardingTask.objects.all()
            return {
                'total_onboarding_processes': processes.count(),
                'completed_onboardings':      processes.filter(status='completed').count(),
                'in_progress_onboardings':    processes.filter(status='in_progress').count(),
                'total_tasks':                tasks.count(),
                'completed_tasks':            tasks.filter(status='completed').count(),
                'blocked_tasks':              tasks.filter(status='blocked').count(),
            }
        except Exception as exc:
            logger.warning(f"_onboarding_stats failed: {exc}")
            return {}
