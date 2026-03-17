"""
apps/candidates/signals.py
"""
import logging

from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver

from .models import (
    CandidateProfile, Education, WorkExperience,
    CandidateSkill, Certification, CandidateLanguage, Project,
)

logger = logging.getLogger('apps.candidates')


# ─── Profile embedding ────────────────────────────────────────────────────────

@receiver(post_save, sender=CandidateProfile)
def trigger_candidate_embedding(sender, instance, created, **kwargs):
    """
    Re-generate vector embedding whenever the profile is saved.
    GUARD: Skip if only embedding-internal fields were updated to prevent
    the infinite loop: embedding task saves profile → signal fires → re-queue.
    """
    # try:
    #     from apps.matching.tasks import generate_candidate_embedding
    #     generate_candidate_embedding.delay(str(instance.id))
    #     verb = 'New' if created else 'Updated'
    #     logger.info(f"[Signal] {verb} CandidateProfile {instance.id} — embedding queued.")
    # except Exception as exc:
    #     logger.error(
    #         f"[Signal] Failed to queue embedding for CandidateProfile {instance.id}: {exc}"
    #     )

    # Fields updated by the embedding task itself — do not re-trigger
    EMBEDDING_INTERNAL_FIELDS = frozenset({'embedding_updated_at', 'updated_at'})

    update_fields = kwargs.get('update_fields')
    if update_fields and set(update_fields).issubset(EMBEDDING_INTERNAL_FIELDS):
        return # Embedding task's own save — skip to break the loop
    
    try:
        from apps.matching.tasks import generate_candidate_embedding
        generate_candidate_embedding.delay(str(instance.id))
        verb = 'New' if created else 'Updated'
        logger.info(f"[Signal] {verb} CandidateProfile {instance.id} — embedding queued.")
    except Exception as exc:
        logger.error(
            f"[Signal] Failed to queue embedding for CandidateProfile {instance.id}: {exc}"
        )

# ─── Helpers ──────────────────────────────────────────────────────────────────

def _get_or_init_verification(user):
    """Return the CandidateVerification for this user, creating it if absent."""
    from .models import CandidateVerification
    verification, created = CandidateVerification.objects.get_or_create(candidate=user)
    if created:
        logger.debug(f"[Signal] Created CandidateVerification for user {user.id}")
    return verification


def _hashes_differ(verification, profile, sub: str) -> bool:
    """
    Return True when the current profile data hash differs from the hash
    stored in the verification record, meaning the cached check is stale.
    """
    from .models import CandidateVerification
    if sub == 'education':
        return (
            CandidateVerification.compute_education_hash(profile)
            != verification.education_data_hash
        )
    return (
        CandidateVerification.compute_employment_hash(profile)
        != verification.employment_data_hash
    )


# ─── Education signals ────────────────────────────────────────────────────────

@receiver(post_save, sender=Education)
def on_education_saved(sender, instance, created, **kwargs):
    """
    Invalidate the education sub-check whenever an Education row is
    created or updated, but only if the data actually changed (hash differs).
    GUARD: Skip bulk operations (update_fields covering only non-verification fields).
    """
    # Only proceed if fields relevant to verification may have changed
    VERIFICATION_FIELDS = frozenset({'school', 'degree', 'field_of_study', 'start_year', 'end_year'})
    update_fields = kwargs.get('update_fields')
    
    if update_fields and not set(update_fields).intersection(VERIFICATION_FIELDS):
        return
    
    profile      = instance.candidate          # CandidateProfile FK
    user         = profile.user
    verification = _get_or_init_verification(user)

    if _hashes_differ(verification, profile, 'education'):
        prev = verification.education_status
        verification.invalidate_education()
        logger.info(
            f"[Signal] Education {'added' if created else 'updated'} for user {user.id} "
            f"— education_status: {prev} → PENDING"
        )


@receiver(post_delete, sender=Education)
def on_education_deleted(sender, instance, **kwargs):
    """Deleting an Education row always invalidates the education check."""
    profile      = instance.candidate
    user         = profile.user
    verification = _get_or_init_verification(user)
    prev = verification.education_status
    verification.invalidate_education()
    logger.info(
        f"[Signal] Education deleted for user {user.id} "
        f"— education_status: {prev} → PENDING"
    )


# ─── Work-experience signals ──────────────────────────────────────────────────

@receiver(post_save, sender=WorkExperience)
def on_experience_saved(sender, instance, created, **kwargs):
    """
    Invalidate the employment sub-check whenever a WorkExperience row is
    created or updated, but only if the data actually changed.
    GUARD: Skip bulk operations (update_fields covering only non-verification fields).
    """
    # Only proceed if fields relevant to verification may have changed
    VERIFICATION_FIELDS = frozenset({'company', 'title', 'start_date', 'end_date', 'current'})
    update_fields = kwargs.get('update_fields')

    if update_fields and not set(update_fields).intersection(VERIFICATION_FIELDS):
        return
    
    profile      = instance.candidate # CandidateProfile FK\n
    user         = profile.user
    verification = _get_or_init_verification(user)

    if _hashes_differ(verification, profile, 'employment'):
        prev = verification.employment_status
        verification.invalidate_employment()
        logger.info(
            f"[Signal] WorkExperience {'added' if created else 'updated'} for user {user.id} "
            f"— employment_status: {prev} → PENDING"
        )


@receiver(post_delete, sender=WorkExperience)
def on_experience_deleted(sender, instance, **kwargs):
    """Deleting a WorkExperience row always invalidates the employment check."""
    profile      = instance.candidate
    user         = profile.user
    verification = _get_or_init_verification(user)
    prev = verification.employment_status
    verification.invalidate_employment()
    logger.info(
        f"[Signal] WorkExperience deleted for user {user.id} "
        f"— employment_status: {prev} → PENDING"
    )


# ─── Sub-profile signals (skills, certifications, languages, projects) ────────
# Any change to these models must re-queue the candidate embedding so that
# the AI matching pipeline stays current.

def _queue_embedding(profile):
    """Helper: schedule a re-embedding for the owning CandidateProfile."""
    try:
        from apps.matching.tasks import generate_candidate_embedding
        generate_candidate_embedding.delay(str(profile.id))
        logger.debug(f"[Signal] Re-embedding queued for CandidateProfile {profile.id}")
    except Exception as exc:
        logger.error(f"[Signal] Failed to queue embedding for profile {profile.id}: {exc}")


@receiver(post_save, sender=CandidateSkill)
def on_skill_changed(sender, instance, **kwargs):
    _queue_embedding(instance.candidate)


@receiver(post_delete, sender=CandidateSkill)
def on_skill_deleted(sender, instance, **kwargs):
    _queue_embedding(instance.candidate)


@receiver(post_save, sender=Certification)
def on_certification_changed(sender, instance, **kwargs):
    _queue_embedding(instance.candidate)


@receiver(post_delete, sender=Certification)
def on_certification_deleted(sender, instance, **kwargs):
    _queue_embedding(instance.candidate)


@receiver(post_save, sender=CandidateLanguage)
def on_language_changed(sender, instance, **kwargs):
    _queue_embedding(instance.candidate)


@receiver(post_delete, sender=CandidateLanguage)
def on_language_deleted(sender, instance, **kwargs):
    _queue_embedding(instance.candidate)


@receiver(post_save, sender=Project)
def on_project_changed(sender, instance, **kwargs):
    _queue_embedding(instance.candidate)


@receiver(post_delete, sender=Project)
def on_project_deleted(sender, instance, **kwargs):
    _queue_embedding(instance.candidate)