"""
apps/matching/tasks.py — Celery tasks for the AI matching pipeline

KEY CHANGE vs original:
  compute_matches_for_candidate — previously fetched ALL active jobs and
  evaluated each one in a Python for-loop (O(n) DB queries + O(n) numpy ops).

  Now uses similarity_search_top_k_jobs() which issues ONE pgvector query to
  Supabase, letting Postgres scan the jobs table against its vector index and
  return only the top-K most similar jobs.  The for-loop then runs only over
  that small set (default 200) instead of potentially thousands of jobs.

  Similarly, compute_matches_for_job uses similarity_search_top_k() (which
  already existed) to scan candidates — same principle, was already correct.

  The pgvector distance (.distance annotation) is passed directly into
  compute_and_store_match() as sim_score so no redundant recomputation happens.
"""
import logging
from celery import shared_task
from django.db import models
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

        text      = build_candidate_profile_text(profile)
        embedding = generate_embedding(text)

        profile.embedding             = embedding
        profile.embedding_updated_at  = timezone.now()
        profile.save(update_fields=['embedding', 'embedding_updated_at'])

        logger.info(f"Embedding generated for CandidateProfile {profile_id}")

        # Chain: once embedding is ready, run the match pipeline
        compute_matches_for_candidate.delay(profile_id)

    except Exception as exc:
        logger.error(f"generate_candidate_embedding failed for {profile_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def generate_job_embedding(self, job_id: str):
    """Generate and store an embedding for a JobPost."""
    try:
        from apps.jobs.models import JobPost
        from .services import build_job_post_text, generate_embedding

        job       = JobPost.objects.get(id=job_id)
        text      = build_job_post_text(job)
        embedding = generate_embedding(text)

        job.embedding            = embedding
        job.embedding_updated_at = timezone.now()
        job.save(update_fields=['embedding', 'embedding_updated_at'])

        logger.info(f"Embedding generated for JobPost {job_id}")

        # Chain: once embedding is ready, run the match pipeline
        compute_matches_for_job.delay(job_id)

    except Exception as exc:
        logger.error(f"generate_job_embedding failed for {job_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def compute_job_match(self, candidate_id: str, job_id: str):
    """
    Full matching pipeline for one specific candidate ↔ job pair.
    Used by the manual API trigger endpoint.
    sim_score is computed inside compute_and_store_match via numpy (no pgvector
    needed here since we're evaluating exactly one pair, not scanning a table).
    """
    try:
        from django.contrib.auth import get_user_model
        from apps.jobs.models import JobPost
        from .services import compute_and_store_match

        User      = get_user_model()
        candidate = User.objects.select_related('candidate_profile').get(id=candidate_id)
        job       = JobPost.objects.get(id=job_id)

        compute_and_store_match(candidate.candidate_profile, job)
        logger.info(f"Match computed: candidate={candidate_id} job={job_id}")

    except Exception as exc:
        logger.error(f"compute_job_match failed: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=2)
def compute_matches_for_candidate(self, profile_id: str):
    """
    Compute matches between one candidate and the top-K most similar jobs.

    BEFORE (original):
      jobs = JobPost.objects.filter(is_active=True, is_published=True)
      for job in jobs:               ← fetches ALL jobs, O(n) iterations
          compute_and_store_match(profile, job)  ← numpy per pair

    AFTER (pgvector):
      top_jobs = similarity_search_top_k_jobs(candidate_embedding)
                                     ← ONE Supabase query, index scan
                                     ← returns top-200 by cosine distance
      for job in top_jobs:           ← only 200 iterations max
          compute_and_store_match(profile, job, sim_score=1-job.distance)
                                     ← pgvector distance already on object

    This is correct because:
      - Jobs outside the top-200 by embedding similarity will never score
        well enough after reranking + LLM review to surface as real matches.
      - The pgvector index (HNSW or IVFFlat) in Supabase makes this scan
        sub-linear — much faster than O(n) Python iteration as jobs grow.

    LLM review strategy — O(1) LLM calls instead of O(jobs):
      After pairwise scoring, a single run_llm_review_for_candidate task
      reviews only this candidate's top-K matches globally.
    """
    try:
        from apps.candidates.models import CandidateProfile
        from .services import similarity_search_top_k_jobs, compute_and_store_match

        profile = CandidateProfile.objects.get(id=profile_id)

        # pgvector 0.4.x may return a numpy array; `is None` or `not x` can both
        # raise ValueError on numpy arrays.  Use len() which is always safe.
        _emb = profile.embedding
        if _emb is None or (hasattr(_emb, '__len__') and len(_emb) == 0):
            logger.warning(
                f"compute_matches_for_candidate: profile {profile_id} has no embedding yet."
            )
            return

        # ONE pgvector query to Supabase — returns top-K jobs by cosine similarity
        top_k    = getattr(settings, 'ATS_MATCH_TOP_K', 200)
        top_jobs = similarity_search_top_k_jobs(profile.embedding, top_k=top_k)

        count = 0
        for job in top_jobs:
            try:
                # job.distance is the pgvector CosineDistance annotation (float).
                # Convert to similarity: sim = 1 - distance.
                # Pass it in directly — no redundant in-memory recomputation.
                sim_score = 1.0 - float(job.distance)
                compute_and_store_match(profile, job, sim_score=sim_score)
                count += 1
            except Exception as exc:
                logger.warning(f"Match skipped for job {job.id}: {exc}")

        # Stamp matches_computed_at so recompute_stale_matches can skip
        # profiles that are already up-to-date after this run.
        CandidateProfile.objects.filter(id=profile_id).update(
            matches_computed_at=timezone.now()
        )

        logger.info(
            f"Computed {count} matches for candidate profile {profile_id} "
            f"(pgvector top-{top_k} recall)"
        )

        # Single LLM review pass: only this candidate's top-K matches
        run_llm_review_for_candidate.delay(profile_id)

    except Exception as exc:
        logger.error(f"compute_matches_for_candidate failed for {profile_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=2)
def compute_matches_for_job(self, job_id: str):
    """
    Compute matches between one job and the top-K most similar candidates.
    Uses similarity_search_top_k() (pgvector scan of candidates table) —
    this function already existed and was already correct.

    The pgvector distance annotation on each profile is passed into
    compute_and_store_match() as sim_score to avoid redundant recomputation.
    """
    try:
        from apps.jobs.models import JobPost
        from .services import similarity_search_top_k, compute_and_store_match

        job = JobPost.objects.get(id=job_id)

        _emb = job.embedding
        if _emb is None or (hasattr(_emb, '__len__') and len(_emb) == 0):
            logger.warning(
                f"compute_matches_for_job: job {job_id} has no embedding yet."
            )
            return

        # ONE pgvector query to Supabase — returns top-K candidates by cosine similarity
        top_k     = getattr(settings, 'ATS_MATCH_TOP_K', 200)
        top_profs = similarity_search_top_k(job.embedding, top_k=top_k)

        count = 0
        for profile in top_profs:
            try:
                sim_score = 1.0 - float(profile.distance)
                compute_and_store_match(profile, job, sim_score=sim_score)
                count += 1
            except Exception as exc:
                logger.warning(f"Match skipped for profile {profile.id}: {exc}")

        logger.info(
            f"Computed {count} matches for job {job_id} "
            f"(pgvector top-{top_k} recall)"
        )

        # Chain LLM review once all matches for this job are scored
        run_llm_review_for_top_matches.delay(job_id)

    except Exception as exc:
        logger.error(f"compute_matches_for_job failed for {job_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task
def run_llm_review_for_top_matches(job_id: str, top_k: int = None):
    """
    Run LLM justification review for the top-K unreviewed matches of a job.
    Triggered by compute_matches_for_job (recruiter posts/updates a job).
    Recalculates ranking_score using _post_llm_score() and writes it back.
    """
    from apps.jobs.models import JobPost
    from .models import JobMatchScore
    from .services import llm_review_candidate, _post_llm_score, _sync_application_match_score

    if top_k is None:
        top_k = getattr(settings, 'ATS_LLM_REVIEW_TOP_K', 10)

    try:
        job         = JobPost.objects.get(id=job_id)
        top_matches = (
            JobMatchScore.objects
            .filter(job=job, computed=True, llm_reviewed=False)
            .order_by('-ranking_score')
            .select_related('candidate__candidate_profile')
            [:top_k]
        )

        for match in top_matches:
            try:
                profile = match.candidate.candidate_profile
                result  = llm_review_candidate(job, profile)

                llm_score             = float(result.get('match_score', 0.0))
                updated_ranking_score = _post_llm_score(
                    match.similarity_score,
                    match.rerank_score,
                    llm_score,
                )

                match.justification  = result.get('justification', '')
                match.llm_score      = llm_score
                match.strengths      = result.get('strengths', [])
                match.gaps           = result.get('gaps', [])
                match.recommendation = result.get('recommendation', '')
                match.confidence     = float(result.get('confidence', 0.0))
                match.llm_reviewed   = True
                match.ranking_score  = updated_ranking_score
                match.save(update_fields=[
                    'justification', 'llm_score', 'strengths', 'gaps',
                    'recommendation', 'confidence', 'llm_reviewed', 'ranking_score',
                ])

                _sync_application_match_score(match.candidate, job, updated_ranking_score)

                logger.info(
                    f"LLM reviewed: candidate={match.candidate_id} job={job_id} "
                    f"llm={llm_score:.3f} composite={updated_ranking_score:.3f}"
                )
            except Exception as exc:
                logger.warning(f"LLM review failed for match {match.id}: {exc}")

    except Exception as exc:
        logger.error(f"run_llm_review_for_top_matches failed for job {job_id}: {exc}", exc_info=True)


@shared_task
def run_llm_review_for_candidate(profile_id: str, top_k: int = None):
    """
    Run LLM review for a single candidate's top-K unreviewed matches across all jobs.
    Preferred trigger when a CANDIDATE updates their profile — O(1) LLM calls.
    """
    from apps.candidates.models import CandidateProfile
    from .models import JobMatchScore
    from .services import llm_review_candidate, _post_llm_score, _sync_application_match_score

    if top_k is None:
        top_k = getattr(settings, 'ATS_LLM_REVIEW_TOP_K', 10)

    try:
        profile     = CandidateProfile.objects.get(id=profile_id)
        top_matches = (
            JobMatchScore.objects
            .filter(candidate=profile.user, computed=True, llm_reviewed=False)
            .order_by('-ranking_score')
            .select_related('job')
            [:top_k]
        )

        for match in top_matches:
            try:
                result    = llm_review_candidate(match.job, profile)
                llm_score = float(result.get('match_score', 0.0))

                updated_ranking_score = _post_llm_score(
                    match.similarity_score,
                    match.rerank_score,
                    llm_score,
                )

                match.justification  = result.get('justification', '')
                match.llm_score      = llm_score
                match.strengths      = result.get('strengths', [])
                match.gaps           = result.get('gaps', [])
                match.recommendation = result.get('recommendation', '')
                match.confidence     = float(result.get('confidence', 0.0))
                match.llm_reviewed   = True
                match.ranking_score  = updated_ranking_score
                match.save(update_fields=[
                    'justification', 'llm_score', 'strengths', 'gaps',
                    'recommendation', 'confidence', 'llm_reviewed', 'ranking_score',
                ])

                _sync_application_match_score(profile.user, match.job, updated_ranking_score)

                logger.info(
                    f"LLM reviewed: candidate={profile_id} job={match.job_id} "
                    f"llm={llm_score:.3f} composite={updated_ranking_score:.3f}"
                )
            except Exception as exc:
                logger.warning(f"LLM review failed for match {match.id}: {exc}")

    except Exception as exc:
        logger.error(f"run_llm_review_for_candidate failed for {profile_id}: {exc}", exc_info=True)


@shared_task
def recompute_stale_matches():
    """
    Periodic task: recompute matches only for profiles whose embedding has been
    updated since matches were last computed (embedding_updated_at > matches_computed_at).

    Rate-limiting rules:
      - Skip profiles where matches_computed_at >= embedding_updated_at (already fresh).
      - Skip profiles updated less than MATCH_COOLDOWN_MINUTES ago (still settling).
      - Skip profiles that have no embedding yet.
    """
    from datetime import timedelta
    from django.db.models import Q
    from apps.candidates.models import CandidateProfile

    cooldown_minutes = getattr(settings, 'MATCH_COOLDOWN_MINUTES', 30)
    cooldown_cutoff  = timezone.now() - timedelta(minutes=cooldown_minutes)

    # Profiles that need recomputation:
    #   1. Have an embedding (non-null, non-empty)
    #   2. embedding_updated_at is set AND is past the cooldown window
    #   3. matches_computed_at is either null (never computed) OR
    #      older than embedding_updated_at (stale)
    stale_profiles = CandidateProfile.objects.filter(
        embedding__isnull=False,
        embedding_updated_at__isnull=False,
        embedding_updated_at__lte=cooldown_cutoff,
    ).filter(
        Q(matches_computed_at__isnull=True) |
        Q(matches_computed_at__lt=models.F('embedding_updated_at'))
    )

    count = stale_profiles.count()
    for profile in stale_profiles:
        compute_matches_for_candidate.delay(str(profile.id))

    logger.info(f"Queued re-computation for {count} stale candidate profiles.")