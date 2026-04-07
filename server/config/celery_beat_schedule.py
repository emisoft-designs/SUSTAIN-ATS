"""
server/config/celery_beat_schedule.py

Add this dict to your settings.CELERY_BEAT_SCHEDULE.
All periodic tasks for the full platform.

Usage in settings.py:
    from config.celery_beat_schedule import BEAT_SCHEDULE
    CELERY_BEAT_SCHEDULE = BEAT_SCHEDULE
"""
from celery.schedules import crontab

BEAT_SCHEDULE = {
    # ── System Health (every 5 minutes) ───────────────────────────────────
    'analytics.take_system_health_snapshot': {
        'task':     'apps.analytics.tasks.take_system_health_snapshot',
        'schedule': crontab(minute='0'),
    },

    # ── Platform Stats (daily at midnight) ────────────────────────────────
    'analytics.take_platform_stats_snapshot': {
        'task':     'apps.analytics.tasks.take_platform_stats_snapshot',
        'schedule': crontab(hour=0, minute=0),
    },

    # ── Hiring Metrics (1st of each month) ────────────────────────────────
    'analytics.compute_monthly_hiring_metrics': {
        'task':     'apps.analytics.tasks.compute_monthly_hiring_metrics',
        'schedule': crontab(hour=2, minute=0, day_of_month=1),
    },

    # ── Recruiter Performance (1st of each month) ─────────────────────────
    'analytics.compute_monthly_recruiter_performance': {
        'task':     'apps.analytics.tasks.compute_monthly_recruiter_performance',
        'schedule': crontab(hour=3, minute=0, day_of_month=1),
    },

    # ── Workforce Snapshot (weekly on Monday) ─────────────────────────────
    'analytics.take_workforce_snapshot': {
        'task':     'apps.analytics.tasks.take_workforce_snapshot',
        'schedule': crontab(hour=4, minute=0, day_of_week=1),
    },

    # ── Interview Reminders (every 15 minutes) ────────────────────────────
    'notifications.schedule_upcoming_interview_reminders': {
        'task':     'apps.notifications.tasks.schedule_upcoming_interview_reminders',
        'schedule': crontab(minute='*/15'),
    },

    'recompute-stale-matches': {
        'task': 'apps.matching.tasks.recompute_stale_matches',
        'schedule': crontab(minute='*/60'),  # every hour
    },

    # ── Account deletion cleanup (daily at 3:30am) ────────────────────────────
    # Finds accounts whose 30-day grace period has elapsed and anonymises them.
    'users.cleanup_pending_deletions': {
        'task':     'apps.users.tasks.cleanup_pending_deletions',
        'schedule': crontab(hour=3, minute=30),
    },

    # NOTE: 'generate-analytics-snapshot' conflicts with 'analytics.take_platform_stats_snapshot'
    # (both scheduled at midnight). Either: 
    # a) Remove this entry if generate_daily_snapshot duplicates take_platform_stats_snapshot
    # b) Offset to hour=1 to avoid DB write contention at midnight\n    
    'generate-analytics-snapshot': {
        'task': 'apps.analytics.tasks.generate_daily_snapshot', 
        'schedule': crontab(hour=1, minute=0),  
        # offset from platform stats snapshot  
    },
}