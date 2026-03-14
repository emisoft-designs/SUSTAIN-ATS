"""
apps/users/signals.py

Responsible for ONE thing: ensuring every user always has
a role-appropriate profile record.

Fires on:
  - post_save (created=True)  → new user, create their profile
  - post_save (created=False) → role changed, create profile for new role
                                (e.g. candidate promoted to recruiter)

All profile creation is deferred via lazy imports to avoid
AppRegistryNotReady errors and circular imports at startup.
"""
import logging
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.contrib.auth import get_user_model

logger = logging.getLogger('apps.users')
User = get_user_model()


def _create_profile_for_role(user, role: str) -> None:
    """
    Create the profile record for the given role if one does not exist.
    Uses get_or_create so this is always safe to call multiple times.
    All imports are lazy to prevent circular dependency issues.
    """
    try:
        if role == 'candidate':
            from apps.candidates.models import CandidateProfile
            _, created = CandidateProfile.objects.get_or_create(user=user)
            if created:
                logger.info(f"[Signal] CandidateProfile created for user {user.id}")

        elif role == 'recruiter':
            from apps.recruiters.models import RecruiterProfile
            _, created = RecruiterProfile.objects.get_or_create(user=user)
            if created:
                logger.info(f"[Signal] RecruiterProfile created for user {user.id}")

        elif role == 'interviewer':
            from apps.interviews.models import InterviewerProfile
            _, created = InterviewerProfile.objects.get_or_create(user=user)
            if created:
                logger.info(f"[Signal] InterviewerProfile created for user {user.id}")

        elif role == 'board':
            from apps.analytics.models import BoardMemberProfile
            _, created = BoardMemberProfile.objects.get_or_create(user=user)
            if created:
                logger.info(f"[Signal] BoardMemberProfile created for user {user.id}")

        elif role in ('admin', 'super_admin'):
            from apps.admins.models import AdminProfile
            level = 'super' if role == 'super_admin' else 'manager'
            _, created = AdminProfile.objects.get_or_create(
                user=user,
                defaults={
                    'permission_level': level,
                    'can_manage_system': role == 'super_admin',
                }
            )
            if created:
                logger.info(f"[Signal] AdminProfile created for user {user.id} ({level})")

    except Exception as exc:
        # Never block user creation — a missing profile is recoverable,
        # a failed registration is not.
        logger.error(
            f"[Signal] Profile creation failed for user {user.id} "
            f"role={role}: {exc}"
        )


@receiver(post_save, sender=User)
def create_profile_on_user_save(sender, instance, created, **kwargs):
    """
    On creation: build the role profile immediately.
    On update:   if the role changed (_old_role set by analytics pre_save signal),
                 create a profile for the new role.
                 We do NOT delete the old profile — that requires an explicit
                 admin action to avoid accidental data loss.
    """
    if created:
        _create_profile_for_role(instance, instance.role)
        return

    # Role promotion/demotion — _old_role is stamped by analytics pre_save signal
    if hasattr(instance, '_old_role') and instance._old_role != instance.role:
        logger.info(
            f"[Signal] Role change detected for user {instance.id}: "
            f"{instance._old_role} → {instance.role} — ensuring profile exists."
        )
        _create_profile_for_role(instance, instance.role)