"""
Celery Configuration — Enterprise ATS
"""
import os
from celery import Celery
from celery.signals import task_failure, task_success
import logging

logger = logging.getLogger('celery')

DJANGO_SETTINGS_MODULE = os.getenv('DJANGO_SETTINGS_MODULE', 'config.settings.development')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', DJANGO_SETTINGS_MODULE)

app = Celery('ats')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()


@task_failure.connect
def handle_task_failure(task_id, exception, einfo, sender, *args, **kwargs):
    """ einfo is Celery's ExceptionInfo object — use .tb for the raw traceback.
        Renaming from 'traceback' avoids shadowing the stdlib module.
    """
    logger.error(f"Task {sender.name}[{task_id}] failed: {exception}",
                 exc_info=(type(exception), exception, einfo.tb),
    )

@task_success.connect
def handle_task_success(sender, result, **kwargs):
    logger.debug(f"Task {sender.name} completed successfully.")


@app.task(bind=True, ignore_result=True)
def debug_task(self):
    print(f'Request: {self.request!r}')