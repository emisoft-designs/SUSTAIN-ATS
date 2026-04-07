import logging

from django.apps import AppConfig

logger = logging.getLogger('apps.candidates')


class CandidatesConfig(AppConfig):
    name = 'apps.candidates'

    def ready(self):
        """Import signals when app is ready."""
        import apps.candidates.signals  # noqa — let errors surface; don't silently swallow