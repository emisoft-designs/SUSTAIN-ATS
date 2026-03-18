/**
 * jobs.types.ts
 * TypeScript typings for the Jobs App API (`/api/v1/jobs/`)
 *
 * Generated from:
 *   - apps/jobs/models.py
 *   - apps/jobs/serializers.py
 *   - apps/jobs/views.py
 *   - apps/jobs/filters.py
 *   - apps/jobs/services.py
 */

import { ApplicationStage } from "./applications.types";
import { JobMatchScore } from "./matching.types";


// ─────────────────────────────────────────────────────────────────────────────
// Enums
// ─────────────────────────────────────────────────────────────────────────────

export type JobType =
  | "full_time"
  | "part_time"
  | "contract"
  | "temporary"
  | "internship";

export type ExperienceLevel =
  | "entry"
  | "mid"
  | "senior"
  | "lead"
  | "executive";

export type JobStatus =
  | "active"
  | "paused"
  | "closed"
  | "draft";


// ─────────────────────────────────────────────────────────────────────────────
// Core Models
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Full job post — returned for authenticated users.
 * Corresponds to `JobPostSerializer`.
 */
export interface JobPost {
  id?: string;                     // UUID
  recruiter?: string;              // UUID — FK to User
  recruiter_name?: string;         // read-only: recruiter.get_full_name()
  title?: string;
  slug?: string;                   // read-only, auto-generated
  description?: string;
  company_name?: string;
  department?: string;
  location?: string;
  remote?: boolean;
  job_type?: JobType | string;
  experience_level?: ExperienceLevel;
  salary_min?: number;
  salary_max?: number;
  currency?: string;               // default: "EUR"
  responsibilities?: string[];
  requirements?: string[];
  benefits?: string[];
  required_skills?: string[];
  deadline?: string | null;        // ISO 8601
  is_active?: boolean;
  is_published?: boolean;
  applications_count?: number;     // read-only, cached
  ai_summary?: string | null;      // read-only, LLM-generated
  created_at?: string;             // ISO 8601, read-only
  updated_at?: string;             // ISO 8601, read-only

  // Computed for candidate view
  match_score?: number;
  match_breakdown?: MatchBreakdown;
  saved?: boolean;
  status?: JobStatus | string
  salary?: number | string
  applied?: boolean; 
}

/**
 * Summary job post — returned for unauthenticated / public users.
 * Corresponds to `JobPostSummarySerializer`.
 */
export interface JobPostSummary {
  id: string;                     // UUID
  title: string;
  slug: string;
  company_name: string;
  location: string;
  remote: boolean;
  job_type: JobType;
  experience_level: ExperienceLevel;
  salary_min: number | null;
  salary_max: number | null;
  currency: string;
  deadline: string | null;        // ISO 8601
  is_active: boolean;
  created_at: string;             // ISO 8601
}

export interface MatchBreakdown {
  similarity_score: number;       // cosine similarity [0–1]
  rerank_score: number;           // normalized cross-encoder score [0–1]
  ranking_score: number;          // weighted aggregate [0–1]
  confidence: number;             // LLM confidence [0–1]
  llm_reviewed: boolean;
  strengths: string[];
  // skill_overlap: number;
  // experience_match: number;
  gaps: string[];
  recommendation: string;         // 'strong_match' | 'match' | 'weak_match' | 'no_match'
  justification?: string;
}


// ─────────────────────────────────────────────────────────────────────────────
// Request Bodies
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Body for `POST /api/v1/jobs/`.
 * Corresponds to `JobPostCreateSerializer`.
 */
export interface CreateJobPostBody {
  title: string;
  description: string;
  company_name: string;
  department?: string;
  location?: string;
  remote?: boolean;
  job_type?: JobType;
  experience_level?: ExperienceLevel;
  salary_min?: number | null;
  salary_max?: number | null;
  currency?: string;
  responsibilities?: string[];
  requirements?: string[];
  benefits?: string[];
  required_skills?: string[];
  deadline?: string | null;       // ISO 8601
}

/**
 * Body for `PATCH /api/v1/jobs/{id}/` — all fields optional.
 */
export type UpdateJobPostBody = Partial<CreateJobPostBody>;


// ─────────────────────────────────────────────────────────────────────────────
// Query Parameters
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Query parameters for `GET /api/v1/jobs/`.
 * Combines DjangoFilterBackend (JobPostFilter), SearchFilter, and OrderingFilter.
 */
export interface ListJobPostsParams {
  /** Full-text search across title, company_name, location, description */
  search?: string;

  /** Ordering field. Prefix with `-` for descending. */
  ordering?:
    | "created_at"
    | "-created_at"
    | "deadline"
    | "-deadline"
    | "salary_min"
    | "-salary_min"
    | "salary_max"
    | "-salary_max";

  // ── JobPostFilter fields ──────────────────────────────────────────────────
  job_type?: JobType;
  experience_level?: ExperienceLevel;
  remote?: boolean;
  location?: string;
  company_name?: string;
  is_active?: boolean;

  /** Salary minimum greater than or equal to */
  salary_min_gte?: number;

  /** Salary maximum less than or equal to */
  salary_max_lte?: number;

  /** Filter jobs with deadline on or after this date (ISO 8601) */
  deadline_after?: string;

  /** Pagination page number */
  page?: number;
}

export interface JobFilters {
  search?: string;
  job_type?: string | string[];
  experience_level?: string | string[];
  location?: string | string[];
  department?: string | string[];
  is_active?: boolean;
  is_published?: boolean;
  salary_min?: number;
  salary_max?: number;
  ordering?: string;
  page?: number;
  page_size?: number;
}


// ─────────────────────────────────────────────────────────────────────────────
// Response Bodies
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Response for `POST /api/v1/jobs/{id}/publish/`
 * and `POST /api/v1/jobs/{id}/unpublish/`.
 */
export interface MessageResponse {
  message: string;
}

/**
 * Response for `GET /api/v1/jobs/{id}/pipeline/`.
 */
export interface PipelineSummary {
  job_id: string;                 // UUID
  title: string;
  total_applications: number;
  by_stage: Record<ApplicationStage, number>;
}


// ─────────────────────────────────────────────────────────────────────────────
// AI / Matching
// ─────────────────────────────────────────────────────────────────────────────

/** A candidate reference nested inside `JobMatchScore`. */
export interface CandidateRef {
  id: string;                     // UUID
  full_name: string;
}

/** A job reference nested inside `JobMatchScore`. */
export interface JobRef {
  id: string;                     // UUID
  title: string;
}

/**
 * Single AI match score record.
 * Returned by `GET /api/v1/jobs/{id}/recommended_candidates/`.
 * Corresponds to `JobMatchScoreSerializer` (apps/matching).
 */
// export interface JobMatchScore {
//   id: string;                     // UUID
//   candidate: CandidateRef;
//   job: JobRef;
//   vector_score: number;           // pgvector cosine similarity (0–1)
//   ranking_score: number;          // post-reranking LLM score (0–100)
//   llm_review: string;             // LLM-generated textual review of the match
//   computed: boolean;              // whether scores have been computed
//   computed_at: string | null;     // ISO 8601, timestamp of last computation
// }


// ─────────────────────────────────────────────────────────────────────────────
// Errors
// ─────────────────────────────────────────────────────────────────────────────

/** Feature-disabled response (HTTP 503) */
export interface FeatureDisabledError {
  detail: string;
}

/** Field-level validation error (HTTP 400) */
export type ValidationError = Record<string, string[]>;


// ─────────────────────────────────────────────────────────────────────────────
// Notification Types
// ─────────────────────────────────────────────────────────────────────────────

/** Notification types emitted by the Jobs app */
export type JobsNotificationType = "new_job_posted";


// ─────────────────────────────────────────────────────────────────────────────
// Label Maps
// ─────────────────────────────────────────────────────────────────────────────

const JOB_TYPE_LABELS: Record<string, string> = {
  full_time:  "Full-time",
  part_time:  "Part-time",
  contract:   "Contract",
  temporary:  "Temporary",
  internship: "Internship",
};

const EXPERIENCE_LEVEL_LABELS: Record<string, string> = {
  entry:     "Entry Level",
  mid:       "Mid Level",
  senior:    "Senior",
  lead:      "Lead",
  executive: "Executive",
};

/** Reverse map: human label → backend job_type value (used when sending filters) */
export const JOB_TYPE_BY_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(JOB_TYPE_LABELS).map(([k, v]) => [v, k]),
);


// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function deriveStatus(post: JobPost): string {
  if (post.is_active && post.is_published)   return "Active";
  if (post.is_active && !post.is_published)  return "Paused";
  if (!post.is_active && post.is_published)  return "Closed";
  return "Draft";
}

function formatSalary(
  min?: number,
  max?: number,
  currency = "USD",
): string | undefined {
  if (min == null && max == null) return undefined;

  const fmt = (v: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(v);

  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`;
  if (min != null) return `From ${fmt(min)}`;
  if (max != null) return `Up to ${fmt(max)}`;
}


// ─────────────────────────────────────────────────────────────────────────────
// Transforms
// ─────────────────────────────────────────────────────────────────────────────

/** Convert a backend `JobPost` to the UI `Job` shape. */
export function Job(post: JobPost): Promise<JobPost> {
  return {
    id:                 post.id,
    recruiter:          post.recruiter,
    title:              post.title,
    slug:               post.slug,
    description:        post.description,
    department:         post.department,
    company_name:       post.company_name,
    location:           post.location,
    remote:             post.remote,
    job_type:           JOB_TYPE_LABELS[post.job_type ?? ""] ?? post.job_type ?? "",
    status:             deriveStatus(post),
    salary:             formatSalary(post.salary_min, post.salary_max, post.currency),
    skills_required:    post.required_skills ?? [],
    seniority_level:    EXPERIENCE_LEVEL_LABELS[post.experience_level ?? ""] ?? post.experience_level,
    created_at:         post.created_at,
    deadline:           post.deadline,
    applicants:         post.applications_count,
    responsibilities:   post.responsibilities ?? [],
    requirements:       post.requirements ?? [],
    benefits:           post.benefits ?? [],
    saved:              post.saved,
    is_published:       post.is_published,
    applications_count: post.applications_count,
    applied:            post.applied,
    match_score:        post.match_score,
    match_breakdown:    post.match_breakdown,
    ai_summary:         post.ai_summary,
  } as const;
} 

/**
 * Build a lightweight `JobPost` from a `JobMatchScore` (candidate Recommended tab).
 * Uses the nested `job_detail` object returned by the API.
 * `match_score` is expressed as a percentage (0–100).
 */
export function matchScoreToJob(score: JobMatchScore): JobPost {
  const job = score.job_detail;
  return {
    id:               job.id,
    title:            job.title,
    slug:             "",
    description:      "",
    department:       "",
    company_name:     job.company_name,
    location:         job.location,
    remote:           false,
    job_type:         JOB_TYPE_LABELS[job.job_type ?? "full_time"] ?? job.job_type ?? "full_time",
    status:           job.is_published ? "Active" : "Paused",
    salary:           formatSalary(job.salary_min ?? undefined, job.salary_max ?? undefined),
    required_skills:  [],
    applications_count:0,
    responsibilities: [],
    requirements:     [],
    benefits:         [],
    // match_percentage comes from the serializer (0–100); fall back to ranking_score * 100
    match_score:      score.match_percentage ?? Math.round(score.ranking_score * 100),
    match_breakdown: {
      similarity_score: score.similarity_score,
      rerank_score:     score.rerank_score,
      ranking_score:    score.ranking_score,
      llm_reviewed:     score.llm_reviewed,
      justification:    score.justification,
      strengths:        score.strengths,
      gaps:             score.gaps,
      recommendation:   score.recommendation,
      confidence:       score.confidence,
    },
  };
}