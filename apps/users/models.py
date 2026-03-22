# =============================================================================
# server/apps/users/models.py   (Supabase edition)
# =============================================================================
"""
Key change: Account now has a `supabase_uid` field (UUID) that stores the
Supabase auth.users.id. This is the stable identifier for the JWT `sub` claim.

We no longer use Django's password system for authentication.
Supabase owns all credential management (password reset, email verification, MFA, etc.).
Django's Account is a profile/role store, not an auth store.
"""

import uuid
import logging
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin, BaseUserManager
from django.db import models
from core.models import TimeStampedModel

logger = logging.getLogger(__name__)


class UserManager(BaseUserManager):
    """
    Custom manager. We override create_user so Celery tasks and admin can
    create users programmatically. For most flows, users are created
    automatically via SupabaseJWTAuthentication._get_or_create_user().
    """

    def create_user(self, email, supabase_uid=None, password=None, **extra_fields):
        if not email:
            raise ValueError("Users must have an email address.")
        email = self.normalize_email(email)
        extra_fields.setdefault("role", Account.Role.CANDIDATE)
        user = self.model(email=email, supabase_uid=supabase_uid, **extra_fields)
        # Django password is intentionally unusable — Supabase handles auth
        user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        """
        For the Django admin interface only.
        This creates a Django superuser with a usable password so you can
        log in to /admin/ directly — separate from Supabase auth flow.
        """
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("role", Account.Role.SUPER_ADMIN)
        user = self.model(email=self.normalize_email(email), **extra_fields)
        user.set_password(password)  # Only for Django admin — not Supabase
        user.save(using=self._db)
        return user


class Account(AbstractBaseUser, PermissionsMixin, TimeStampedModel):
    """
    Application-level user profile and role store.

    Authentication is handled by Supabase — this model stores:
      - supabase_uid: links to Supabase auth.users.id
      - role: our application role (candidate, recruiter, etc.)
      - profile data: name, department, etc.

    Passwords in this model are intentionally unusable for all users
    except Django admin superusers.

    ARCHITECTURE NOTE: Account intentionally does NOT inherit UUIDModel/BaseModel
    because AbstractBaseUser provides its own PK. We declare the UUID PK explicitly
    below to maintain FK consistency with all BaseModel-derived models.
    
    """

    class Role(models.TextChoices):
        SUPER_ADMIN     = "super_admin",    "Super Admin"
        ADMIN           = "admin",          "Admin"
        BOARD           = "board",          "Board"
        RECRUITER       = "recruiter",      "Recruiter"
        INTERVIEWER     = "interviewer",    "Interviewer"
        CANDIDATE       = "candidate",      "Candidate"

    # Explicit UUID primary key — must be declared here since AbstractBaseUser
    # does not provide one and we cannot inherit UUIDModel directly.
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    # Supabase Auth link — the UUID from auth.users.id (JWT sub claim)
    # null=True only for Django admin superusers who bypass Supabase
    supabase_uid = models.UUIDField(unique=True, null=True, blank=True, db_index=True)

    email = models.EmailField(unique=True, db_index=True)
    first_name = models.CharField(max_length=150)
    last_name = models.CharField(max_length=150)
    phone_number = models.CharField(max_length=20, blank=True)
    department = models.CharField(max_length=100, blank=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CANDIDATE)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_verified = models.BooleanField(default=False)

    avatar_url   = models.URLField(blank=True)

    # ── Soft-delete / account deletion ────────────────────────────────────────
    # is_pending_deletion: set when user/admin requests account deletion.
    # The account stays fully active during the 30-day grace period so the
    # owner can log back in to cancel.  After 30 days, execute_deletion()
    # anonymises PII and sets is_active=False permanently.
    is_pending_deletion    = models.BooleanField(default=False, db_index=True)
    deletion_requested_at  = models.DateTimeField(null=True, blank=True)
    deletion_scheduled_at  = models.DateTimeField(null=True, blank=True)
    deletion_executed_at   = models.DateTimeField(null=True, blank=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    class Meta:
        db_table = "users"
        verbose_name = "User"
        verbose_name_plural = "Users"
        indexes = [
            # Used by cleanup_pending_deletions Celery task — filters both columns together
            models.Index(
                fields=["is_pending_deletion", "deletion_scheduled_at"],
                name="users_pending_deletion_idx",
            ),
        ]

    def __str__(self):
        return self.email

    def get_full_name(self):
        return f"{self.first_name} {self.last_name}".strip()

    @property
    def is_candidate(self):
        return self.role == self.Role.CANDIDATE

    @property
    def is_recruiter(self):
        return self.role == self.Role.RECRUITER

    @property
    def is_interviewer(self):
        return self.role == self.Role.INTERVIEWER

    @property
    def is_internal(self):
        return self.role in (
            self.Role.SUPER_ADMIN, self.Role.ADMIN,
            self.Role.BOARD, self.Role.RECRUITER, self.Role.INTERVIEWER,
        )


class UserPreference(models.Model):
    """
    Per-user application preferences and personalisation settings.

    Automatically created (with defaults) when a new Account is saved.
    Covers:
      - UI/display:  theme, language, timezone
      - Email cadence:  email_frequency
      - Privacy:  who can view profile/resume (JSON flags)
      - Job alerts (candidates only):  keywords, location, type, level, salary floor
      - Dashboard layout:  widget order/visibility stored as JSON
    """

    class Theme(models.TextChoices):
        LIGHT  = 'light',  'Light'
        DARK   = 'dark',   'Dark'
        SYSTEM = 'system', 'System Default'

    class Language(models.TextChoices):
        EN = 'en', 'English'
        FR = 'fr', 'French'
        DE = 'de', 'German'
        ES = 'es', 'Spanish'
        PT = 'pt', 'Portuguese'
        ZH = 'zh', 'Chinese (Simplified)'
        AR = 'ar', 'Arabic'

    class EmailFrequency(models.TextChoices):
        IMMEDIATELY   = 'immediately',   'Immediately'
        DAILY_DIGEST  = 'daily_digest',  'Daily Digest'
        WEEKLY_DIGEST = 'weekly_digest', 'Weekly Digest'
        NEVER         = 'never',         'Never'

    user = models.OneToOneField(
        Account, on_delete=models.CASCADE,
        related_name='preferences', primary_key=True,
    )

    # ── Display ───────────────────────────────────────────────────────────────
    theme    = models.CharField(max_length=10,  choices=Theme.choices,    default=Theme.SYSTEM)
    language = models.CharField(max_length=5,   choices=Language.choices, default=Language.EN)
    timezone = models.CharField(max_length=50,  default='UTC')

    # ── Email cadence ─────────────────────────────────────────────────────────
    email_frequency = models.CharField(
        max_length=20, choices=EmailFrequency.choices,
        default=EmailFrequency.IMMEDIATELY,
    )

    # ── Privacy settings ─────────────────────────────────────────────────────
    # Defaults: profile visible to recruiters, resume shared on application only,
    #           email/phone hidden from public.
    privacy_settings = models.JSONField(
        default=dict,
        help_text=(
            'Keys: profile_visible (bool), resume_visible (bool), '
            'show_email (bool), show_phone (bool), '
            'allow_recruiter_contact (bool)'
        ),
    )

    # ── Candidate-only: job alert preferences ────────────────────────────────
    # Ignored for non-candidate roles.
    # When a job is published, the matching task checks these filters and sends
    # a JOB_DEADLINE_SOON / NEW_JOB_POSTED notification only when they match.
    job_alert_preferences = models.JSONField(
        default=dict,
        blank=True,
        help_text=(
            'Candidate-only. Keys: keywords (list[str]), location (str), '
            'job_type (str), experience_level (str), min_salary (int), '
            'alerts_enabled (bool)'
        ),
    )

    # ── Dashboard layout ─────────────────────────────────────────────────────
    # Stores widget visibility and ordering per dashboard section.
    # Shape example: {"widgets": [{"id": "pipeline_funnel", "visible": true, "order": 1}]}
    dashboard_layout = models.JSONField(default=dict, blank=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'user_preferences'
        verbose_name = 'User Preference'

    def __str__(self):
        return f"Preferences({self.user.email})"

    @classmethod
    def get_defaults(cls, role: str) -> dict:
        """Return sensible defaults per role so new accounts get useful starting preferences."""
        privacy = {
            'profile_visible':        True,
            'resume_visible':         role == 'candidate',
            'show_email':             False,
            'show_phone':             False,
            'allow_recruiter_contact': role == 'candidate',
        }
        job_alerts = (
            {
                'alerts_enabled':   True,
                'keywords':         [],
                'location':         '',
                'job_type':         '',
                'experience_level': '',
                'min_salary':       0,
            }
            if role == 'candidate'
            else {}
        )
        return {
            'theme':                 cls.Theme.SYSTEM,
            'language':              cls.Language.EN,
            'timezone':              'UTC',
            'email_frequency':       cls.EmailFrequency.IMMEDIATELY,
            'privacy_settings':      privacy,
            'job_alert_preferences': job_alerts,
            'dashboard_layout':      {},
        }