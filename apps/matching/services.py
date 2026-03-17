"""
apps/matching/services.py — Full AI matching pipeline:
  1. Text embedding (sentence-transformers)
  2. pgvector cosine similarity → top-K recall
  3. Cross-encoder reranking
  4. LLM justification + recommendation
"""
import logging
import math
from django.utils import timezone
from django.conf import settings
from core.exceptions import EmbeddingGenerationError

logger = logging.getLogger('apps.matching')

# ── Lazy-load heavy models to avoid import-time overhead ───────────────────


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


# ── Text builders ────────────────────────────────────────────────────────────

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


# ── Core functions ───────────────────────────────────────────────────────────

def generate_embedding(text: str) -> list:
    """Generate a vector embedding for the given text."""
    if not text:
        raise EmbeddingGenerationError("Cannot embed empty text.")
    try:
        model = _get_embedding_model()
        embedding = model.encode(text, normalize_embeddings=True)
        return embedding.tolist()
    except Exception as exc:
        logger.error(f"Embedding generation failed: {exc}", exc_info=True)
        raise EmbeddingGenerationError(str(exc))


def similarity_search_top_k(job_embedding, top_k: int = None):
    """
    Step 1: Use pgvector cosine similarity to retrieve top-K candidates.
    Returns queryset of CandidateProfile ordered by distance.
    """
    from pgvector.django import CosineDistance
    from apps.candidates.models import CandidateProfile

    if top_k is None:
        top_k = getattr(settings, 'ATS_MATCH_TOP_K', 200)

    return (
        CandidateProfile.objects
        .exclude(embedding__isnull=True)
        .annotate(distance=CosineDistance('embedding', job_embedding))
        .order_by('distance')[:top_k]
    )


def rerank_candidates(job_text: str, candidates, top_k: int = None):
    """
    Step 2: Cross-encoder reranking.
    Returns list of (candidate, score) tuples sorted by rerank score.
    """
    if top_k is None:
        top_k = getattr(settings, 'ATS_RERANK_TOP_K', 20)

    reranker = _get_reranker()
    if reranker is None:
        # Fallback: return top_k by similarity only
        return [(c, 1.0 - getattr(c, 'distance', 0)) for c in candidates[:top_k]]

    try:
        pairs = [
            (job_text, build_candidate_profile_text(c))
            for c in candidates
        ]
        scores = reranker.predict(pairs)
        ranked = sorted(
            zip(candidates, scores),
            key=lambda x: x[1],
            reverse=True,
        )
        return ranked[:top_k]
    except Exception as exc:
        logger.warning(f"Reranker failed, falling back to similarity order: {exc}")
        return [(c, 1.0 - getattr(c, 'distance', 0)) for c in candidates[:top_k]]


def llm_review_candidate(job, candidate_profile) -> dict:
    """
    Step 3: LLM generates structured justification + recommendation.
    Returns dict with keys: match score, justification, strengths, gaps, recommendation, confidence.

    Uses LangChain init_chat_models — provider and model are set via the
    LLM_MODEL Django setting (e.g. "anthropic:claude-haiku-4-5-20251001").
    The relevant API key (ANTHROPIC_API_KEY etc.) is read automatically by
    LangChain from environment variables loaded at Django startup.
    """
    try:
        from langchain.chat_models import init_chat_models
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

        llm    = init_chat_models(settings.LLM_MODEL, temperature=0)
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
# Rationale:
#   sim_score    (cosine, 0-1) — fast recall signal, good for broad coverage.
#                Relatively noisy at the tail so gets the lowest weight.
#   rerank_score (cross-encoder, 0-1) — better relevance signal; trained specifically
#                on passage-level query/doc pairs.  Gets the highest pre-LLM weight.
#   llm_score    (LLM-assessed, 0-1) — most nuanced, context-aware evaluation.
#                Added asynchronously so its weight replaces the "reserved" gap.
#
# The weights must sum to 1.0 at each stage.
_W_SIM_PRE    = 0.35   # cosine  (pre-LLM)
_W_RERANK_PRE = 0.65   # reranker (pre-LLM)

_W_SIM_POST    = 0.25  # cosine  (post-LLM)
_W_RERANK_POST = 0.45  # reranker (post-LLM)
_W_LLM         = 0.30  # LLM     (post-LLM)


def _pre_llm_score(sim: float, rerank: float) -> float:
    """Composite score before the LLM review is available."""
    return min(max(_W_SIM_PRE * sim + _W_RERANK_PRE * rerank, 0.0), 1.0)


def _post_llm_score(sim: float, rerank: float, llm: float) -> float:
    """Final composite score once the LLM review is available."""
    return min(max(
        _W_SIM_POST * sim + _W_RERANK_POST * rerank + _W_LLM * llm,
        0.0,
    ), 1.0)


def compute_and_store_match(candidate_profile, job) -> 'JobMatchScore':
    """
    Stage-1 pipeline for one candidate ↔ job pair:
      embed → cosine similarity → cross-encoder rerank → composite pre-LLM score → save.

    The LLM review is deliberately *not* called here.  It runs asynchronously
    via run_llm_review_for_top_matches(), which recalculates ranking_score
    using _post_llm_score() once the LLM result is available.
    """
    from pgvector.django import CosineDistance
    from .models import JobMatchScore

    try:
        if not candidate_profile.embedding or not job.embedding:
            raise ValueError("Missing embedding(s); skipping match computation.")

        # Cosine distance → similarity score (1 = identical, 0 = orthogonal)
        sim_score = 1.0 - float(
            CosineDistance(candidate_profile.embedding, job.embedding)
        )

        # Cross-encoder reranker: raw logits → sigmoid → [0, 1]
        reranker = _get_reranker()
        job_text = build_job_post_text(job)
        profile_text = build_candidate_profile_text(candidate_profile)
        rerank_score = sim_score  # fallback: use sim if reranker unavailable
        if reranker:
            try:
                raw_logit = float(reranker.predict([(job_text, profile_text)])[0])
                rerank_score = 1.0 / (1.0 + math.exp(-raw_logit))  # sigmoid
            except Exception:
                pass

        # Pre-LLM composite score — will be updated once LLM review completes
        ranking_score = _pre_llm_score(sim_score, rerank_score)

        match, _ = JobMatchScore.objects.update_or_create(
            candidate=candidate_profile.user,
            job=job,
            defaults={
                'similarity_score': sim_score,
                'rerank_score':     rerank_score,
                'ranking_score':    ranking_score,
                'llm_reviewed':     False,   # reset on recompute
                'computed':         True,
                'computed_at':      timezone.now(),
            }
        )

        # Sync provisional match_score (0-100) onto Application so the UI
        # has something to show before the LLM review arrives.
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
    """Sync ranking_score (0-1) as a percentage onto the Application row."""
    try:
        from apps.applications.models import Application
        Application.objects.filter(
            candidate=candidate_user,
            job=job,
        ).update(match_score=round(ranking_score * 100, 2))
    except Exception as exc:
        logger.warning(f"Failed to sync Application.match_score: {exc}")