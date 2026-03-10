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

    # Supabase Auth link — the UUID from auth.users.id (JWT sub claim)
    # null=True only for Django admin superusers who bypass Supabase
    # supabase_uid = models.UUIDField(unique=True, null=True, blank=True, db_index=True)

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

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    class Meta:
        db_table = "users"
        verbose_name = "User"
        verbose_name_plural = "Users"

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