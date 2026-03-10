"""
apps/onboarding/tasks.py
"""
import logging
from celery import shared_task

logger = logging.getLogger('apps.onboarding')

DEFAULT_TASKS = [
    {'title': 'Complete personal details form',         'category': 'documentation', 'priority': 1},
    {'title': 'Upload identity document and passport',  'category': 'documentation', 'priority': 2},
    {'title': 'Passport and ID documents collection',   'category': 'documentation', 'priority': 3},
    {'title': 'Visa & immigration consultation',        'category': 'visa',          'priority': 4},
    {'title': 'Initiate visa application',              'category': 'visa',          'priority': 5},
    {'title': 'Book flight tickets',                    'category': 'travel',        'priority': 6},
    {'title': 'Book accommodation',                     'category': 'travel',        'priority': 7},
    {'title': 'IT equipment setup',                     'category': 'it_setup',      'priority': 8},
    {'title': 'Attend company orientation session',     'category': 'orientation',   'priority': 9},
    {'title': 'Sign employment contract',               'category': 'documentation', 'priority': 10},
]


@shared_task(bind=True, max_retries=3)
def initiate_onboarding(self, application_id: str):
    """Create an onboarding process with default tasks for a hired candidate."""
    try:
        from apps.applications.models import Application
        from .models import OnboardingProcess, OnboardingTask

        application = Application.objects.select_related('candidate', 'job__recruiter').get(id=application_id)
        process, created = OnboardingProcess.objects.get_or_create(
            application=application,
            defaults={'status': 'in_progress'},
        )

        if not created:
            return # Already initiated
             
        OnboardingTask.objects.bulk_create([
            OnboardingTask(
                process=process,
                title=t['title'],
                category=t['category'],
                priority=t['priority'],
            )
            for t in DEFAULT_TASKS
        ])
        logger.info(f"Onboarding process {process.id} created for application {application_id}")

        notify_onboarding(process)
    except Exception as exc:
        logger.error(f"initiate_onboarding failed for {application_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)
    

def notify_onboarding(process):
    # Notify candidate and recruiter
    try:
        from apps.notifications.tasks import notify_onboarding_started
        notify_onboarding_started.delay(str(process.id))
    except Exception as exc:
        logger.warning(f"Onboarding notification failed: {exc}")
