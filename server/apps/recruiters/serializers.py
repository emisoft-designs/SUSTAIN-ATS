"""
apps/recruiters/serializers.py

Serializer hierarchy
────────────────────
Read serializers (API responses)
  CompanySerializer               — full company object
  RecruiterProfileSerializer      — full profile: nested company summary + user summary
  HiringTeamMemberSerializer      — member with nested recruiter summary
  HiringTeamSerializer            — team with nested members

Write serializers (request bodies)
  CompanyWriteSerializer          — create/update company (no nested objects)
  RecruiterProfileWriteSerializer — update own profile fields (no user/company reassignment)
  HiringTeamWriteSerializer       — create/update team; members as PK list

Registration serializer (users app integration)
  RecruiterRegistrationSerializer — the org_name + org_location fields collected
                                    at recruiter sign-up, validated here and
                                    forwarded to the signal via _pending_org_data.
                                    Imported by apps.users.serializers.RegisterSerializer
                                    so a single registration endpoint handles both
                                    user identity and org identity.
"""
from rest_framework import serializers
from django.contrib.auth import get_user_model

from .models import Company, RecruiterProfile, HiringTeam, HiringTeamMember

User = get_user_model()


# =============================================================================
# Nested utility serializers
# =============================================================================

class UserSummarySerializer(serializers.ModelSerializer):
    """Lightweight user representation embedded inside profile responses."""
    full_name = serializers.CharField(source='get_full_name', read_only=True)

    class Meta:
        model        = User
        fields       = ['id', 'email', 'first_name', 'last_name', 'full_name']
        read_only_fields = fields


class CompanySummarySerializer(serializers.ModelSerializer):
    """Compact company representation for embedding inside profiles."""
    class Meta:
        model        = Company
        fields       = ['id', 'name', 'location', 'industry', 'logo_url']
        read_only_fields = fields


# =============================================================================
# Company serializers
# =============================================================================

class CompanySerializer(serializers.ModelSerializer):
    """
    Full company read serializer.
    Returned by GET /companies/ and GET /companies/{id}/.
    Includes recruiter and team counts for list performance (avoids N+1
    when the full nested objects are not needed).
    """
    recruiter_count = serializers.IntegerField(source='recruiters.count', read_only=True)
    team_count      = serializers.IntegerField(source='teams.count',      read_only=True)

    class Meta:
        model  = Company
        fields = [
            'id', 'name', 'industry', 'website', 'logo_url',
            'description', 'company_size', 'location',
            'recruiter_count', 'team_count',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'recruiter_count', 'team_count', 'created_at', 'updated_at']


class CompanyWriteSerializer(serializers.ModelSerializer):
    """
    Write serializer for admin create/update of company records.
    Used by CompanyViewSet on POST / PUT / PATCH.
    location is required on the model; validated here accordingly.
    """
    class Meta:
        model  = Company
        fields = [
            'name', 'industry', 'website', 'logo_url',
            'description', 'company_size', 'location',
        ]

    def validate_name(self, value):
        return value.strip()

    def validate_location(self, value):
        return value.strip()


# =============================================================================
# Recruiter profile serializers
# =============================================================================

class RecruiterProfileSerializer(serializers.ModelSerializer):
    """
    Full profile read serializer.
    Returned by GET /profiles/, GET /profiles/{id}/, GET /profiles/me/.

    specializations is stored as comma-separated on the model but exposed
    as a list so consumers never need to parse it themselves.
    """
    user            = UserSummarySerializer(read_only=True)
    company         = CompanySummarySerializer(read_only=True)
    specializations = serializers.SerializerMethodField()

    class Meta:
        model  = RecruiterProfile
        fields = [
            'id', 'user', 'company',
            'job_title', 'department', 'bio', 'specializations',
            'phone', 'linkedin', 'avatar',
            'is_hiring_admin',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user', 'company', 'created_at', 'updated_at']

    def get_specializations(self, obj) -> list[str]:
        return obj.specializations_list


class RecruiterProfileWriteSerializer(serializers.ModelSerializer):
    """
    Write serializer for profile self-updates (PATCH /profiles/{id}/).
    user and company are deliberately excluded — they are set at registration
    and are immutable through normal API flows.

    specializations is accepted as a list of strings and stored as
    comma-separated text.
    """
    specializations = serializers.ListField(
        child=serializers.CharField(max_length=100),
        required=False,
        default=list,
        help_text="e.g. ['Engineering', 'Product', 'Data Science']",
    )

    class Meta:
        model  = RecruiterProfile
        fields = [
            'job_title', 'department', 'bio', 'specializations',
            'phone', 'linkedin', 'avatar',
        ]

    def validate_specializations(self, value: list) -> str:
        """Convert incoming list → comma-separated string for model storage."""
        return ','.join(s.strip() for s in value if s.strip())

    def to_representation(self, instance):
        """On read-back after write, always return specializations as a list."""
        data = super().to_representation(instance)
        if isinstance(data.get('specializations'), str):
            data['specializations'] = instance.specializations_list
        return data


# =============================================================================
# Hiring team serializers
# =============================================================================

class HiringTeamMemberSerializer(serializers.ModelSerializer):
    """Member entry with a nested recruiter summary."""
    recruiter = RecruiterProfileSerializer(read_only=True)

    class Meta:
        model        = HiringTeamMember
        fields       = ['id', 'recruiter', 'role', 'joined_at']
        read_only_fields = ['id', 'joined_at']


class HiringTeamSerializer(serializers.ModelSerializer):
    """
    Full team read serializer.
    Returned by GET /teams/ and GET /teams/{id}/.
    """
    members = HiringTeamMemberSerializer(many=True, read_only=True)

    class Meta:
        model  = HiringTeam
        fields = ['id', 'company', 'name', 'description', 'members', 'created_at']
        read_only_fields = ['id', 'created_at']


class HiringTeamWriteSerializer(serializers.ModelSerializer):
    """
    Write serializer for team create/update (POST / PATCH /teams/).
    members is accepted as a list of RecruiterProfile UUIDs.
    On create  — all listed recruiters are added as members.
    On update  — the member list is replaced (removed if not in new set).
    """
    members = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=RecruiterProfile.objects.all(),
        required=False,
        write_only=True,
    )

    class Meta:
        model  = HiringTeam
        fields = ['company', 'name', 'description', 'members']

    def create(self, validated_data):
        members = validated_data.pop('members', [])
        team    = super().create(validated_data)
        for recruiter in members:
            HiringTeamMember.objects.get_or_create(team=team, recruiter=recruiter)
        return team

    def update(self, instance, validated_data):
        members = validated_data.pop('members', None)
        team    = super().update(instance, validated_data)
        if members is not None:
            new_ids   = {r.id for r in members}
            existing  = set(instance.members.values_list('recruiter_id', flat=True))
            to_remove = existing - new_ids
            instance.members.filter(recruiter_id__in=to_remove).delete()
            for recruiter in members:
                HiringTeamMember.objects.get_or_create(team=team, recruiter=recruiter)
        return team


# =============================================================================
# Recruiter registration serializer
# =============================================================================

class RecruiterRegistrationSerializer(serializers.Serializer):
    """
    Extended registration fields for recruiter accounts.

    Design intent
    ─────────────
    Recruiter registration collects two kinds of identity:

      Individual identity  →  first_name, last_name (on Account model, in base
                               RegisterSerializer — the hiring manager as a person)

      Org identity         →  org_name, org_location (this serializer — the
                               organisation the recruiter represents)

    These are kept separate so the Account always describes the person,
    and the Company always describes the organisation.  This enables:
      • Correct attribution in audit logs and notifications
      • Future multi-recruiter org accounts (multiple people → one Company row)
      • Clean API contracts (person data vs org data never mixed)

    Flow
    ────
    RegisterSerializer (users app) includes this serializer's fields when
    role='recruiter'.  The validated org_name / org_location are stored on
    the user instance as _pending_org_data before user.save() is called.
    The recruiters app post_save signal reads _pending_org_data, calls
    Company.objects.get_or_create(name=..., location=...) and creates the
    RecruiterProfile linked to that Company — all within the same request.
    """
    org_name = serializers.CharField(
        max_length=255,
        help_text="Name of the organisation the recruiter represents (e.g. 'Acme Corp').",
    )
    org_location = serializers.CharField(
        max_length=255,
        help_text="Primary location of the organisation (e.g. 'Lagos, Nigeria').",
    )

    def validate_org_name(self, value):
        return value.strip()

    def validate_org_location(self, value):
        return value.strip()