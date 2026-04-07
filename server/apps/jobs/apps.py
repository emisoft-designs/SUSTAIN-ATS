"""
Ai Interviews app configuration.
"""
from django.apps import AppConfig


class JobsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.jobs'
    verbose_name = 'jobs'
    
    def ready(self):
        """Import signals when app is ready."""
        try:
            import apps.jobs.signals  # noqa
        except ImportError:
            pass
