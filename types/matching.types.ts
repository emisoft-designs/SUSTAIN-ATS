// client/types/matching.types.ts

export type MatchRecommendation = 'strong_match' | 'match' | 'weak_match' | 'no_match' | 'unknown' | ''

export interface JobSummary {
    id: string
    title: string
    company_name: string
    location: string
    job_type?: string
    salary_min?: number | null
    salary_max?: number | null
    is_published?: boolean
}

export interface CandidateDetail {
    id: string
    full_name: string
    email: string
    headline?: string | null
    avatar_url?: string | null
    location?: string | null
}

// ─────────────────────────────────────────────────────────────────────────────
// Core Model
// ─────────────────────────────────────────────────────────────────────────────
 
/**
 * Full match score record.
 * Corresponds to `JobMatchScoreSerializer`.
 * All fields are read-only — this resource is written exclusively by the pipeline.
 */
export interface JobMatchScore {
  id: string;                        // UUID
 
  // ── Foreign keys (bare IDs for filtering convenience) ───────────────────
  candidate: string;                 // UUID → User
  job: string;                       // UUID → JobPost
 
  // ── Nested snapshots ─────────────────────────────────────────────────────
  candidate_detail: CandidateDetail;
  job_title: string;                 // shortcut: job.title
  job_detail: JobSummary;
 
  // ── Pipeline scores ───────────────────────────────────────────────────────
  /** Step 1: pgvector cosine similarity (0–1) */
  similarity_score: number;
 
  /** Step 2: cross-encoder score, sigmoid-normalised to (0–1) */
  rerank_score: number;
 
  /** Step 4: LLM-assessed match quality (0–1) */
  llm_score: number;
 
  /**
   * Weighted composite score (0–1).
   * Pre-LLM:  0.35·sim  + 0.65·rerank
   * Post-LLM: 0.25·sim  + 0.45·rerank + 0.30·llm
   */
  ranking_score: number;
 
  /** ranking_score × 100, rounded to 1 decimal. Null if ranking_score is null. */
  match_percentage: number | null;
 
  // ── LLM review fields ─────────────────────────────────────────────────────
  /** LLM confidence in its own assessment (0–1) */
  confidence: number;
 
  /** 2–3 sentence overall assessment from LLM */
  justification: string;
 
  /** LLM-identified strengths relevant to this role */
  strengths: string[];
 
  /** LLM-identified skill or experience gaps */
  gaps: string[];
 
  /** LLM recommendation */
  recommendation: MatchRecommendation;
 
  // ── State flags ───────────────────────────────────────────────────────────
  /** True once stage-1 (cosine + rerank) computation is complete */
  computed: boolean;
 
  /** True once the LLM review (stage 4) has run */
  llm_reviewed: boolean;
 
  // ── Metadata ──────────────────────────────────────────────────────────────
  /** Timestamp of last pipeline computation (ISO 8601) */
  computed_at: string | null;
 
  /** Record creation timestamp (ISO 8601, read-only) */
  created_at: string;
 
  /** Pipeline version tag */
  model_version: string;
}


export interface MatchExplanation {
    match_id: string
    summary: string
    strengths: string[]
    weaknesses: string[]
    recommendation: MatchRecommendation
}

export interface CandidateRecommendation {
    candidate_id: string
    score: number
    explanation?: string
}

export interface MatchingStats {
    total_matches: number
    computed: number
    llm_reviewed: number
    avg_similarity: number
    avg_ranking: number
    by_recommendation: Record<string, number>
}

// ─────────────────────────────────────────────────────────────────────────────
// Query Parameters
// ─────────────────────────────────────────────────────────────────────────────
 
/**
 * Query parameters for `GET /api/v1/matching/scores/`.
 * Filters are only respected for internal staff; candidates always see their own.
 */
export interface ListMatchScoresParams {
  /** Filter by job UUID (internal staff only) */
  job_id?: string;
  /** Filter by candidate UUID (internal staff only) */
  candidate_id?: string;
}
 
/**
 * Query parameters for `GET /api/v1/matching/scores/by-application/`.
 * Both params are required.
 */
export interface ByApplicationParams {
  candidate_id: string; // UUID
  job_id: string;       // UUID
}
 
// ─────────────────────────────────────────────────────────────────────────────
// Request Bodies
// ─────────────────────────────────────────────────────────────────────────────
 
/**
 * Body for `POST /api/v1/matching/scores/trigger/`.
 * Queues compute_job_match for a single candidate–job pair.
 */
export interface TriggerMatchBody {
  candidate_id: string; // UUID
  job_id: string;       // UUID
}
 
/**
 * Body for `POST /api/v1/matching/scores/trigger-llm/`.
 * Queues run_llm_review_for_top_matches for a job.
 */
export interface TriggerLlmReviewBody {
  job_id: string; // UUID
}

// ─────────────────────────────────────────────────────────────────────────────
// Scoring Pipeline Constants (for frontend reference)
// ─────────────────────────────────────────────────────────────────────────────
 
/**
 * Scoring weights used in the matching pipeline.
 * Documented here so the frontend can explain scores to users.
 *
 * Pre-LLM  (computed=true,  llm_reviewed=false):
 *   ranking_score = W_SIM_PRE * similarity_score + W_RERANK_PRE * rerank_score
 *
 * Post-LLM (computed=true,  llm_reviewed=true):
 *   ranking_score = W_SIM_POST * similarity_score
 *                 + W_RERANK_POST * rerank_score
 *                 + W_LLM * llm_score
 */
export const SCORING_WEIGHTS = {
  PRE_LLM: {
    similarity: 0.35,
    rerank: 0.65,
  },
  POST_LLM: {
    similarity: 0.25,
    rerank: 0.45,
    llm: 0.30,
  },
} as const;