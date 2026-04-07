"""
Interviews app configuration.
"""
from django.apps import AppConfig


class InterviewsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name               = 'apps.interviews'
    verbose_name       = 'Interviews'

    def ready(self):
        """Import signals when app is ready."""  # [ADDED]
        try:
            import apps.interviews.signals  # noqa
        except ImportError:
            pass