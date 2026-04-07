"""
server/apps/recruiters/models.py — Recruiter profiles, companies, hiring teams

Identity model
──────────────
A recruiter (the individual hiring manager) is distinct from the organisation
they represent (Company).  This separation is intentional:

  Company
    The organisational entity: name, location, industry, size, etc.
    Multiple recruiter accounts can belong to the same Company row — this
    is the foundation for future multi-user organisational accounts.

  RecruiterProfile
    The individual: job title, department, bio, specializations, contact
    details.  Always linked to exactly one Company (the organisation the
    recruiter declared at registration).

This structure means first_name / last_name on the Account model describe
the hiring manager as a person, not the organisation.  Attribution, audit
logs, and communication flows all refer to the individual, not the org.
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model

from core.models import BaseModel

User = get_user_model()


class Company(BaseModel):
    """
    Organisational entity — the company or organisation a recruiter represents.

    Created atomically during recruiter registration using the org_name and
    org_location values supplied in the registration payload.  Can be further
    enriched (website, industry, size, description, logo) via the companies
    API after registration.

    Uniqueness: (name, location) — two recruiters from the same organisation
    share one Company row rather than creating duplicates.  Different offices
    of the same company (e.g. "Acme Corp — London" vs "Acme Corp — Berlin")
    are treated as distinct entities by design.
    """
    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name        = models.CharField(max_length=255, db_index=True)
    website     = models.URLField(blank=True)
    description = models.TextField(blank=True)
    industry    = models.CharField(max_length=200, blank=True)

    # Controlled-vocabulary field; left as free text for flexibility.
    # Suggested values: '1-10', '11-50', '51-200', '201-500', '500-1000', '1000+'
    company_size = models.CharField(max_length=50, blank=True)

    # Required at registration; can be updated later
    location = models.CharField(max_length=255)
    logo_url = models.URLField(blank=True)

    class Meta:
        db_table            = 'companies'
        verbose_name_plural = 'Companies'
        constraints = [
            models.UniqueConstraint(
                fields=['name', 'location'],
                name='unique_company_name_location',
            )
        ]

    def __str__(self):
        return f"{self.name} ({self.location})"


class RecruiterProfile(BaseModel):
    """
    Individual recruiter / hiring manager profile.

    Linked to the Django Account (users app) via a OneToOneField, and to
    the Company they represent via a non-nullable ForeignKey.

    Field notes
    ───────────
    job_title        — renamed from `title` for clarity and API alignment
    department       — new field (was missing from original model)
    bio              — new field (was missing from original model)
    specializations  — new field; stored as comma-separated for broad DB
                       compatibility; exposed as a list via serializer /
                       specializations_list property
    is_hiring_admin  — renamed from `is_admin`; indicates recruiter-level
                       admin rights within their own organisation (e.g. can
                       manage team members, edit company profile).
                       Distinct from Account.Role.ADMIN (platform-wide).
                       Automatically True for the first recruiter who
                       registers an organisation.
    """
    id      = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user    = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='recruiter_profile',
    )
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name='recruiters',
    )

    # Individual identity within the organisation
    job_title       = models.CharField(max_length=255, blank=True)
    department      = models.CharField(max_length=255, blank=True)
    bio             = models.TextField(blank=True)
    specializations = models.CharField(
        max_length=500,
        blank=True,
        help_text="Comma-separated list, e.g. 'Engineering,Product,Data Science'",
    )

    # Contact / social
    phone    = models.CharField(max_length=30, blank=True)
    linkedin = models.URLField(blank=True)
    avatar   = models.URLField(blank=True)

    # Org-level privilege flag
    is_hiring_admin = models.BooleanField(
        default=False,
        help_text=(
            "Grants recruiter-level admin rights within the organisation "
            "(manage team members, edit company profile). "
            "Distinct from the platform-wide Admin/Super Admin role."
        ),
    )

    class Meta:
        db_table = 'recruiter_profiles'

    def __str__(self):
        return f"{self.user.get_full_name()} — {self.company.name}"

    @property
    def specializations_list(self) -> list[str]:
        """Return specializations as a Python list (empty list when blank)."""
        if not self.specializations:
            return []
        return [s.strip() for s in self.specializations.split(',') if s.strip()]


class HiringTeam(BaseModel):
    """
    A named group of recruiters within a company collaborating on roles.
    Teams are scoped to a Company — cross-company teams are not supported.
    Team names are unique per company.
    """
    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company     = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='teams')
    name        = models.CharField(max_length=255)
    description = models.TextField(blank=True)

    class Meta:
        db_table        = 'hiring_teams'
        unique_together = ('company', 'name')

    def __str__(self):
        return f"{self.name} ({self.company.name})"


class HiringTeamMember(BaseModel):
    """
    Through-table linking a RecruiterProfile to a HiringTeam with a role.
    A recruiter can belong to multiple teams but holds only one role per team.
    """
    class Role(models.TextChoices):
        LEAD      = 'lead',      'Lead Recruiter'
        RECRUITER = 'recruiter', 'Recruiter'
        VIEWER    = 'viewer',    'Viewer'

    team      = models.ForeignKey(
        HiringTeam, on_delete=models.CASCADE, related_name='members',
    )
    recruiter = models.ForeignKey(
        RecruiterProfile, on_delete=models.CASCADE, related_name='team_memberships',
    )
    role      = models.CharField(max_length=50, choices=Role.choices, default=Role.RECRUITER)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table        = 'hiring_team_members'
        unique_together = ('team', 'recruiter')

    def __str__(self):
        return f"{self.recruiter} in {self.team} as {self.role}"