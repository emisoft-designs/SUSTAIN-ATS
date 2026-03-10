"""
server/apps/recruiters/models.py — Recruiter profiles, companies, hiring teams
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class Company(models.Model):
    id           = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name         = models.CharField(max_length=255)
    website      = models.URLField(blank=True)
    description  = models.TextField(blank=True)
    industry     = models.CharField(max_length=200, blank=True)
    company_size = models.CharField(max_length=50, blank=True)
    location     = models.CharField(max_length=255, blank=True)
    logo_url     = models.URLField(blank=True)
    created_at   = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'companies'
        verbose_name_plural = 'Companies'

    def __str__(self):
        return self.name


class RecruiterProfile(models.Model):
    id         = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user       = models.OneToOneField(User, on_delete=models.CASCADE, related_name='recruiter_profile')
    company    = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='recruiters')
    title      = models.CharField(max_length=255, blank=True)
    phone      = models.CharField(max_length=30, blank=True)
    linkedin   = models.URLField(blank=True)
    avatar     = models.URLField(blank=True)
    is_admin   = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'recruiter_profiles'

    def __str__(self):
        return f"{self.user} ({self.company.name})"


class HiringTeam(models.Model):
    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company     = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='teams')
    name        = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'hiring_teams'

    def __str__(self):
        return self.name


class HiringTeamMember(models.Model):
    class Role(models.TextChoices):
        LEAD      = 'lead',      'Lead Recruiter'
        RECRUITER = 'recruiter', 'Recruiter'
        VIEWER    = 'viewer',    'Viewer'

    team      = models.ForeignKey(HiringTeam, on_delete=models.CASCADE, related_name='members')
    recruiter = models.ForeignKey(RecruiterProfile, on_delete=models.CASCADE)
    role      = models.CharField(max_length=50, choices=Role.choices, default=Role.RECRUITER)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table        = 'hiring_team_members'
        unique_together = ('team', 'recruiter')