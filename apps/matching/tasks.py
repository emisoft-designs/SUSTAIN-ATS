"""
apps/matching/tasks.py — Celery tasks for the AI matching pipeline
"""
import logging
from celery import shared_task
from django.utils import timezone
from django.conf import settings

logger = logging.getLogger('apps.matching')


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def generate_candidate_embedding(self, profile_id: str):
    """Generate and store an embedding for a CandidateProfile."""
    try:
        from apps.candidates.models import CandidateProfile
        from .services import build_candidate_profile_text, generate_embedding

        profile = CandidateProfile.objects.prefetch_related(
            'skills__skill', 'experiences', 'education',
            'projects', 'certifications', 'languages',
        ).get(id=profile_id)

        text = build_candidate_profile_text(profile)
        embedding = generate_embedding(text)

        profile.embedding = embedding
        profile.embedding_updated_at = timezone.now()
        profile.save(update_fields=['embedding', 'embedding_updated_at'])

        logger.info(f"Embedding generated for CandidateProfile {profile_id}")
    except Exception as exc:
        logger.error(f"generate_candidate_embedding failed for {profile_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def generate_job_embedding(self, job_id: str):
    """Generate and store an embedding for a JobPost."""
    try:
        from apps.jobs.models import JobPost
        from .services import build_job_post_text, generate_embedding

        job = JobPost.objects.get(id=job_id)
        text = build_job_post_text(job)
        embedding = generate_embedding(text)

        job.embedding = embedding
        job.embedding_updated_at = timezone.now()
        job.save(update_fields=['embedding', 'embedding_updated_at'])

        logger.info(f"Embedding generated for JobPost {job_id}")
    except Exception as exc:
        logger.error(f"generate_job_embedding failed for {job_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def compute_job_match(self, candidate_id: str, job_id: str):
    """
    Full matching pipeline for one candidate ↔ job pair.
    """
    try:
        from django.contrib.auth import get_user_model
        from apps.jobs.models import JobPost
        from .services import compute_and_store_match

        User = get_user_model()
        candidate = User.objects.select_related('candidate_profile').get(id=candidate_id)
        job = JobPost.objects.get(id=job_id)
        profile = candidate.candidate_profile

        compute_and_store_match(profile, job)
        logger.info(f"Match computed: candidate={candidate_id} job={job_id}")
    except Exception as exc:
        logger.error(f"compute_job_match failed: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=2)
def compute_matches_for_candidate(self, profile_id: str):
    """
    Compute matches between one candidate and ALL active jobs.
    Triggered when a candidate updates their profile.
    """
    try:
        from apps.candidates.models import CandidateProfile
        from apps.jobs.models import JobPost
        from .services import compute_and_store_match

        profile = CandidateProfile.objects.get(id=profile_id)
        jobs = JobPost.objects.filter(is_active=True, is_published=True).exclude(embedding__isnull=True)
        count = 0
        for job in jobs:
            try:
                compute_and_store_match(profile, job)
                count += 1
            except Exception as exc:
                logger.warning(f"Match skipped for job {job.id}: {exc}")

        logger.info(f"Computed {count} matches for candidate profile {profile_id}")
    except Exception as exc:
        logger.error(f"compute_matches_for_candidate failed for {profile_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=2)
def compute_matches_for_job(self, job_id: str):
    """
    Compute matches between one job and ALL candidates with embeddings.
    Triggered when a recruiter posts/updates a job.
    """
    try:
        from apps.jobs.models import JobPost
        from apps.candidates.models import CandidateProfile
        from .services import compute_and_store_match

        job = JobPost.objects.get(id=job_id)
        profiles = CandidateProfile.objects.exclude(embedding__isnull=True).select_related('user')
        count = 0
        for profile in profiles:
            try:
                compute_and_store_match(profile, job)
                count += 1
            except Exception as exc:
                logger.warning(f"Match skipped for profile {profile.id}: {exc}")

        logger.info(f"Computed {count} matches for job {job_id}")
    except Exception as exc:
        logger.error(f"compute_matches_for_job failed for {job_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task
def run_llm_review_for_top_matches(job_id: str, top_k: int = None):
    """
    Run LLM justification review for the top-K matches of a job.
    Called after reranking is complete.
    """
    from apps.jobs.models import JobPost
    from .models import JobMatchScore
    from .services import llm_review_candidate

    if top_k is None:
        top_k = getattr(settings, 'ATS_LLM_REVIEW_TOP_K', 10)

    try:
        job = JobPost.objects.get(id=job_id)
        top_matches = (
            JobMatchScore.objects
            .filter(job=job, computed=True, llm_reviewed=False)
            .order_by('-ranking_score')
            .select_related('candidate__candidate_profile')[:top_k]
        )

        for match in top_matches:
            try:
                profile = match.candidate.candidate_profile
                result = llm_review_candidate(job, profile)
                match.justification  = result.get('justification', '')
                match.strengths      = result.get('strengths', [])
                match.gaps           = result.get('gaps', [])
                match.recommendation = result.get('recommendation', '')
                match.confidence     = result.get('confidence', 0.0)
                match.llm_reviewed   = True
                match.save(update_fields=[
                    'justification', 'strengths', 'gaps',
                    'recommendation', 'confidence', 'llm_reviewed',
                ])
                logger.info(f"LLM reviewed match: candidate={match.candidate_id} job={job_id}")
            except Exception as exc:
                logger.warning(f"LLM review failed for match {match.id}: {exc}")
    except Exception as exc:
        logger.error(f"run_llm_review_for_top_matches failed for job {job_id}: {exc}", exc_info=True)


@shared_task
def recompute_stale_matches():
    """
    Periodic task: recompute matches where embedding was updated since last match computation.
    """
    from django.utils import timezone
    from datetime import timedelta
    from apps.candidates.models import CandidateProfile
    from .models import JobMatchScore

    stale_hours = getattr(settings, 'MATCH_STALE_HOURS', 24)
    cutoff = timezone.now() - timedelta(hours=stale_hours)

    stale_profiles = CandidateProfile.objects.filter(
        embedding_updated_at__gte=cutoff
    )

    for profile in stale_profiles:
        compute_matches_for_candidate.delay(str(profile.id))

    logger.info(f"Queued re-computation for {stale_profiles.count()} stale candidate profiles.")