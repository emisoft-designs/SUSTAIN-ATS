"""
server/apps/admin_app/apps.py
"""
from django.apps import AppConfig


class AdminsAppConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name               = 'apps.admins'
    verbose_name       = 'Admin Panel'

    def ready(self):
        try:
            import apps.admins.signals  # noqa: F401
        except ImportError:
            pass