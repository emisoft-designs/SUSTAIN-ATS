"""
server/apps/admin_app/signals.py
"""
import logging
from django.db.models.signals import post_save
from django.dispatch import receiver

logger = logging.getLogger('apps.admin_app')


# @receiver(post_save, sender='users.Account')
# def auto_create_admin_profile(sender, instance, created, **kwargs):
#     """Auto-create AdminProfile when a user is promoted to admin/super_admin."""
#     if not created:
#         return
#     if instance.role not in ('admin', 'super_admin'):
#         return
#     try:
#         from apps.admin_app.models import AdminProfile
#         if not hasattr(instance, 'admin_profile'):
#             level = 'super' if instance.role == 'super_admin' else 'manager'
#             AdminProfile.objects.get_or_create(
#                 user=instance,
#                 defaults={
#                     'permission_level': level,
#                     'can_manage_system': instance.role == 'super_admin',
#                 }
#             )
#     except Exception as exc:
#         logger.warning(f"AdminProfile auto-create failed for {instance.id}: {exc}")


# @receiver(post_save, sender='users.Account')
# def handle_role_promotion(sender, instance, created, **kwargs):
#     """When an existing user's role changes to admin/super_admin, create their profile."""
#     if created:
#         return
#     if instance.role not in ('admin', 'super_admin'):
#         return
#     try:
#         from apps.admin_app.models import AdminProfile
#         level = 'super' if instance.role == 'super_admin' else 'manager'
#         AdminProfile.objects.get_or_create(
#             user=instance,
#             defaults={
#                 'permission_level': level,
#                 'can_manage_system': instance.role == 'super_admin',
#             }
#         )
#     except Exception as exc:
#         logger.warning(f"AdminProfile role-promotion handler failed: {exc}")