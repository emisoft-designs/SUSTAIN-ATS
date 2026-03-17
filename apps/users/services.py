# =============================================================================
# server/apps/users/services.py
# Business logic for auth flows — delegates to Supabase, syncs to Django
# =============================================================================

import logging
from django.contrib.auth import get_user_model
from .supabase_client import get_supabase_client, get_supabase_admin_client

User = get_user_model()
logger = logging.getLogger(__name__)


class AuthService:
    """
    All authentication operations delegate to Supabase Auth.

    Registration flow
    ─────────────────
    Supabase Auth provisioning is handled by the users app post_save signal
    (signals.py → _create_supabase_auth).  register() creates the Django
    Account; the signal handles Supabase automatically for any account that
    lacks a supabase_uid at creation time.

    Org data flow  [UPDATED]
    ────────────────────────
    role='recruiter'
      org_name + org_location → _pending_org_data → recruiters app signal
      → Company + RecruiterProfile

    role='interviewer'  [ADDED]
      is_consulting_firm=True + org_name + org_location → _pending_org_data
      → interviews app signal → InterviewerCompany + InterviewerProfile.company

      is_consulting_firm=False → _pending_org_data not set → bare profile
      (individual/internal interviewer, no company affiliation)

    _pending_org_data now carries is_consulting_firm so the interviews signal
    can distinguish consulting firms from individuals without needing to
    re-inspect the user instance.

    _pending_org_data lifecycle (unchanged):
      • Born  — attached to the unsaved instance in register()
      • Read  — consumed by app-specific post_save signals
      • Dies  — garbage-collected with the instance after save() returns
      • Never persisted to the database
    """

    @staticmethod
    def register(email: str, password: str, first_name: str, last_name: str,
                 role: str = "candidate", email_confirm: bool = False,
                 org_name: str = '', org_location: str = '',
                 is_consulting_firm: bool = False) -> dict:
        """
        Register a new user.

        REVISED FLOW:
          1. Create the Django Account (supabase_uid left empty intentionally).
          2. The users app post_save signal fires → _create_supabase_auth().
          3. Role-specific signals fire:
               recruiter   → recruiters/signals.py → Company + RecruiterProfile
               interviewer → interviews/signals.py → InterviewerCompany (if firm)
                             + InterviewerProfile.company patch
          4. Return registration response — no tokens; caller redirects to sign-in.

        PREVIOUS FLOW (preserved for reference):
          Supabase sign_up / admin.create_user was called here directly,
          then the Django Account was created with the returned supabase_uid.

        is_consulting_firm  [ADDED]
          Only meaningful when role='interviewer'.  When True, _pending_org_data
          includes the flag so the interviews signal knows to create a company.
          Validated and enforced by RegisterSerializer before this is called.

        org_name / org_location
          Required for role='recruiter'.
          Required for role='interviewer' when is_consulting_firm=True.
          Always empty string for other roles (stripped by RegisterSerializer).

        email_confirm=False  → public self-registration  (signal uses sign_up)
        email_confirm=True   → admin-created users        (signal uses admin.create_user)
        """

        # ── PREVIOUS: Supabase was called here directly ────────────────────
        # supabase = get_supabase_client()
        # admin_client = get_supabase_admin_client()
        #
        # if email_confirm:
        #     response = admin_client.auth.admin.create_user({...})
        #     supabase_uid = str(response.user.id)
        #     session      = None
        # else:
        #     response = supabase.auth.sign_up({...})
        #     supabase_uid = str(response.user.id)
        #     session      = response.session
        # ──────────────────────────────────────────────────────────────────

        try:
            try:
                user = User.objects.get(email=email)
            except User.DoesNotExist:
                user = User(
                    email      =email,
                    first_name =first_name,
                    last_name  =last_name,
                    role       =role,
                    is_verified=email_confirm,
                )
                # ── Ephemeral attributes consumed by post_save signals ─────
                # _pending_plain_password → users signal → Supabase Auth
                user._pending_plain_password = password

                # _pending_org_data → role-specific signals → Company / Profile
                # recruiter: always set when org_name present
                # interviewer: only set when is_consulting_firm=True
                if role == User.Role.RECRUITER and org_name and org_location:
                    user._pending_org_data = {
                        'org_name':     org_name.strip(),
                        'org_location': org_location.strip(),
                    }
                elif (role == User.Role.INTERVIEWER
                      and is_consulting_firm
                      and org_name
                      and org_location):
                    user._pending_org_data = {
                        'org_name':          org_name.strip(),
                        'org_location':      org_location.strip(),
                        'is_consulting_firm': True,         # consumed by interviews signal
                    }
                # ─────────────────────────────────────────────────────────

                user.set_unusable_password()
                user.save()   # ← all signals fire here

            if user.first_name != first_name or user.last_name != last_name:
                user.first_name = first_name
                user.last_name  = last_name
                user.save(update_fields=["first_name", "last_name", "updated_at"])

            logger.info("user_registered", extra={
                "supabase_uid":      str(user.supabase_uid) if user.supabase_uid else None,
                "email":             email,
                "role":              role,
                "path":              "admin" if email_confirm else "public",
                "has_org_data":      bool(org_name),
                "is_consulting_firm": is_consulting_firm,
            })

            # ── PREVIOUS: tokens returned immediately on registration ──────
            # We no longer return tokens — users are redirected to sign-in.
            # result["access_token"]  = session.access_token
            # result["refresh_token"] = session.refresh_token
            # ──────────────────────────────────────────────────────────────

            result = {
                "user": {
                    "id":          str(user.id),
                    "email":       user.email,
                    "first_name":  user.first_name,
                    "last_name":   user.last_name,
                    "role":        user.role,
                    "is_verified": user.is_verified,
                },
                "message": (
                    "User created successfully."
                    if email_confirm
                    else "Registration successful. Please check your email to confirm your account."
                ),
            }
            return result

        except ValueError:
            raise

        # ── PREVIOUS: Supabase rollback was needed here ────────────────────
        # Because Supabase was called before Django, a failed Django write
        # left an orphaned Supabase account.  The signal approach eliminates
        # this — Supabase is provisioned after the Django commit.
        # ──────────────────────────────────────────────────────────────────

        except Exception as exc:
            logger.error("registration_failed", extra={"email": email, "error": str(exc)})
            raise ValueError(AuthService._clean_supabase_error(str(exc)))

    @staticmethod
    def login(email: str, password: str) -> dict:
        """
        Authenticate with email + password via Supabase.
        Returns Supabase-issued access_token + refresh_token.
        Django does NOT issue tokens — Supabase is the authority.
        """
        supabase = get_supabase_client()
        try:
            response = supabase.auth.sign_in_with_password({
                "email":    email,
                "password": password,
            })

            if not response.session:
                raise ValueError("Login failed — no session returned.")

            supabase_uid = str(response.user.id)
            try:
                user = User.objects.get(supabase_uid=supabase_uid)
            except User.DoesNotExist:
                user = User.objects.create_user(
                    supabase_uid=supabase_uid,
                    email       =email,
                    first_name  =response.user.user_metadata.get("first_name", ""),
                    last_name   =response.user.user_metadata.get("last_name", ""),
                    role        =response.user.user_metadata.get("role", User.Role.CANDIDATE),
                )

            if user.is_pending_deletion:
                AccountDeletionService.cancel_deletion(user)

            if response.user.email_confirmed_at and not user.is_verified:
                user.is_verified = True
                user.save(update_fields=["is_verified", "updated_at"])

            logger.info("user_logged_in", extra={"supabase_uid": supabase_uid})

            return {
                "access_token":  response.session.access_token,
                "refresh_token": response.session.refresh_token,
                "token_type":    "bearer",
                "expires_in":    response.session.expires_in,
                "user": {
                    "id":           str(user.id),
                    "supabase_uid": supabase_uid,
                    "email":        user.email,
                    "first_name":   user.first_name,
                    "last_name":    user.last_name,
                    "full_name":    user.get_full_name(),
                    "role":         user.role,
                    "is_verified":  user.is_verified,
                },
            }

        except Exception as exc:
            logger.warning("login_failed", extra={"email": email, "error": str(exc)})
            raise ValueError(AuthService._clean_supabase_error(str(exc)))

    @staticmethod
    def refresh_token(refresh_token: str) -> dict:
        supabase = get_supabase_client()
        try:
            response = supabase.auth.refresh_session(refresh_token)
            if not response.session:
                raise ValueError("Token refresh failed.")
            logger.info("token_refreshed")
            return {
                "access_token":  response.session.access_token,
                "refresh_token": response.session.refresh_token,
                "token_type":    "bearer",
                "expires_in":    response.session.expires_in,
            }
        except Exception as exc:
            logger.warning("token_refresh_failed", extra={"error": str(exc)})
            raise ValueError(AuthService._clean_supabase_error(str(exc)))

    @staticmethod
    def logout(access_token: str) -> None:
        admin_client = get_supabase_admin_client()
        try:
            admin_client.auth.admin.sign_out(access_token)
            logger.info("user_logged_out")
        except Exception as exc:
            logger.warning("logout_partial_failure", extra={"error": str(exc)})

    @staticmethod
    def request_password_reset(email: str) -> None:
        """
        Send a Supabase password reset email.

        Supabase emails the user a magic link that redirects to
        PASSWORD_RESET_REDIRECT_URL (your frontend's /auth/reset-password page)
        with either:
          - Implicit flow:  #access_token=...&refresh_token=...&type=recovery
          - PKCE flow:      ?token_hash=...&type=recovery

        The frontend should POST the token to /api/v1/auth/password-reset/confirm/
        along with the new password.  See confirm_password_reset() below.
        """
        supabase = get_supabase_client()
        try:
            from django.conf import settings as dj_settings
            redirect_url = dj_settings.PASSWORD_RESET_REDIRECT_URL
            supabase.auth.reset_password_for_email(email, {"redirect_to": redirect_url})
            logger.info("password_reset_requested", extra={"email": email})
        except Exception as exc:
            logger.warning("password_reset_failed", extra={"email": email, "error": str(exc)})
            raise ValueError(AuthService._clean_supabase_error(str(exc)))

    @staticmethod
    def confirm_password_reset(new_password: str,
                               access_token: str = None,
                               token_hash: str = None) -> dict:
        """
        Confirm a password reset and return a fresh login session.

        Supports both Supabase flows:

        1. Implicit flow (default for most Supabase projects):
           The email link redirects to the frontend with tokens in the URL fragment:
             #access_token=<recovery_token>&refresh_token=<token>&type=recovery
           Frontend extracts access_token and calls this method with it.

        2. PKCE flow (if enabled in Supabase Dashboard → Auth → Advanced):
           The email link redirects with a token_hash in the query string:
             ?token_hash=<hash>&type=recovery
           Frontend extracts token_hash and calls this method with it.

        On success:
          - Password updated in Supabase Auth
          - Django password hash synced
          - Returns a fresh {access_token, refresh_token, user} dict (user is logged in)

        Raises ValueError for invalid/expired tokens or update failures.
        """
        from .supabase_client import get_supabase_client, get_supabase_admin_client

        supabase_uid: str = None
        email: str = None

        # ── Resolve user identity from the token ──────────────────────────────
        if token_hash:
            # PKCE flow: exchange token_hash for a session
            supabase = get_supabase_client()
            try:
                response = supabase.auth.verify_otp({
                    "token_hash": token_hash,
                    "type":       "recovery",
                })
                if not response.user:
                    raise ValueError("Invalid or expired reset token.")
                supabase_uid = str(response.user.id)
                email        = response.user.email
            except ValueError:
                raise
            except Exception as exc:
                logger.warning("verify_otp_failed", extra={"error": str(exc)})
                raise ValueError("Invalid or expired reset token.")

        elif access_token:
            # Implicit flow: validate the recovery access_token via Supabase
            # auth.get_user() calls /auth/v1/user — validates server-side, no secret needed.
            supabase = get_supabase_client()
            try:
                response = supabase.auth.get_user(access_token)
                if not response.user:
                    raise ValueError("Invalid or expired reset token.")
                supabase_uid = str(response.user.id)
                email        = response.user.email
            except ValueError:
                raise
            except Exception as exc:
                logger.warning("get_user_for_reset_failed", extra={"error": str(exc)})
                raise ValueError("Invalid or expired reset token.")

        else:
            raise ValueError("Provide either 'access_token' or 'token_hash'.")

        # ── Update password in Supabase via admin (service_role) client ───────
        admin_client = get_supabase_admin_client()
        try:
            admin_client.auth.admin.update_user_by_id(
                supabase_uid,
                {"password": new_password},
            )
            logger.info("supabase_password_updated", extra={"supabase_uid": supabase_uid})
        except Exception as exc:
            logger.error("supabase_password_update_failed",
                         extra={"supabase_uid": supabase_uid, "error": str(exc)})
            raise ValueError("Failed to update password. Please try again.")

        # ── Sync Django password hash ──────────────────────────────────────────
        user = User.objects.filter(supabase_uid=supabase_uid).first()
        if user:
            user.set_password(new_password)
            user.save(update_fields=["password"])
            if not email:
                email = user.email
            logger.info("django_password_synced", extra={"user_id": str(user.id)})
        else:
            logger.warning("password_reset_no_django_user",
                           extra={"supabase_uid": supabase_uid})

        if not email:
            raise ValueError("Could not determine user email from reset token.")

        # ── Return a fresh session so the user is logged in immediately ───────
        try:
            return AuthService.login(email=email, password=new_password)
        except Exception as exc:
            logger.error("post_reset_login_failed",
                         extra={"email": email, "error": str(exc)})
            raise ValueError(
                "Password updated successfully, but automatic sign-in failed. "
                "Please log in manually with your new password."
            )

    @staticmethod
    def admin_create_user(email: str, password: str, first_name: str,
                          last_name: str, role: str, department: str = '',
                          org_name: str = '', org_location: str = '',
                          is_consulting_firm: bool = False) -> dict:
        """
        Admin creates an internal user account (bypasses email confirmation).

        is_consulting_firm  [ADDED]
          Optional for admin-created interviewer accounts. When True and
          org fields are provided, the signal links the InterviewerCompany.
          When absent/False, the profile is created without company — admin
          can correct via admin panel.
        """
        result = AuthService.register(
            email             =email,
            password          =password,
            first_name        =first_name,
            last_name         =last_name,
            role              =role,
            email_confirm     =True,
            org_name          =org_name,
            org_location      =org_location,
            is_consulting_firm=is_consulting_firm,
        )
        if department:
            User.objects.filter(id=result['user']['id']).update(department=department)
        return result

    @staticmethod
    def _clean_supabase_error(error_str: str) -> str:
        if "Invalid login credentials" in error_str:
            return "Invalid email or password."
        if "User already registered" in error_str:
            return "An account with this email already exists."
        if "Email not confirmed" in error_str:
            return "Please confirm your email address before logging in."
        if "Password should be" in error_str:
            return "Password does not meet requirements."
        parts = error_str.strip().rstrip(".").split(".")
        return parts[-1].strip() if parts else "An error occurred."


# =============================================================================
# Account deletion service  [UNCHANGED]
# =============================================================================

class AccountDeletionService:
    GRACE_PERIOD_DAYS = 30

    @classmethod
    def request_soft_delete(cls, user, requested_by=None) -> None:
        from django.utils import timezone
        from datetime import timedelta

        now       = timezone.now()
        scheduled = now + timedelta(days=cls.GRACE_PERIOD_DAYS)

        user.is_pending_deletion   = True
        user.deletion_requested_at = now
        user.deletion_scheduled_at = scheduled
        user.save(update_fields=[
            'is_pending_deletion', 'deletion_requested_at',
            'deletion_scheduled_at', 'updated_at',
        ])

        is_self     = requested_by is None or requested_by.id == user.id
        actor_label = 'You' if is_self else f'An administrator ({requested_by.get_full_name()})'

        logger.info(
            f"Account deletion requested for user {user.id}; "
            f"scheduled={scheduled.isoformat()}; "
            f"actor={'self' if is_self else str(requested_by.id)}"
        )

        try:
            from apps.notifications.tasks import send_notification
            send_notification.delay(
                user_id          =str(user.id),
                notification_type='account_deletion_scheduled',
                title            ='Account Scheduled for Deletion',
                message          =(
                    f'{actor_label} requested account deletion. '
                    f'Your account will be permanently closed on '
                    f'{scheduled.strftime("%d %B %Y")}. '
                    f'Log back in before that date to cancel.'
                ),
                data={
                    'deletion_scheduled_at': scheduled.isoformat(),
                    'grace_period_days':     cls.GRACE_PERIOD_DAYS,
                },
                priority='urgent',
            )
        except Exception as exc:
            logger.warning(f"Deletion notification failed for user {user.id}: {exc}")

        try:
            from apps.analytics.services import AuditService
            AuditService.log(
                actor        =requested_by or user,
                action       ='account.deletion_requested',
                category     ='user',
                resource_type='User',
                resource_id  =user.id,
                details      ={
                    'scheduled_at': scheduled.isoformat(),
                    'initiated_by': 'self' if is_self else str(requested_by.id),
                },
            )
        except Exception:
            pass

    @classmethod
    def cancel_deletion(cls, user) -> bool:
        if not user.is_pending_deletion:
            return False

        user.is_pending_deletion   = False
        user.deletion_requested_at = None
        user.deletion_scheduled_at = None
        user.save(update_fields=[
            'is_pending_deletion', 'deletion_requested_at',
            'deletion_scheduled_at', 'updated_at',
        ])
        logger.info(f"Account deletion cancelled for user {user.id}")

        try:
            from apps.notifications.tasks import send_notification
            send_notification.delay(
                user_id          =str(user.id),
                notification_type='account_deletion_cancelled',
                title            ='Account Deletion Cancelled',
                message          =(
                    'Your account deletion has been cancelled. '
                    'Your account is now fully active again.'
                ),
                data    ={},
                priority='high',
            )
        except Exception as exc:
            logger.warning(f"Cancellation notification failed for user {user.id}: {exc}")

        return True

    @classmethod
    def execute_deletion(cls, user) -> None:
        from django.utils import timezone

        original_supabase_uid = str(user.supabase_uid) if user.supabase_uid else None
        uid_suffix = str(user.id).replace('-', '')[:8]

        _safe     = lambda s, maxlen: s[:maxlen]
        new_first = _safe(user.first_name, 133) + f'-DELETED-{uid_suffix}'
        new_last  = _safe(user.last_name,  133) + f'-DELETED-{uid_suffix}'
        new_email = f'deleted.{str(user.id)}@noreply.internal'

        user.first_name           = new_first
        user.last_name            = new_last
        user.email                = new_email
        user.supabase_uid         = None
        user.is_active            = False
        user.is_pending_deletion  = False
        user.deletion_executed_at = timezone.now()
        user.save(update_fields=[
            'first_name', 'last_name', 'email', 'supabase_uid',
            'is_active', 'is_pending_deletion', 'deletion_executed_at', 'updated_at',
        ])

        logger.info(f"Account deletion executed for user {user.id}; PII anonymised.")

        try:
            admin_client = get_supabase_admin_client()
            if original_supabase_uid:
                admin_client.auth.admin.delete_user(original_supabase_uid)
        except Exception as exc:
            logger.warning(
                f"Supabase deletion failed after anonymisation for {user.id}: {exc}"
            )

        try:
            from apps.analytics.services import AuditService
            AuditService.log(
                actor        =None,
                action       ='account.deletion_executed',
                category     ='user',
                resource_type='User',
                resource_id  =user.id,
                details      ={'triggered_by': 'celery_cleanup_task'},
            )
        except Exception:
            pass