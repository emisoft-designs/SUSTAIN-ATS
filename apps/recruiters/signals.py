# server/apps/recruiters/signals.py

from django.db.models.signals import post_save
from django.dispatch import receiver
from django.contrib.auth import get_user_model

from .models import RecruiterProfile, Company

User = get_user_model()


@receiver(post_save, sender=User)
def create_recruiter_profile(sender, instance, created, **kwargs):

    if created and hasattr(instance, "is_recruiter") and instance.is_recruiter:

        company, _ = Company.objects.get_or_create(
            name="Default Company"
        )

        RecruiterProfile.objects.create(
            user=instance,
            company=company
        )