"""
server/apps/onboarding/models.py — Post-hire onboarding: visa, flights, documentation
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class OnboardingProcess(models.Model):
    class Status(models.TextChoices):
        NOT_STARTED = 'not_started', 'Not Started'
        IN_PROGRESS = 'in_progress', 'In Progress'
        COMPLETED   = 'completed',   'Completed'

    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    application = models.OneToOneField(
        'applications.Application', on_delete=models.CASCADE, related_name='onboarding'
    )
    status      = models.CharField(max_length=20, choices=Status.choices, default=Status.NOT_STARTED)
    start_date  = models.DateField(null=True, blank=True)
    notes       = models.TextField(blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)
    updated_at  = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'onboarding_processes'


class OnboardingTask(models.Model):
    class Category(models.TextChoices):
        VISA          = 'visa',          'Visa & Immigration'
        TRAVEL        = 'travel',        'Flight & Accommodation'
        DOCUMENTATION = 'documentation', 'Documentation'
        IT_SETUP      = 'it_setup',      'IT Setup'
        ORIENTATION   = 'orientation',   'Orientation'
        OTHER         = 'other',         'Other'

    class Status(models.TextChoices):
        PENDING     = 'pending',    'Pending'
        IN_PROGRESS = 'in_progress','In Progress'
        COMPLETED   = 'completed',  'Completed'
        BLOCKED     = 'blocked',    'Blocked'

    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    process     = models.ForeignKey(OnboardingProcess, on_delete=models.CASCADE, related_name='tasks')
    title       = models.CharField(max_length=255)
    priority    = models.IntegerField(blank=True)
    description = models.TextField(blank=True)
    category    = models.CharField(max_length=30, choices=Category.choices, default=Category.OTHER)
    status      = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    assigned_to = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    due_date    = models.DateField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'onboarding_tasks'
        ordering = ['due_date', 'created_at']