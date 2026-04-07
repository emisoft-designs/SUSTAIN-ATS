"""
server/apps/jobs/models.py — Job postings
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model
from django.utils.text import slugify
from django.conf import settings
from pgvector.django import VectorField, HnswIndex
from core.models import BaseModel

User = get_user_model()
EMBEDDING_DIM = getattr(settings, 'EMBEDDING_DIMENSIONS', 384)


class JobPost(BaseModel):

    class JobType(models.TextChoices):
        FULL_TIME  = 'full_time',  'Full Time'
        PART_TIME  = 'part_time',  'Part Time'
        CONTRACT   = 'contract',   'Contract'
        TEMPORARY  = 'temporary',  'Temporary'
        INTERNSHIP = 'internship', 'Internship'

    class ExperienceLevel(models.TextChoices):
        ENTRY     = 'entry',     'Entry'
        MID       = 'mid',       'Mid'
        SENIOR    = 'senior',    'Senior'
        LEAD      = 'lead',      'Lead'
        EXECUTIVE = 'executive', 'Executive'

    recruiter        = models.ForeignKey(User, on_delete=models.CASCADE, related_name='jobs_posted', db_index=True)
    title            = models.CharField(max_length=255, db_index=True)
    description      = models.TextField()
    slug             = models.SlugField(unique=True, max_length=300, blank=True)
    company_name     = models.CharField(max_length=255)
    department       = models.CharField(max_length=120, blank=True)
    location         = models.CharField(max_length=255, blank=True)
    remote           = models.BooleanField(default=False)
    job_type         = models.CharField(max_length=20, choices=JobType.choices, default=JobType.FULL_TIME)
    experience_level = models.CharField(max_length=50, choices=ExperienceLevel.choices, default=ExperienceLevel.MID)
    salary_min       = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    salary_max       = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    currency         = models.CharField(max_length=10, default='EUR')

    responsibilities = models.JSONField(default=list, blank=True)
    requirements     = models.JSONField(default=list, blank=True)
    benefits         = models.JSONField(default=list, blank=True)
    required_skills  = models.JSONField(default=list, blank=True)

    # ── AI ──────────────────────────────────────────────────────────────────
    embedding            = VectorField(dimensions=EMBEDDING_DIM, null=True, blank=True)
    embedding_updated_at = models.DateTimeField(null=True, blank=True)
    ai_summary           = models.TextField(null=True, blank=True)

    deadline           = models.DateTimeField(db_index=True, null=True, blank=True)
    is_active          = models.BooleanField(default=True, db_index=True)
    is_published       = models.BooleanField(default=False)
    applications_count = models.PositiveIntegerField(default=0)

    
    class Meta:
        db_table = 'ats_job_post'
        ordering = ['-created_at']
        indexes  = [
            models.Index(fields=['title']),
            models.Index(fields=['is_active', 'is_published']),
            models.Index(fields=['deadline']),
            HnswIndex(
                name='job_embedding_idx',
                fields=['embedding'],
                m=16,
                ef_construction=64,
                opclasses=['vector_cosine_ops'],
            ),
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.title)
            self.slug = f"{base_slug}-{str(self.id)[:8]}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.title}"