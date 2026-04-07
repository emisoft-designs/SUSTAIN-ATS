"""
apps/users/signals.py

Responsibilities
────────────────
1. Supabase Auth provisioning  [ADDED]
   Whenever a Django Account is saved with created=True AND no supabase_uid,
   create the matching Supabase Auth user so every Django account always has
   a corresponding Supabase identity — regardless of which code path created it.

   Creation paths covered:
     • Django admin "Add user" form
     • Management commands / fixtures / direct ORM calls
     • Any User.objects.create_user() call without a supabase_uid

   Paths that are intentionally skipped (supabase_uid already present):
     • AuthService.register()   — Supabase is called first, uid passed in
     • AuthService.login()      — uid comes from the JWT on first login

2. Role-profile creation  [UNCHANGED]
   On creation OR role change, ensure a role-appropriate profile record exists.

Signal ordering
───────────────
Both responsibilities live in the same post_save handler.
Supabase provisioning runs first, then role-profile creation.
dispatch_uid prevents accidental double-registration.

Error philosophy
────────────────
Both sections catch all exceptions and log — they never block user creation.
A missing Supabase record or a missing profile is recoverable;
a failed registration is not.
"""
import logging
import secrets
import string

from django.db.models.signals import post_save   # pre_save is used by the analytics app, not here
from django.dispatch import receiver
from django.contrib.auth import get_user_model

logger = logging.getLogger('apps.users')
User = get_user_model()


# =============================================================================
# 1.  Supabase Auth provisioning  [ADDED]
# =============================================================================

def _create_supabase_auth(user) -> None:
    """
    Provision a Supabase Auth user for a Django Account that was created
    without going through AuthService.register().

    Two paths depending on user.is_verified
    ────────────────────────────────────────
    is_verified=True  (admin / internal accounts)
      → admin_client.auth.admin.create_user  with email_confirm=True
        No verification email is sent; account is immediately sign-in-able.

    is_verified=False  (self-registered / unconfirmed accounts)
      → supabase.auth.sign_up
        Supabase sends a confirmation email if that setting is enabled
        in the project dashboard.

    Password handling
    ─────────────────
    Callers that want a specific password forwarded to Supabase should attach
    it as a transient attribute BEFORE saving:

        user._pending_plain_password = "plaintext"
        user.save()

    The Django admin form (admin.py → save_model) does this automatically.
    If the attribute is absent or empty, a cryptographically strong random
    password is generated so the Supabase account still exists and can be
    unlocked via the password-reset email flow.

    IMPORTANT: user.password at this point is Django's hashed value
    (e.g. pbkdf2_sha256$...) and must NEVER be forwarded to Supabase.

    On success  → supabase_uid written back via update_fields (no signal loop).
    On failure  → logged; Django record stays intact without a uid.
                  The admin can inspect via the admin panel and retry.
    """
    # ── Resolve password to forward ──────────────────────────────────────────
    # _pending_plain_password is an ephemeral attribute set by callers
    # (e.g. admin.py save_model) that want the same credentials in Supabase.
    # It is NEVER persisted — it lives only for the duration of this signal.
    #
    # NEVER forward user.password — it is Django's hashed value, not plaintext.
    if getattr(user, '_pending_plain_password', None):
        password = user._pending_plain_password
        del user._pending_plain_password
    else:
        # No plaintext available — generate a strong random password.
        # The account can still be accessed via the password-reset email flow.
        alphabet = string.ascii_letters + string.digits + string.punctuation
        password = ''.join(secrets.choice(alphabet) for _ in range(24))

    try:
        from .supabase_client import get_supabase_client, get_supabase_admin_client

        if user.is_verified:
            # ── Admin / pre-confirmed path ────────────────────────────────
            # Use the service_role key so email confirmation is bypassed.
            # No verification email is sent — account is immediately active.
            admin_client = get_supabase_admin_client()
            response = admin_client.auth.admin.create_user({
                "email":         user.email,
                "password":      password,
                "email_confirm": True,
                "user_metadata": {
                    "first_name": user.first_name,
                    "last_name":  user.last_name,
                    "role":       user.role,
                },
            })
        else:
            # ── Public / unconfirmed path ─────────────────────────────────
            # Use the anon key (sign_up).  Supabase will send a confirmation
            # email if that option is enabled in the project dashboard.
            supabase = get_supabase_client()
            response = supabase.auth.sign_up({
                "email":    user.email,
                "password": password,
                "options": {
                    "data": {
                        "first_name": user.first_name,
                        "last_name":  user.last_name,
                        "role":       user.role,
                    }
                },
            })

        if not response.user:
            raise ValueError("Supabase returned no user object.")

        supabase_uid = str(response.user.id)

        # Write back — use update_fields to avoid re-triggering the full signal
        User.objects.filter(pk=user.pk).update(supabase_uid=supabase_uid)
        user.supabase_uid = supabase_uid   # keep in-memory instance in sync

        logger.info("supabase_user_provisioned", extra={
            "user_id":     str(user.id),
            "email":       user.email,
            "is_verified": user.is_verified,
            "supabase_uid": supabase_uid,
        })

    except Exception as exc:
        # Non-fatal — log and continue.  A missing Supabase record is
        # recoverable; blocking the Django save is not acceptable.
        logger.error("supabase_provisioning_failed", extra={
            "user_id": str(user.id),
            "email":   user.email,
            "error":   str(exc),
        }, exc_info=True)


# =============================================================================
# 2.  Role-profile creation  [UNCHANGED]
# =============================================================================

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
                logger.info("candidate_profile_created", extra={"user_id": str(user.id)})

        elif role == 'recruiter':
            from apps.recruiters.models import RecruiterProfile
            _, created = RecruiterProfile.objects.get_or_create(user=user)
            if created:
                logger.info("recruiter_profile_created", extra={"user_id": str(user.id)})

        elif role == 'interviewer':
            from apps.interviews.models import InterviewerProfile
            _, created = InterviewerProfile.objects.get_or_create(user=user)
            if created:
                logger.info("interviewer_profile_created", extra={"user_id": str(user.id)})

        elif role == 'board':
            from apps.analytics.models import BoardMemberProfile
            _, created = BoardMemberProfile.objects.get_or_create(user=user)
            if created:
                logger.info("board_member_profile_created", extra={"user_id": str(user.id)})

        elif role in ('admin', 'super_admin'):
            from apps.admins.models import AdminProfile
            level = 'super' if role == 'super_admin' else 'manager'
            _, created = AdminProfile.objects.get_or_create(
                user=user,
                defaults={
                    'permission_level':  level,
                    'can_manage_system': role == 'super_admin',
                }
            )
            if created:
                logger.info("admin_profile_created", extra={"user_id": str(user.id), "level": level})

    except Exception as exc:
        # Never block user creation — a missing profile is recoverable,
        # a failed registration is not.
        logger.error("profile_creation_failed", extra={
            "user_id": str(user.id), "role": role, "error": str(exc),
        })


# =============================================================================
# 3.  Combined post_save handler
# =============================================================================

@receiver(post_save, sender=User, dispatch_uid='users.signals.on_user_saved')
def create_profile_on_user_save(sender, instance, created, **kwargs):
    """
    Fires after every Account save.

    On creation
    ───────────
    a) Supabase provisioning — only when supabase_uid is not yet set.
       Accounts created via AuthService.register() or AuthService.login()
       already carry a supabase_uid, so those are skipped automatically.
    b) Role-profile creation — always runs for new accounts.

    On update
    ─────────
    Role promotion/demotion — _old_role is stamped by the analytics pre_save
    signal.  We create a profile for the new role but intentionally keep the
    old one; removal requires an explicit admin action.
    """
    if created:
        # ── a) Supabase provisioning ───────────────────────────────────────
        # Guard: skip if supabase_uid is already set (register / login paths).
        # The provisioning call is dispatched as a Celery task to avoid
        # blocking the web request thread on a Supabase HTTP round-trip.
        if not instance.supabase_uid:
            try:
                from .tasks import provision_supabase_user
                provision_supabase_user.delay(
                    user_id    =str(instance.id),
                    password   =getattr(instance, '_pending_plain_password', None),
                    is_verified=instance.is_verified,
                )
                # Clear the transient password now that it has been handed off
                if hasattr(instance, '_pending_plain_password'):
                    del instance._pending_plain_password
            except Exception as exc:
                # Fallback: run synchronously if Celery is unavailable (e.g. tests)
                logger.warning("supabase_provision_task_dispatch_failed", extra={
                    "user_id": str(instance.id), "error": str(exc),
                })
                _create_supabase_auth(instance)

        # ── b) Role profile ────────────────────────────────────────────────
        _create_profile_for_role(instance, instance.role)

        # ── c) UserPreference — personalisation defaults ───────────────────
        try:
            from .models import UserPreference
            UserPreference.objects.get_or_create(
                user=instance,
                defaults=UserPreference.get_defaults(instance.role),
            )
        except Exception as exc:
            logger.error(
                f"[Signal] UserPreference creation failed for {instance.id}: {exc}"
            )

        # ── d) NotificationPreference — delivery channel defaults ──────────
        try:
            from apps.notifications.models import NotificationPreference
            NotificationPreference.objects.get_or_create(
                user=instance,
                defaults={
                    'email_enabled':  True,
                    'push_enabled':   False,
                    'in_app_enabled': True,
                },
            )
        except Exception as exc:
            logger.error(
                f"[Signal] NotificationPreference creation failed for {instance.id}: {exc}"
            )

        return

    # ── Role change on existing user ───────────────────────────────────────
    # _old_role is stamped by the analytics app's pre_save signal.
    if hasattr(instance, '_old_role') and instance._old_role != instance.role:
        logger.info("user_role_changed", extra={
            "user_id":  str(instance.id),
            "old_role": instance._old_role,
            "new_role": instance.role,
        })
        _create_profile_for_role(instance, instance.role)