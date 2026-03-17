"""
apps/matching/services.py — Full AI matching pipeline:
  1. Text embedding (sentence-transformers)
  2. pgvector cosine similarity → top-K recall
  3. Cross-encoder reranking
  4. LLM justification + recommendation
"""
import logging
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
    Returns dict with keys: justification, strengths, gaps, recommendation, confidence.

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
            'justification': '',
            'strengths': [],
            'gaps': [],
            'recommendation': 'unknown',
            'confidence': 0.0,
        }


def compute_and_store_match(candidate_profile, job) -> 'JobMatchScore':
    """
    Full pipeline for one candidate ↔ job pair:
    similarity_score → rerank → LLM → save.
    """
    from pgvector.django import CosineDistance
    from .models import JobMatchScore

    try:
        if not candidate_profile.embedding or not job.embedding:
            raise ValueError("Missing embedding(s); skipping match computation.")

        # Cosine distance → similarity score
        sim_score = 1.0 - float(
            CosineDistance(candidate_profile.embedding, job.embedding)
        )

        # Reranker score for this single pair
        reranker = _get_reranker()
        job_text = build_job_post_text(job)
        profile_text = build_candidate_profile_text(candidate_profile)
        rerank_score = sim_score  # default
        if reranker:
            try:
                rerank_score = float(reranker.predict([(job_text, profile_text)])[0])
            except Exception:
                pass

        # Weighted aggregation
        ranking_score = 0.4 * sim_score + 0.6 * rerank_score

        match, _ = JobMatchScore.objects.update_or_create(
            candidate=candidate_profile.user,
            job=job,
            defaults={
                'similarity_score': sim_score,
                'rerank_score': rerank_score,
                'ranking_score': ranking_score,
                'computed': True,
                'computed_at': timezone.now(),
            }
        )

        logger.debug(
            f"Match computed: candidate={candidate_profile.id} job={job.id} "
            f"sim={sim_score:.3f} rerank={rerank_score:.3f} final={ranking_score:.3f}"
        )
        return match

    except Exception as exc:
        logger.error(
            f"Match computation failed: candidate={getattr(candidate_profile, 'id', '?')} "
            f"job={getattr(job, 'id', '?')}: {exc}",
            exc_info=True,
        )
        raise