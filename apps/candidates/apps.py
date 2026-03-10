from django.apps import AppConfig


class CandidatesConfig(AppConfig):
    name = 'apps.candidates'

    def ready(self):
        """Import signals when app is ready."""
        try:
            import apps.candidates.signals  # noqa
        except ImportError:
            pass