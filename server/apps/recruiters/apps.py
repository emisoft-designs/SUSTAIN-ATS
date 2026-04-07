from django.apps import AppConfig


class RecruitersConfig(AppConfig):
    name = 'apps.recruiters'

    def ready(self):
        """Import signals when app is ready."""
        try:
            import apps.recruiters.signals  # noqa
        except ImportError:
            pass