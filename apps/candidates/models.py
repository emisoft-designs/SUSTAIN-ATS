"""
server/apps/candidates/models.py — Candidate profiles, skills, experience, education
"""
import uuid
import hashlib
import json

from django.db import models
from django.contrib.auth import get_user_model
from pgvector.django import VectorField, HnswIndex
from django.conf import settings

User = get_user_model()
EMBEDDING_DIM = getattr(settings, 'EMBEDDING_DIMENSIONS', 384)


class CandidateProfile(models.Model):
    id                     = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user                   = models.OneToOneField(User, on_delete=models.CASCADE, related_name='candidate_profile')
    headline               = models.CharField(max_length=255, blank=True)
    bio                    = models.TextField(blank=True)
    phone                  = models.CharField(max_length=20, blank=True)
    location               = models.CharField(max_length=255, blank=True)
    website                = models.URLField(blank=True)
    github                 = models.URLField(blank=True)
    linkedin               = models.URLField(blank=True)
    twitter                = models.URLField(blank=True)
    avatar_url             = models.URLField(blank=True)
    total_experience_years = models.PositiveIntegerField(default=0)
    resume_url             = models.URLField(blank=True)
    cover_letter_url       = models.URLField(blank=True)

    # ── AI ────────────────────────────────────────────────────────────────────
    embedding            = VectorField(dimensions=EMBEDDING_DIM, null=True, blank=True)
    embedding_updated_at = models.DateTimeField(null=True, blank=True)

    profile_completed  = models.BooleanField(default=False)
    is_open_to_work    = models.BooleanField(default=True)
    notice_period_days = models.PositiveIntegerField(default=0)
    is_verified        = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'candidate_profiles'
        indexes  = [
            HnswIndex(
                name='candidate_embedding_idx',
                fields=['embedding'],
                m=16,
                ef_construction=64,
                opclasses=['vector_cosine_ops'],
            )
        ]

    def __str__(self):
        return str(self.user)


class Skill(models.Model):
    id   = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=100, unique=True, db_index=True)

    class Meta:
        db_table = 'skills'

    def __str__(self):
        return self.name


class CandidateSkill(models.Model):
    class Level(models.TextChoices):
        BEGINNER     = 'beginner',     'Beginner'
        INTERMEDIATE = 'intermediate', 'Intermediate'
        ADVANCED     = 'advanced',     'Advanced'
        EXPERT       = 'expert',       'Expert'

    candidate        = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name='skills')
    skill            = models.ForeignKey(Skill, on_delete=models.CASCADE)
    level            = models.CharField(max_length=20, choices=Level.choices, default=Level.INTERMEDIATE)
    years_experience = models.PositiveIntegerField(default=0)

    class Meta:
        db_table        = 'candidate_skills'
        unique_together = ('candidate', 'skill')


class WorkExperience(models.Model):
    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate   = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name='experiences')
    title       = models.CharField(max_length=255)
    company     = models.CharField(max_length=255)
    location    = models.CharField(max_length=255, blank=True)
    start_date  = models.DateField()
    end_date    = models.DateField(null=True, blank=True)
    current     = models.BooleanField(default=False)
    description = models.TextField(blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'candidate_experience'
        ordering = ['-start_date']


class Education(models.Model):
    id             = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate      = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name='education')
    school         = models.CharField(max_length=255)
    degree         = models.CharField(max_length=255)
    field_of_study = models.CharField(max_length=255, blank=True)
    start_year     = models.IntegerField()
    end_year       = models.IntegerField(null=True, blank=True)
    description    = models.TextField(blank=True)

    class Meta:
        db_table = 'candidate_education'
        ordering = ['-start_year']


class Project(models.Model):
    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate   = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name='projects')
    name        = models.CharField(max_length=255)
    link        = models.URLField(blank=True)
    description = models.TextField(blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'candidate_projects'


class Certification(models.Model):
    id        = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name='certifications')
    name      = models.CharField(max_length=255)
    issuer    = models.CharField(max_length=255)
    year      = models.IntegerField(null=True, blank=True)

    class Meta:
        db_table = 'candidate_certifications'


class CandidateLanguage(models.Model):
    class Level(models.TextChoices):
        NATIVE       = 'native',       'Native'
        FLUENT       = 'fluent',       'Fluent'
        ADVANCED     = 'advanced',     'Advanced'
        INTERMEDIATE = 'intermediate', 'Intermediate'
        BASIC        = 'basic',        'Basic'

    candidate   = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name='languages')
    language    = models.CharField(max_length=100)
    proficiency = models.CharField(max_length=20, choices=Level.choices)

    class Meta:
        db_table = 'candidate_languages'


class CandidateVideo(models.Model):
    """Self-introduction video uploaded by candidate."""
    class VideoType(models.TextChoices):
        INTRO      = 'intro',      'Self Introduction'
        ASSESSMENT = 'assessment', 'Assessment Response'

    id           = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate    = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name='videos')
    application  = models.ForeignKey(
        'applications.Application', on_delete=models.CASCADE,
        related_name='candidate_videos', null=True, blank=True,
    )
    video_type   = models.CharField(max_length=20, choices=VideoType.choices, default=VideoType.INTRO)
    video_url    = models.URLField()
    duration_sec = models.PositiveIntegerField(default=0)
    transcript   = models.TextField(blank=True)
    ai_score     = models.FloatField(null=True, blank=True)
    ai_feedback  = models.JSONField(default=dict, blank=True)
    reviewed     = models.BooleanField(default=False)
    created_at   = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'candidate_videos'
        ordering = ['-created_at']


# ─────────────────────────────────────────────────────────────────────────────
# Background-check models
# ─────────────────────────────────────────────────────────────────────────────

class CandidateVerification(models.Model):
    """
    Profile-level background-check result.  One row per candidate, shared
    across every application they submit.

    Sub-checks
    ──────────
    Each sub-check (education / employment) stores:
      • status   — current state of that check
      • data_hash — SHA-256 of the serialised profile rows at the time the
                    check last passed.  When the candidate saves/deletes a row
                    the signal re-computes the hash; if it differs the sub-check
                    is flipped back to PENDING, invalidating the cached result.
      • verified_at — timestamp of last successful check
      • notes    — human-readable outcome or error detail

    overall_status is the pessimistic merge of both sub-checks.
    """

    class Status(models.TextChoices):
        PENDING       = 'pending',       'Pending'
        IN_PROGRESS   = 'in_progress',   'In Progress'
        VERIFIED      = 'verified',      'Verified'
        FAILED        = 'failed',        'Failed'
        MANUAL_REVIEW = 'manual_review', 'Manual Review'

    id        = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name='verification',
    )

    # ── Education sub-check ───────────────────────────────────────────────────
    education_status      = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING,
    )
    education_verified_at = models.DateTimeField(null=True, blank=True)
    education_notes       = models.TextField(blank=True)
    # SHA-256 of education rows at time of last successful check
    education_data_hash   = models.CharField(max_length=64, blank=True)

    # ── Employment sub-check ──────────────────────────────────────────────────
    employment_status      = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING,
    )
    employment_verified_at = models.DateTimeField(null=True, blank=True)
    employment_notes       = models.TextField(blank=True)
    employment_data_hash   = models.CharField(max_length=64, blank=True)

    # ── Overall ───────────────────────────────────────────────────────────────
    overall_status  = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True,
    )
    last_checked_at = models.DateTimeField(null=True, blank=True)
    provider_results = models.JSONField(default=dict, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'candidate_verifications'

    def __str__(self):
        return f"Verification({self.candidate.email}) [{self.overall_status}]"

    # ── Convenience properties ────────────────────────────────────────────────

    @property
    def is_fully_verified(self) -> bool:
        return (
            self.education_status  == self.Status.VERIFIED
            and self.employment_status == self.Status.VERIFIED
        )

    @property
    def has_missing_data(self) -> bool:
        profile = getattr(self.candidate, 'candidate_profile', None)
        if not profile:
            return True
        return not profile.education.exists() or not profile.experiences.exists()

    # ── Invalidation helpers (called by signals) ──────────────────────────────

    def invalidate_education(self):
        """Called by signal when any Education row is saved/deleted."""
        self.education_status    = self.Status.PENDING
        self.education_data_hash = ''
        self._sync_overall()
        self.save(update_fields=[
            'education_status', 'education_data_hash', 'overall_status', 'updated_at',
        ])

    def invalidate_employment(self):
        """Called by signal when any WorkExperience row is saved/deleted."""
        self.employment_status    = self.Status.PENDING
        self.employment_data_hash = ''
        self._sync_overall()
        self.save(update_fields=[
            'employment_status', 'employment_data_hash', 'overall_status', 'updated_at',
        ])

    def _sync_overall(self):
        """Derive overall_status from the two sub-check statuses (pessimistic)."""
        statuses = {self.education_status, self.employment_status}
        if self.Status.FAILED in statuses:
            self.overall_status = self.Status.FAILED
        elif self.Status.MANUAL_REVIEW in statuses:
            self.overall_status = self.Status.MANUAL_REVIEW
        elif self.Status.IN_PROGRESS in statuses:
            self.overall_status = self.Status.IN_PROGRESS
        elif self.Status.PENDING in statuses:
            self.overall_status = self.Status.PENDING
        else:
            self.overall_status = self.Status.VERIFIED

    # ── Hash helpers ──────────────────────────────────────────────────────────

    @staticmethod
    def compute_education_hash(profile) -> str:
        rows = list(
            profile.education.order_by('id').values(
                'school', 'degree', 'field_of_study', 'start_year', 'end_year',
            )
        )
        return hashlib.sha256(
            json.dumps(rows, sort_keys=True, default=str).encode()
        ).hexdigest()

    @staticmethod
    def compute_employment_hash(profile) -> str:
        rows = list(
            profile.experiences.order_by('id').values(
                'title', 'company', 'start_date', 'end_date', 'current',
            )
        )
        return hashlib.sha256(
            json.dumps(rows, sort_keys=True, default=str).encode()
        ).hexdigest()


class VerificationCheckLog(models.Model):
    """
    Immutable audit row created every time a sub-check is run or skipped.
    Never delete these rows.
    """

    class CheckType(models.TextChoices):
        EDUCATION  = 'education',  'Education Check'
        EMPLOYMENT = 'employment', 'Employment Check'

    class Result(models.TextChoices):
        PASSED       = 'passed',       'Passed'
        FAILED       = 'failed',       'Failed'
        INCONCLUSIVE = 'inconclusive', 'Inconclusive'
        SKIPPED      = 'skipped',      'Skipped (cached)'

    id           = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    verification = models.ForeignKey(
        CandidateVerification, on_delete=models.CASCADE, related_name='check_logs',
    )
    check_type   = models.CharField(max_length=20, choices=CheckType.choices)
    result       = models.CharField(max_length=20, choices=Result.choices)
    notes        = models.TextField(blank=True)
    # What triggered this run: 'application_gate', 'signal_invalidation',
    # 'candidate_request', 'admin_manual', 'admin_override'
    triggered_by = models.CharField(max_length=40, blank=True)
    application  = models.ForeignKey(
        'applications.Application', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='verification_logs',
    )
    raw_response = models.JSONField(default=dict, blank=True)
    duration_ms  = models.PositiveIntegerField(default=0)
    created_at   = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'candidate_verification_logs'
        ordering = ['-created_at']

    def __str__(self):
        return f"CheckLog[{self.check_type}={self.result}] {self.created_at:%Y-%m-%d}"