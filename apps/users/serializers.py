"""
apps/users/serializers.py   (Supabase edition)

Change log
──────────
RegisterSerializer — extended to handle both recruiter and interviewer
org fields.

  role='recruiter'
    org_name and org_location are required (unchanged from previous version).
    Org data is forwarded to the recruiters app signal which creates
    Company + RecruiterProfile.

  role='interviewer'  [ADDED]
    is_consulting_firm (bool, default False) is accepted.
    When is_consulting_firm=True, org_name and org_location become required.
    When is_consulting_firm=False (individual/internal), org fields are
    stripped — no company creation occurs.
    Org data + is_consulting_firm are forwarded to the interviews app signal
    which creates InterviewerCompany + links InterviewerProfile.

  All other roles
    org_name, org_location, is_consulting_firm must not be provided.

AdminCreateUserSerializer — gains optional org_name, org_location, and
is_consulting_firm fields for admin-created interviewer accounts.

All other serializers are unchanged.
"""
from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class UserPreferenceSerializer(serializers.ModelSerializer):
    """
    Read/write serializer for UserPreference.

    PATCH-friendly — all fields are optional on update.
    Auto-creates the preference row if it doesn't exist yet (idempotent).

    JSON shape examples:
      privacy_settings:       {"profile_visible": true, "show_email": false}
      job_alert_preferences:  {"alerts_enabled": true, "keywords": ["python", "ml"], "min_salary": 60000}
      dashboard_layout:       {"widgets": [{"id": "funnel", "visible": true, "order": 1}]}
    """

    class Meta:
        from .models import UserPreference as _model
        model  = _model
        fields = [
            'theme', 'language', 'timezone', 'email_frequency',
            'privacy_settings', 'job_alert_preferences', 'dashboard_layout',
            'updated_at',
        ]
        read_only_fields = ['updated_at']

    def validate_timezone(self, value: str) -> str:
        import zoneinfo
        try:
            zoneinfo.ZoneInfo(value)
        except (KeyError, zoneinfo.ZoneInfoNotFoundError):
            raise serializers.ValidationError(f"'{value}' is not a valid IANA timezone.")
        return value

    def validate_job_alert_preferences(self, value: dict) -> dict:
        """Ensure keywords is always a list, not a bare string."""
        if 'keywords' in value and isinstance(value['keywords'], str):
            value['keywords'] = [kw.strip() for kw in value['keywords'].split(',') if kw.strip()]
        return value


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="get_full_name", read_only=True)

    class Meta:
        model  = User
        fields = [
            "id", "supabase_uid", "email", "first_name", "last_name", "full_name",
            "phone_number", "department", "role", "avatar_url", "is_active", "is_verified",
            "is_pending_deletion", "deletion_scheduled_at",
            "created_at",
        ]
        read_only_fields = [
            "id", "supabase_uid", "email", "is_verified",
            "is_pending_deletion", "deletion_scheduled_at",
            "created_at",
        ]


class UserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = ["first_name", "last_name", "phone_number", "department", "avatar_url"]


class RegisterSerializer(serializers.Serializer):
    """
    Universal registration serializer.

    Base fields (all roles)
    ───────────────────────
    email, password, first_name, last_name, role

    Recruiter-only fields
    ─────────────────────
    org_name      — required when role='recruiter'
    org_location  — required when role='recruiter'

    Interviewer-only fields  [ADDED]
    ────────────────────────
    is_consulting_firm  — optional bool (default False).
                          When True, org_name and org_location become required.
                          When False, the interviewer is treated as an
                          individual/internal — org fields are ignored.
    org_name            — required when role='interviewer' AND is_consulting_firm=True
    org_location        — required when role='interviewer' AND is_consulting_firm=True

    Individual identity (first_name, last_name) always describes the person,
    not the organisation — consistent with the recruiter identity model.

    Cross-field validation enforces these rules and strips irrelevant fields
    before validated data reaches AuthService.register().
    """
    email      = serializers.EmailField()
    password   = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(max_length=150)
    last_name  = serializers.CharField(max_length=150)
    role       = serializers.ChoiceField(
        choices=[
            (User.Role.CANDIDATE,   "Candidate"),
            (User.Role.RECRUITER,   "Recruiter"),
            (User.Role.INTERVIEWER, "Interviewer"),
        ],
        default=User.Role.CANDIDATE,
        required=False,
    )

    # ── Org fields (recruiter required; interviewer conditional) ──────────────
    org_name = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        help_text=(
            "Required for recruiter accounts. "
            "Required for interviewer accounts when is_consulting_firm=true."
        ),
    )
    org_location = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        help_text=(
            "Required for recruiter accounts. "
            "Required for interviewer accounts when is_consulting_firm=true."
        ),
    )

    # ── Interviewer-only flag  [ADDED] ─────────────────────────────────────────
    is_consulting_firm = serializers.BooleanField(
        default=False,
        required=False,
        help_text=(
            "Interviewer accounts only. "
            "Set to true if you represent an external consulting or staffing company. "
            "When true, org_name and org_location are required."
        ),
    )

    def validate_email(self, value: str) -> str:
        """Normalise to lowercase — Supabase lowercases emails on sign-up."""
        return value.lower().strip()

    def validate(self, data: dict) -> dict:
        """
        Cross-field validation by role:

        role='recruiter'
          • org_name, org_location required.
          • is_consulting_firm stripped (not relevant to recruiters).

        role='interviewer'  [ADDED]
          • is_consulting_firm=True  → org_name, org_location required.
          • is_consulting_firm=False → org fields stripped (individual/internal).

        role=anything else
          • org_name, org_location, is_consulting_firm must not be provided.
        """
        role               = data.get('role', User.Role.CANDIDATE)
        org_name           = data.get('org_name', '').strip()
        org_location       = data.get('org_location', '').strip()
        is_consulting_firm = data.get('is_consulting_firm', False)

        if role == User.Role.RECRUITER:
            errors = {}
            if not org_name:
                errors['org_name'] = (
                    "Organisation name is required for recruiter registration."
                )
            if not org_location:
                errors['org_location'] = (
                    "Organisation location is required for recruiter registration."
                )
            if errors:
                raise serializers.ValidationError(errors)
            # is_consulting_firm is not a recruiter concept — strip it
            data.pop('is_consulting_firm', None)

        elif role == User.Role.INTERVIEWER:
            if is_consulting_firm:
                errors = {}
                if not org_name:
                    errors['org_name'] = (
                        "Organisation name is required when is_consulting_firm is true."
                    )
                if not org_location:
                    errors['org_location'] = (
                        "Organisation location is required when is_consulting_firm is true."
                    )
                if errors:
                    raise serializers.ValidationError(errors)
            else:
                # Individual / internal interviewer — no org data needed
                data.pop('org_name', None)
                data.pop('org_location', None)

        else:
            # Candidates and all other roles must not supply org fields
            if org_name or org_location or is_consulting_firm:
                raise serializers.ValidationError(
                    "org_name, org_location, and is_consulting_firm are only "
                    "accepted for recruiter and interviewer accounts."
                )
            data.pop('org_name', None)
            data.pop('org_location', None)
            data.pop('is_consulting_firm', None)

        return data


class LoginSerializer(serializers.Serializer):
    email    = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate_email(self, value: str) -> str:
        return value.lower().strip()


class TokenRefreshSerializer(serializers.Serializer):
    refresh_token = serializers.CharField()


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value: str) -> str:
        return value.lower().strip()


class PasswordResetConfirmSerializer(serializers.Serializer):
    """
    Confirms a password reset after the user clicks the Supabase email link.

    Provide exactly one token field:
      access_token  — for implicit flow (token from URL fragment  #access_token=...)
      token_hash    — for PKCE flow    (token from URL query string ?token_hash=...)

    new_password must meet the same strength requirements configured in Supabase
    (by default: minimum 6 characters; here we enforce 8 for extra safety).
    """
    access_token = serializers.CharField(required=False, allow_blank=True, write_only=True)
    token_hash   = serializers.CharField(required=False, allow_blank=True, write_only=True)
    new_password = serializers.CharField(min_length=8, write_only=True)

    def validate(self, data: dict) -> dict:
        has_access_token = bool(data.get("access_token", "").strip())
        has_token_hash   = bool(data.get("token_hash",   "").strip())
        if not has_access_token and not has_token_hash:
            raise serializers.ValidationError(
                "Provide either 'access_token' (implicit flow) "
                "or 'token_hash' (PKCE flow)."
            )
        if has_access_token and has_token_hash:
            raise serializers.ValidationError(
                "Provide only one of 'access_token' or 'token_hash', not both."
            )
        return data


class AdminCreateUserSerializer(serializers.Serializer):
    """
    Admin creates users of any role — bypasses email confirmation.

    Recruiter org fields: optional (signal falls back to email-domain
    placeholder when absent).

    Interviewer org fields  [ADDED]:
    is_consulting_firm, org_name, org_location are optional.
    When is_consulting_firm=True and org fields are provided, the signal
    creates/links the InterviewerCompany.  When absent, the profile is
    created without a company affiliation — admin can correct via admin panel.
    """
    email      = serializers.EmailField()
    password   = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(max_length=150)
    last_name  = serializers.CharField(max_length=150)
    role       = serializers.ChoiceField(choices=User.Role.choices)
    department = serializers.CharField(max_length=100, required=False, default='')

    # Org fields — used by recruiter and interviewer roles
    org_name           = serializers.CharField(max_length=255, required=False, allow_blank=True)
    org_location       = serializers.CharField(max_length=255, required=False, allow_blank=True)
    is_consulting_firm = serializers.BooleanField(default=False, required=False)  # [ADDED]

    def validate_email(self, value: str) -> str:
        return value.lower().strip()