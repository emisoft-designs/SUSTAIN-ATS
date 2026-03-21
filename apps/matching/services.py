"""
apps/matching/services.py — Full AI matching pipeline:
  1. Text embedding (sentence-transformers)
  2. pgvector cosine similarity → top-K recall  (Supabase/Postgres does the scan)
  3. Cross-encoder reranking
  4. LLM justification + recommendation

ARCHITECTURE — when to use pgvector vs numpy:
─────────────────────────────────────────────
  pgvector (DB-side, CosineDistance annotated onto a queryset):
    ✓ Bulk recall — "find the top-200 most similar rows in a table"
    ✓ This is what pgvector is built for; it uses an HNSW/IVFFlat index
      in Supabase so the scan is sub-linear even with millions of rows.
    ✗ Cannot be cast to float() directly — it is a Django ORM expression
      that only resolves when the queryset is evaluated by the DB engine.

  numpy cosine_similarity() — Python, in-memory:
    ✓ Single pair evaluation — "how similar are these two specific vectors
      that I already have in Python memory?"
    ✓ No DB round-trip; avoids sending vectors back over the wire.
    ✗ Not suitable for scanning a large table (that is pgvector's job).

  Rule of thumb:
    Table scan (1 vector vs N rows) → pgvector + annotate()
    Point evaluation (1 vector vs 1 vector, both in memory) → numpy

PIPELINE OVERVIEW:
──────────────────
  Candidate updates profile
    → generate_candidate_embedding  (Celery, sentence-transformers)
    → embedding stored in Supabase (pgvector column on CandidateProfile)
    → compute_matches_for_candidate (Celery)
         → similarity_search_top_k_jobs()   ← pgvector scan of jobs table
         → rerank top-K with cross-encoder
         → store JobMatchScore rows
         → run_llm_review_for_candidate()   ← LLM reviews top-K only

  Recruiter posts / updates a job
    → generate_job_embedding  (Celery)
    → embedding stored in Supabase (pgvector column on JobPost)
    → compute_matches_for_job (Celery)
         → similarity_search_top_k()        ← pgvector scan of candidates table
         → rerank top-K with cross-encoder
         → store JobMatchScore rows
         → run_llm_review_for_top_matches() ← LLM reviews top-K only
"""
import logging
import math
import numpy as np
from django.utils import timezone
from django.conf import settings
from core.exceptions import EmbeddingGenerationError

logger = logging.getLogger('apps.matching')


# ── Lazy-load heavy models ────────────────────────────────────────────────────

def _get_embedding_model():
    try:
        from sentence_transformers import SentenceTransformer
        model_name = getattr(settings, 'EMBEDDING_MODEL', 'all-MiniLM-L6-v2')
        return SentenceTransformer(model_name)
    except Exception as exc:
        logger.error(f"Failed to load embedding model: {exc}")
        raise EmbeddingGenerationError(f"Embedding model unavailable: {exc}")


def _get_reranker():
    try:
        from sentence_transformers import CrossEncoder
        return CrossEncoder('cross-encoder/ms-marco-MiniLM-L-6-v2')
    except Exception as exc:
        logger.warning(f"Reranker unavailable: {exc}")
        return None


# ── Text builders ─────────────────────────────────────────────────────────────

def build_job_post_text(job) -> str:
    parts = [job.title]
    if job.description:
        parts.append(job.description)
    if job.required_skills:
        parts.append(f"Required Skills: {', '.join(job.required_skills)}")
    if job.requirements:
        parts.append(f"Requirements: {', '.join(job.requirements)}")
    if job.responsibilities:
        parts.append(f"Responsibilities: {', '.join(job.responsibilities)}")
    if job.company_name:
        parts.append(f"Company: {job.company_name}")
    if job.location:
        parts.append(f"Location: {job.location}")
    return "\n\n".join(parts).strip()


def build_candidate_profile_text(profile) -> str:
    parts = []
    if profile.headline:
        parts.append(profile.headline)
    if profile.bio:
        parts.append(profile.bio)
    if profile.location:
        parts.append(f"Location: {profile.location}")

    skill_texts = [
        f"{s.skill.name} ({s.level}, {s.years_experience} yrs)"
        for s in profile.skills.select_related('skill').all()
    ]
    if skill_texts:
        parts.append("Skills: " + ", ".join(skill_texts))

    exp_texts = [
        f"{e.title} at {e.company} ({e.location}): {e.description[:200]}"
        for e in profile.experiences.all()
    ]
    if exp_texts:
        parts.append("Experience: " + " | ".join(exp_texts))

    edu_texts = [
        f"{e.degree} in {e.field_of_study} from {e.school}"
        for e in profile.education.all()
    ]
    if edu_texts:
        parts.append("Education: " + " | ".join(edu_texts))

    cert_texts = [
        f"{c.name} ({c.issuer} {c.year or ''})"
        for c in profile.certifications.all()
    ]
    if cert_texts:
        parts.append("Certifications: " + ", ".join(cert_texts))

    lang_texts = [
        f"{l.language} ({l.proficiency})"
        for l in profile.languages.all()
    ]
    if lang_texts:
        parts.append("Languages: " + ", ".join(lang_texts))

    return "\n\n".join(parts).strip()


# ── Core embedding ────────────────────────────────────────────────────────────

def generate_embedding(text: str) -> list:
    """Generate a normalised vector embedding for the given text."""
    if not text:
        raise EmbeddingGenerationError("Cannot embed empty text.")
    try:
        model     = _get_embedding_model()
        embedding = model.encode(text, normalize_embeddings=True)
        return embedding.tolist()
    except Exception as exc:
        logger.error(f"Embedding generation failed: {exc}", exc_info=True)
        raise EmbeddingGenerationError(str(exc))


# ── In-memory similarity (single pair) ───────────────────────────────────────

def cosine_similarity(vec_a: list, vec_b: list) -> float:
    """
    Compute cosine similarity between two vectors already held in Python memory.

    Use this only for single-pair evaluation inside compute_and_store_match()
    where both vectors are already available as Python lists.

    Do NOT use this to scan a table — use the pgvector queryset helpers below
    for that; they push the computation into Postgres where it runs against
    an index.

    Both embeddings are L2-normalised (normalize_embeddings=True), so the dot
    product equals cosine similarity, but the full formula is used for safety
    in case a stored vector was generated without normalisation.

    Returns a value in [0.0, 1.0].
    """
    a      = np.array(vec_a, dtype=np.float32)
    b      = np.array(vec_b, dtype=np.float32)
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return float(np.dot(a, b) / (norm_a * norm_b))


# ── pgvector bulk recall (DB-side, uses Supabase HNSW/IVFFlat index) ─────────

def similarity_search_top_k(job_embedding: list, top_k: int = None):
    """
    Given a job embedding, find the top-K most similar CandidateProfiles.

    Uses pgvector's CosineDistance annotated onto the queryset so Postgres
    (Supabase) evaluates the vector scan against its index.  Each result has
    a `.distance` attribute (float, 0 = identical, 2 = opposite) populated
    by the annotation — safe to read as a plain Python float.

    Called by: compute_matches_for_job  (recruiter posts a job → scan candidates)
    """
    from pgvector.django import CosineDistance
    from apps.candidates.models import CandidateProfile

    if top_k is None:
        top_k = getattr(settings, 'ATS_MATCH_TOP_K', 200)

    return (
        CandidateProfile.objects
        .exclude(embedding__isnull=True)
        .annotate(distance=CosineDistance('embedding', job_embedding))
        .order_by('distance')
        [:top_k]
    )


def similarity_search_top_k_jobs(candidate_embedding: list, top_k: int = None):
    """
    Given a candidate embedding, find the top-K most similar JobPosts.

    Mirror of similarity_search_top_k() but scans the jobs table instead.
    Replaces the previous O(n) Python loop in compute_matches_for_candidate()
    where every active job was fetched and evaluated one-by-one in Python.

    With pgvector this becomes a single indexed DB query regardless of how
    many active jobs exist — sub-linear at scale.

    Each result has a `.distance` attribute (float) populated by the annotation.

    Called by: compute_matches_for_candidate  (candidate updates profile → scan jobs)
    """
    from pgvector.django import CosineDistance
    from apps.jobs.models import JobPost

    if top_k is None:
        top_k = getattr(settings, 'ATS_MATCH_TOP_K', 200)

    return (
        JobPost.objects
        .filter(is_active=True, is_published=True)
        .exclude(embedding__isnull=True)
        .annotate(distance=CosineDistance('embedding', candidate_embedding))
        .order_by('distance')
        [:top_k]
    )


# ── Cross-encoder reranking ───────────────────────────────────────────────────

def rerank_candidates(job_text: str, candidates, top_k: int = None):
    """
    Re-rank a pre-filtered candidate list with the cross-encoder.
    Input `candidates` is the queryset returned by similarity_search_top_k()
    (already sliced to top-K by pgvector).
    Returns list of (candidate, score) tuples, best first.
    """
    if top_k is None:
        top_k = getattr(settings, 'ATS_RERANK_TOP_K', 20)

    reranker = _get_reranker()
    if reranker is None:
        # Fallback: pgvector distance is already on each object as `.distance`
        return [
            (c, 1.0 - float(c.distance)) for c in candidates[:top_k]
        ]

    try:
        pairs  = [(job_text, build_candidate_profile_text(c)) for c in candidates]
        scores = reranker.predict(pairs)
        ranked = sorted(zip(candidates, scores), key=lambda x: x[1], reverse=True)
        return ranked[:top_k]
    except Exception as exc:
        logger.warning(f"Reranker failed, falling back to pgvector order: {exc}")
        return [(c, 1.0 - float(c.distance)) for c in candidates[:top_k]]


def rerank_jobs(candidate_text: str, jobs, top_k: int = None):
    """
    Re-rank a pre-filtered job list with the cross-encoder.
    Mirror of rerank_candidates() but for the candidate → jobs direction.
    Input `jobs` is the queryset returned by similarity_search_top_k_jobs().
    Returns list of (job, score) tuples, best first.
    """
    if top_k is None:
        top_k = getattr(settings, 'ATS_RERANK_TOP_K', 20)

    reranker = _get_reranker()
    if reranker is None:
        return [(j, 1.0 - float(j.distance)) for j in jobs[:top_k]]

    try:
        pairs  = [(build_job_post_text(j), candidate_text) for j in jobs]
        scores = reranker.predict(pairs)
        ranked = sorted(zip(jobs, scores), key=lambda x: x[1], reverse=True)
        return ranked[:top_k]
    except Exception as exc:
        logger.warning(f"Reranker (jobs) failed, falling back to pgvector order: {exc}")
        return [(j, 1.0 - float(j.distance)) for j in jobs[:top_k]]


# ── LLM review ────────────────────────────────────────────────────────────────

def llm_review_candidate(job, candidate_profile) -> dict:
    """
    LLM generates structured justification + recommendation for one pair.
    Returns dict with: match_score, justification, strengths, gaps,
                       recommendation, confidence.
    """
    try:
        from langchain.chat_models import init_chat_model
        from langchain_core.messages import HumanMessage
        from langchain_core.output_parsers import JsonOutputParser

        job_text       = build_job_post_text(job)
        candidate_text = build_candidate_profile_text(candidate_profile)

        prompt = f"""You are an expert ATS recruiter assistant. Evaluate this candidate for the job.

JOB POSTING:
{job_text}

CANDIDATE PROFILE:
{candidate_text}

Respond ONLY with valid JSON, no markdown or commentary:
{{
  "match_score": 0.00,
  "justification": "2-3 sentence overall assessment",
  "strengths": ["strength 1", "strength 2"],
  "gaps": ["gap 1", "gap 2"],
  "recommendation": "strong_match | match | weak_match | no_match",
  "confidence": 0.85
}}"""

        llm    = init_chat_model(settings.LLM_MODEL, temperature=0)
        chain  = llm | JsonOutputParser()
        result = chain.invoke([HumanMessage(content=prompt)])
        return result

    except Exception as exc:
        logger.warning(f"LLM review failed for candidate {candidate_profile.id}: {exc}")
        return {
            'match_score': 0.00,
            'justification': '',
            'strengths': [],
            'gaps': [],
            'recommendation': 'unknown',
            'confidence': 0.0,
        }


# ── Composite scoring ─────────────────────────────────────────────────────────
#
# Stage 1 (pre-LLM):  ranking_score = W_SIM * sim + W_RERANK * rerank
# Stage 2 (post-LLM): ranking_score = W_SIM * sim + W_RERANK * rerank + W_LLM * llm
#
# sim_score    — cosine similarity from pgvector distance annotation
# rerank_score — cross-encoder sigmoid score
# llm_score    — LLM-assessed match quality (0–1)

_W_SIM_PRE    = 0.35
_W_RERANK_PRE = 0.65

_W_SIM_POST    = 0.25
_W_RERANK_POST = 0.45
_W_LLM         = 0.30


def _pre_llm_score(sim: float, rerank: float) -> float:
    return min(max(_W_SIM_PRE * sim + _W_RERANK_PRE * rerank, 0.0), 1.0)


def _post_llm_score(sim: float, rerank: float, llm: float) -> float:
    return min(max(
        _W_SIM_POST * sim + _W_RERANK_POST * rerank + _W_LLM * llm,
        0.0,
    ), 1.0)


# ── Core match computation (single pair) ──────────────────────────────────────

def compute_and_store_match(candidate_profile, job, sim_score: float = None) -> 'JobMatchScore':
    """
    Compute and persist a JobMatchScore for one candidate ↔ job pair.

    sim_score parameter:
      When called from the bulk pipeline (compute_matches_for_candidate or
      compute_matches_for_job), the pgvector distance is already available on
      the ORM object as `.distance`. Pass `1.0 - obj.distance` to avoid a
      redundant in-memory recomputation.

      When called directly (e.g. manual trigger from the API), sim_score=None
      and it is computed here via cosine_similarity() (numpy, in-memory).

    The LLM review is NOT called here — it runs asynchronously via
    run_llm_review_for_top_matches / run_llm_review_for_candidate.
    """
    from .models import JobMatchScore

    try:
        candidate_emb = getattr(candidate_profile, 'embedding', None)
        job_emb       = getattr(job, 'embedding', None)

        # Safe check for numpy arrays (pgvector 0.4.x returns ndarray)
        if candidate_emb is None or (hasattr(candidate_emb, '__len__') and len(candidate_emb) == 0):
            raise ValueError(
                f"Missing candidate embedding ({candidate_profile.id}); skipping."
            )
        if job_emb is None or (hasattr(job_emb, '__len__') and len(job_emb) == 0):
            raise ValueError(
                f"Missing job embedding ({job.id}); skipping."
            )

        # ── Step 1: cosine similarity ─────────────────────────────────────────
        # If the caller already has the pgvector distance from an annotated
        # queryset, use that directly (no recomputation needed).
        # Otherwise compute it in Python — both vectors are in memory so a DB
        # round-trip would be wasteful for a single pair.
        if sim_score is None:
            sim_score = cosine_similarity(candidate_emb, job_emb)

        # ── Step 2: cross-encoder reranker ────────────────────────────────────
        reranker     = _get_reranker()
        job_text     = build_job_post_text(job)
        profile_text = build_candidate_profile_text(candidate_profile)
        rerank_score = sim_score  # fallback if reranker unavailable
        if reranker:
            try:
                raw_logit    = float(reranker.predict([(job_text, profile_text)])[0])
                rerank_score = 1.0 / (1.0 + math.exp(-raw_logit))  # sigmoid → [0,1]
            except Exception as exc:
                logger.warning(
                    f"Reranker predict failed for "
                    f"candidate={candidate_profile.id} job={job.id}: {exc}"
                )

        # ── Step 3: pre-LLM composite score ──────────────────────────────────
        ranking_score = _pre_llm_score(sim_score, rerank_score)

        match, _ = JobMatchScore.objects.update_or_create(
            candidate=candidate_profile.user,
            job=job,
            defaults={
                'similarity_score': sim_score,
                'rerank_score':     rerank_score,
                'ranking_score':    ranking_score,
                'llm_reviewed':     False,
                'computed':         True,
                'computed_at':      timezone.now(),
            }
        )

        _sync_application_match_score(candidate_profile.user, job, ranking_score)

        logger.debug(
            f"Match (pre-LLM): candidate={candidate_profile.id} job={job.id} "
            f"sim={sim_score:.3f} rerank={rerank_score:.3f} composite={ranking_score:.3f}"
        )
        return match

    except Exception as exc:
        logger.error(
            f"Match computation failed: candidate={getattr(candidate_profile, 'id', '?')} "
            f"job={getattr(job, 'id', '?')}: {exc}",
            exc_info=True,
        )
        raise


def _sync_application_match_score(candidate_user, job, ranking_score: float) -> None:
    """Sync ranking_score (0–1) as a percentage onto the Application row."""
    try:
        from apps.applications.models import Application
        Application.objects.filter(
            candidate=candidate_user,
            job=job,
        ).update(match_score=round(ranking_score * 100, 2))
    except Exception as exc:
        logger.warning(f"Failed to sync Application.match_score: {exc}")