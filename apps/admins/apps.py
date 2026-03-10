"""
server/apps/admin_app/apps.py
"""
from django.apps import AppConfig


class AdminAppConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name               = 'apps.admin_app'
    verbose_name       = 'Admin Panel'

    def ready(self):
        import apps.admins.signals  # noqa: F401