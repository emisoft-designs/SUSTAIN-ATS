/**
 * jobs.types.ts
 * TypeScript typings for the Jobs App API (`/api/v1/jobs/`)
 *
 * Role-based data visibility rules:
 *   - JobPost (public)   — visible to all authenticated users & unauthenticated guests
 *   - JobPost (private)  — recruiter_name, is_published, recruiter UUID — staff-only
 *   - applications_count — aggregate only; never exposes individual application records
 *   - match_score / match_breakdown — candidate-facing only; populated from JobMatchScore
 *   - Recruiters see only their own jobs (server-enforced; reflected in type semantics)
 *   - Candidates see aggregate counts, never other candidates' application records
 */

import type { ApplicationStage } from './applications.types'
import type { JobMatchScore } from './matching.types'

// ─────────────────────────────────────────────────────────────────────────────
// Enums
// ─────────────────────────────────────────────────────────────────────────────

export type JobType =
  | 'full_time'
  | 'part_time'
  | 'contract'
  | 'temporary'
  | 'internship'

export type ExperienceLevel =
  | 'entry'
  | 'mid'
  | 'senior'
  | 'lead'
  | 'executive'

/**
 * Derived UI status — not stored on the backend.
 * Computed client-side from is_active + is_published.
 *
 *   Active  = is_active=true  + is_published=true
 *   Draft   = is_active=true  + is_published=false
 *   Paused  = is_active=false + any is_published
 *   Closed  = reserved for future use
 */
export type DerivedJobStatus = 'Active' | 'Paused' | 'Draft' | 'Closed'

// ─────────────────────────────────────────────────────────────────────────────
// Backend model — raw API response
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Raw job post returned by the API.
 *
 * `id` is always present on API responses.  All other fields may be absent
 * depending on the serializer used (summary vs full) and the user's role.
 *
 * Do NOT add UI-derived fields (status string, salary string, match_score)
 * here — those belong on `UIJobPost`.
 */
export interface JobPost {
  // ── Identity ────────────────────────────────────────────────────────────────
  id: string
  slug?: string                   // read-only, auto-generated

  // ── Staff-only (not exposed to candidates / public) ──────────────────────────
  recruiter?: string              // UUID → User
  recruiter_name?: string         // recruiter.get_full_name(), read-only

  // ── Core ────────────────────────────────────────────────────────────────────
  title: string
  description?: string
  company_name: string
  department?: string
  location?: string
  remote?: boolean
  job_type?: JobType
  experience_level?: ExperienceLevel

  // ── Compensation ─────────────────────────────────────────────────────────────
  salary_min?: number | null
  salary_max?: number | null
  currency?: string               // default: 'EUR'

  // ── Content arrays ──────────────────────────────────────────────────────────
  responsibilities?: string[]
  requirements?: string[]
  benefits?: string[]
  required_skills?: string[]

  // ── Scheduling ───────────────────────────────────────────────────────────────
  deadline?: string | null        // ISO 8601

  // ── Status flags (recruiter/admin only) ──────────────────────────────────────
  is_active?: boolean
  is_published?: boolean

  // ── Aggregate — visible to all; individual records are access-controlled ─────
  applications_count?: number     // read-only, cached

  // ── AI (read-only) ───────────────────────────────────────────────────────────
  ai_summary?: string | null

  // ── Timestamps (read-only) ───────────────────────────────────────────────────
  created_at?: string
  updated_at?: string
}

/**
 * Summary shape returned to unauthenticated / public users.
 * Corresponds to `JobPostSummarySerializer`.
 * No recruiter info, no is_published, no descriptions.
 */
export interface JobPostSummary
  extends Pick<
    JobPost,
    | 'id' | 'slug' | 'title' | 'company_name' | 'location' | 'remote'
    | 'job_type' | 'experience_level' | 'salary_min' | 'salary_max'
    | 'currency' | 'deadline' | 'is_active' | 'created_at'
  > {
  id: string
  slug: string
  title: string
  company_name: string
  location: string
  remote: boolean
  job_type: JobType
  experience_level: ExperienceLevel
  salary_min: number | null
  salary_max: number | null
  currency: string
  deadline: string | null
  is_active: boolean
  created_at: string
}


export interface FiltersState {
  searchTerm:       string
  setSearchTerm:    (v: string) => void
  statusFilter:     string[]
  setStatusFilter:  React.Dispatch<React.SetStateAction<string[]>>
  locationFilter:   string[]
  setLocationFilter: React.Dispatch<React.SetStateAction<string[]>>
  typeFilter:       string[]
  setTypeFilter:    React.Dispatch<React.SetStateAction<string[]>>
  departmentFilter: string[]
  setDepartmentFilter: React.Dispatch<React.SetStateAction<string[]>>
  ordering:         string
  setOrdering:      (v: string) => void
  clearFilters:     () => void
  hasActiveFilters: boolean
}


// ─────────────────────────────────────────────────────────────────────────────
// Match breakdown — candidate context only
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Match breakdown — populated from `JobMatchScore` in candidate views only.
 * Never shown to other candidates, staff, or unauthenticated users.
 */
export interface MatchBreakdown {
  /** pgvector cosine similarity [0–1] */
  similarity_score: number
  /** Normalised cross-encoder rerank score [0–1] */
  rerank_score: number
  /** Weighted aggregate ranking score [0–1] */
  ranking_score: number
  /** LLM confidence in its assessment [0–1] */
  confidence: number
  /** Whether the LLM review pass has completed */
  llm_reviewed: boolean
  /** LLM-identified candidate strengths for this role */
  strengths: string[]
  /** LLM-identified skill / experience gaps */
  gaps: string[]
  /** 'strong_match' | 'match' | 'weak_match' | 'no_match' */
  recommendation: string
  /** 2–3 sentence LLM justification */
  justification?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// UI shape — component-facing, role-aware
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Normalised job post used by all UI components.
 *
 * Built from `JobPost` via `toUIJobPost()`.  Components accept `UIJobPost`
 * rather than the raw `JobPost` so they never deal with optional-hell or
 * raw enum values — all presentation decisions are resolved here.
 *
 * Access-control semantics per field:
 *   applications_count  — always present (aggregate only, never individual records)
 *   match_score / match_breakdown — undefined unless userRole === 'candidate'
 *   is_published / recruiter_name — undefined unless userRole is staff
 *   saved / applied               — undefined unless userRole === 'candidate'
 */
export interface UIJobPost {
  // ── Always present ─────────────────────────────────────────────────────────
  id: string
  title: string
  company_name: string
  location: string
  remote: boolean
  /** Human-readable label, e.g. 'Full-time' */
  job_type: string
  /** Derived from is_active + is_published */
  status: DerivedJobStatus
  /** Aggregate application count — never individual records */
  applications_count: number

  // ── Presentation helpers ─────────────────────────────────────────────────────
  /** Formatted salary string, e.g. '$60,000 – $85,000'. undefined when not set. */
  salary?: string
  /** Raw values preserved for filter / sort */
  salary_min?: number | null
  salary_max?: number | null
  currency?: string
  /** Human-readable experience level label, e.g. 'Senior' */
  experience_level?: string
  /** Alias for experience_level — consumed by JobCard */
  seniority_level?: string

  // ── Content ──────────────────────────────────────────────────────────────────
  department?: string
  description?: string
  responsibilities?: string[]
  requirements?: string[]
  benefits?: string[]
  /** required_skills from backend — aliased for JobCard / ViewJobDialog */
  skills_required: string[]
  deadline?: string | null
  ai_summary?: string | null
  slug?: string
  created_at?: string
  updated_at?: string

  // ── Staff-only (undefined for candidates / public) ───────────────────────────
  recruiter?: string
  recruiter_name?: string
  is_active?: boolean
  is_published?: boolean

  // ── Candidate-only (undefined for staff / public) ────────────────────────────
  /**
   * AI match percentage 0–100.
   * Populated only when the component is rendered in a candidate context
   * from `JobMatchScore.match_percentage`.
   */
  match_score?: number
  /**
   * Detailed AI breakdown.
   * Populated only in candidate context from `JobMatchScore`.
   */
  match_breakdown?: MatchBreakdown
  /** Whether the authenticated candidate has saved this job */
  saved?: boolean
  /** Whether the authenticated candidate has already applied */
  applied?: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// Request bodies
// ─────────────────────────────────────────────────────────────────────────────

/** Body for POST /api/v1/jobs/. Corresponds to `JobPostCreateSerializer`. */
export interface CreateJobPostBody {
  title: string
  description: string
  company_name: string
  department?: string
  location?: string
  remote?: boolean
  job_type?: JobType
  experience_level?: ExperienceLevel
  salary_min?: number | null
  salary_max?: number | null
  currency?: string
  responsibilities?: string[]
  requirements?: string[]
  benefits?: string[]
  required_skills?: string[]
  deadline?: string | null
}

/** Body for PATCH /api/v1/jobs/{id}/ — all fields optional */
export type UpdateJobPostBody = Partial<CreateJobPostBody>

// ─────────────────────────────────────────────────────────────────────────────
// Query parameters
// ─────────────────────────────────────────────────────────────────────────────

export interface JobFilters {
  search?: string
  /**
   * Backend-supported ordering fields.
   * UI sort options like 'title', '-title', and '-applications_count' are
   * included here so the filters component is fully type-safe end-to-end,
   * even though the backend may silently ignore unknown values.
   */
  ordering?:
    | 'created_at'         | '-created_at'
    | 'deadline'           | '-deadline'
    | 'salary_min'         | '-salary_min'
    | 'salary_max'         | '-salary_max'
    | 'title'              | '-title'
    | '-applications_count'
  job_type?: JobType | JobType[]
  experience_level?: ExperienceLevel | ExperienceLevel[]
  location?: string | string[]
  department?: string | string[]
  is_active?: boolean
  is_published?: boolean
  salary_min_gte?: number
  salary_max_lte?: number
  deadline_after?: string
  page?: number
  page_size?: number
}

// ─────────────────────────────────────────────────────────────────────────────
// Response shapes
// ─────────────────────────────────────────────────────────────────────────────

export interface MessageResponse {
  message: string
}

/**
 * Pipeline summary — recruiter / admin only.
 * Exposes aggregate stage counts; never individual application records.
 */
export interface PipelineSummary {
  job_id: string
  title: string
  total_applications: number
  by_stage: Partial<Record<ApplicationStage, number>>
}

// ─────────────────────────────────────────────────────────────────────────────
// Label maps
// ─────────────────────────────────────────────────────────────────────────────

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  full_time:  'Full-time',
  part_time:  'Part-time',
  contract:   'Contract',
  temporary:  'Temporary',
  internship: 'Internship',
}

export const EXPERIENCE_LEVEL_LABELS: Record<ExperienceLevel, string> = {
  entry:     'Entry Level',
  mid:       'Mid Level',
  senior:    'Senior',
  lead:      'Lead',
  executive: 'Executive',
}

/** Reverse map: human label → backend job_type value */
export const JOB_TYPE_BY_LABEL: Record<string, JobType> = Object.fromEntries(
  (Object.entries(JOB_TYPE_LABELS) as [JobType, string][]).map(([k, v]) => [v, k]),
)

// ─────────────────────────────────────────────────────────────────────────────
// Transform helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Derive DerivedJobStatus from backend boolean flags */
export function deriveJobStatus(
  post: Pick<JobPost, 'is_active' | 'is_published'>,
): DerivedJobStatus {
  if (post.is_active && post.is_published)  return 'Active'
  if (post.is_active && !post.is_published) return 'Draft'
  if (!post.is_active)                      return 'Paused'
  return 'Closed'
}

/** Format salary range as a human-readable string */
export function formatSalary(
  min?: number | null,
  max?: number | null,
  currency = 'EUR',
): string | undefined {
  if (min == null && max == null) return undefined
  const fmt = (v: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(v)
  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`
  if (min != null) return `From ${fmt(min)}`
  if (max != null) return `Up to ${fmt(max)}`
}

/**
 * Convert a raw API `JobPost` to the normalised `UIJobPost`.
 *
 * Candidate-specific fields (match_score, match_breakdown, saved, applied)
 * are injected via `candidateExtras` by the calling hook/component, keeping
 * this function free of any data-fetching concerns.
 */
export function toUIJobPost(
  post: JobPost,
  candidateExtras?: {
    match_score?: number
    match_breakdown?: MatchBreakdown
    saved?: boolean
    applied?: boolean
  },
): UIJobPost {
  const jobTypeLabel = post.job_type
    ? (JOB_TYPE_LABELS[post.job_type] ?? post.job_type)
    : ''
  const expLabel = post.experience_level
    ? (EXPERIENCE_LEVEL_LABELS[post.experience_level] ?? post.experience_level)
    : undefined

  return {
    id:                post.id,
    title:             post.title,
    company_name:      post.company_name,
    location:          post.location ?? '',
    remote:            post.remote ?? false,
    job_type:          jobTypeLabel,
    experience_level:  expLabel,
    seniority_level:   expLabel,
    status:            deriveJobStatus(post),
    salary:            formatSalary(post.salary_min, post.salary_max, post.currency),
    salary_min:        post.salary_min,
    salary_max:        post.salary_max,
    currency:          post.currency,
    department:        post.department,
    description:       post.description,
    responsibilities:  post.responsibilities  ?? [],
    requirements:      post.requirements      ?? [],
    benefits:          post.benefits          ?? [],
    skills_required:   post.required_skills   ?? [],
    deadline:          post.deadline,
    created_at:        post.created_at,
    updated_at:        post.updated_at,
    slug:              post.slug,
    ai_summary:        post.ai_summary,
    applications_count: post.applications_count ?? 0,
    // Staff-only — undefined for candidates / public
    recruiter:         post.recruiter,
    recruiter_name:    post.recruiter_name,
    is_active:         post.is_active,
    is_published:      post.is_published,
    // Candidate extras — only set when explicitly provided
    match_score:       candidateExtras?.match_score,
    match_breakdown:   candidateExtras?.match_breakdown,
    saved:             candidateExtras?.saved,
    applied:           candidateExtras?.applied,
  }
}

/**
 * Build a `UIJobPost` from a `JobMatchScore` for the candidate Recommended tab.
 * Uses the nested `job_detail` from the serializer; populates match data from score.
 */
export function matchScoreToUIJobPost(score: JobMatchScore): UIJobPost {
  const job = score.job_detail
  return {
    id:               job.id,
    title:            job.title,
    company_name:     job.company_name,
    location:         job.location ?? '',
    remote:           false,
    job_type:         JOB_TYPE_LABELS[job.job_type as JobType] ?? job.job_type ?? '',
    status:           job.is_published ? 'Active' : 'Paused',
    salary:           formatSalary(job.salary_min ?? undefined, job.salary_max ?? undefined),
    salary_min:       job.salary_min,
    salary_max:       job.salary_max,
    skills_required:  [],
    applications_count: 0,
    responsibilities: [],
    requirements:     [],
    benefits:         [],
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
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Misc
// ─────────────────────────────────────────────────────────────────────────────

export type JobsNotificationType = 'new_job_posted'
export interface FeatureDisabledError { detail: string }
export type ValidationError = Record<string, string[]>































/**
 * jobs.types.ts
 * TypeScript typings for the Jobs App API (`/api/v1/jobs/`)
 *
 * Role-based data visibility rules:
 *   - JobPost (public)   — visible to all authenticated users & unauthenticated guests
 *   - JobPost (private)  — recruiter_name, is_published, recruiter UUID — staff-only
 *   - applications_count — aggregate only; never exposes individual application records
 *   - match_score / match_breakdown — candidate-facing only; populated from JobMatchScore
 *   - Recruiters see only their own jobs (server-enforced; reflected in type semantics)
 *   - Candidates see aggregate counts, never other candidates' application records
 */

// import type { ApplicationStage } from './applications.types'
// import type { JobMatchScore } from './matching.types'

// // ─────────────────────────────────────────────────────────────────────────────
// // Enums
// // ─────────────────────────────────────────────────────────────────────────────

// export type JobType =
//   | 'full_time'
//   | 'part_time'
//   | 'contract'
//   | 'temporary'
//   | 'internship'

// export type ExperienceLevel =
//   | 'entry'
//   | 'mid'
//   | 'senior'
//   | 'lead'
//   | 'executive'

// /**
//  * Derived UI status — not stored on the backend.
//  * Computed client-side from is_active + is_published.
//  *
//  *   Active  = is_active=true  + is_published=true
//  *   Draft   = is_active=true  + is_published=false
//  *   Paused  = is_active=false + any is_published
//  *   Closed  = reserved for future use
//  */
// export type DerivedJobStatus = 'Active' | 'Paused' | 'Draft' | 'Closed'

// // ─────────────────────────────────────────────────────────────────────────────
// // Backend model — raw API response
// // ─────────────────────────────────────────────────────────────────────────────

// /**
//  * Raw job post returned by the API.
//  *
//  * `id` is always present on API responses.  All other fields may be absent
//  * depending on the serializer used (summary vs full) and the user's role.
//  *
//  * Do NOT add UI-derived fields (status string, salary string, match_score)
//  * here — those belong on `UIJobPost`.
//  */
// export interface JobPost {
//   // ── Identity ────────────────────────────────────────────────────────────────
//   id: string
//   slug?: string                   // read-only, auto-generated

//   // ── Staff-only (not exposed to candidates / public) ──────────────────────────
//   recruiter?: string              // UUID → User
//   recruiter_name?: string         // recruiter.get_full_name(), read-only

//   // ── Core ────────────────────────────────────────────────────────────────────
//   title: string
//   description?: string
//   company_name: string
//   department?: string
//   location?: string
//   remote?: boolean
//   job_type?: JobType
//   experience_level?: ExperienceLevel

//   // ── Compensation ─────────────────────────────────────────────────────────────
//   salary_min?: number | null
//   salary_max?: number | null
//   currency?: string               // default: 'EUR'

//   // ── Content arrays ──────────────────────────────────────────────────────────
//   responsibilities?: string[]
//   requirements?: string[]
//   benefits?: string[]
//   required_skills?: string[]

//   // ── Scheduling ───────────────────────────────────────────────────────────────
//   deadline?: string | null        // ISO 8601

//   // ── Status flags (recruiter/admin only) ──────────────────────────────────────
//   is_active?: boolean
//   is_published?: boolean

//   // ── Aggregate — visible to all; individual records are access-controlled ─────
//   applications_count?: number     // read-only, cached

//   // ── AI (read-only) ───────────────────────────────────────────────────────────
//   ai_summary?: string | null

//   // ── Timestamps (read-only) ───────────────────────────────────────────────────
//   created_at?: string
//   updated_at?: string
// }

// /**
//  * Summary shape returned to unauthenticated / public users.
//  * Corresponds to `JobPostSummarySerializer`.
//  * No recruiter info, no is_published, no descriptions.
//  */
// export interface JobPostSummary
//   extends Pick<
//     JobPost,
//     | 'id' | 'slug' | 'title' | 'company_name' | 'location' | 'remote'
//     | 'job_type' | 'experience_level' | 'salary_min' | 'salary_max'
//     | 'currency' | 'deadline' | 'is_active' | 'created_at'
//   > {
//   id: string
//   slug: string
//   title: string
//   company_name: string
//   location: string
//   remote: boolean
//   job_type: JobType
//   experience_level: ExperienceLevel
//   salary_min: number | null
//   salary_max: number | null
//   currency: string
//   deadline: string | null
//   is_active: boolean
//   created_at: string
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // Match breakdown — candidate context only
// // ─────────────────────────────────────────────────────────────────────────────

// /**
//  * Match breakdown — populated from `JobMatchScore` in candidate views only.
//  * Never shown to other candidates, staff, or unauthenticated users.
//  */
// export interface MatchBreakdown {
//   /** pgvector cosine similarity [0–1] */
//   similarity_score: number
//   /** Normalised cross-encoder rerank score [0–1] */
//   rerank_score: number
//   /** Weighted aggregate ranking score [0–1] */
//   ranking_score: number
//   /** LLM confidence in its assessment [0–1] */
//   confidence: number
//   /** Whether the LLM review pass has completed */
//   llm_reviewed: boolean
//   /** LLM-identified candidate strengths for this role */
//   strengths: string[]
//   /** LLM-identified skill / experience gaps */
//   gaps: string[]
//   /** 'strong_match' | 'match' | 'weak_match' | 'no_match' */
//   recommendation: string
//   /** 2–3 sentence LLM justification */
//   justification?: string
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // UI shape — component-facing, role-aware
// // ─────────────────────────────────────────────────────────────────────────────

// /**
//  * Normalised job post used by all UI components.
//  *
//  * Built from `JobPost` via `toUIJobPost()`.  Components accept `UIJobPost`
//  * rather than the raw `JobPost` so they never deal with optional-hell or
//  * raw enum values — all presentation decisions are resolved here.
//  *
//  * Access-control semantics per field:
//  *   applications_count  — always present (aggregate only, never individual records)
//  *   match_score / match_breakdown — undefined unless userRole === 'candidate'
//  *   is_published / recruiter_name — undefined unless userRole is staff
//  *   saved / applied               — undefined unless userRole === 'candidate'
//  */
// export interface UIJobPost {
//   // ── Always present ─────────────────────────────────────────────────────────
//   id: string
//   title: string
//   company_name: string
//   location: string
//   remote: boolean
//   /** Human-readable label, e.g. 'Full-time' */
//   job_type: string
//   /** Derived from is_active + is_published */
//   status: DerivedJobStatus
//   /** Aggregate application count — never individual records */
//   applications_count: number

//   // ── Presentation helpers ─────────────────────────────────────────────────────
//   /** Formatted salary string, e.g. '$60,000 – $85,000'. undefined when not set. */
//   salary?: string
//   /** Raw values preserved for filter / sort */
//   salary_min?: number | null
//   salary_max?: number | null
//   currency?: string
//   /** Human-readable experience level label, e.g. 'Senior' */
//   experience_level?: string
//   /** Alias for experience_level — consumed by JobCard */
//   seniority_level?: string

//   // ── Content ──────────────────────────────────────────────────────────────────
//   department?: string
//   description?: string
//   responsibilities?: string[]
//   requirements?: string[]
//   benefits?: string[]
//   /** required_skills from backend — aliased for JobCard / ViewJobDialog */
//   skills_required: string[]
//   deadline?: string | null
//   ai_summary?: string | null
//   slug?: string
//   created_at?: string
//   updated_at?: string

//   // ── Staff-only (undefined for candidates / public) ───────────────────────────
//   recruiter?: string
//   recruiter_name?: string
//   is_active?: boolean
//   is_published?: boolean

//   // ── Candidate-only (undefined for staff / public) ────────────────────────────
//   /**
//    * AI match percentage 0–100.
//    * Populated only when the component is rendered in a candidate context
//    * from `JobMatchScore.match_percentage`.
//    */
//   match_score?: number
//   /**
//    * Detailed AI breakdown.
//    * Populated only in candidate context from `JobMatchScore`.
//    * Interviewers receive this via the application detail view, not the job list.
//    */
//   match_breakdown?: MatchBreakdown
//   /** Whether the authenticated candidate has saved this job */
//   saved?: boolean
//   /** Whether the authenticated candidate has already applied */
//   applied?: boolean
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // Request bodies
// // ─────────────────────────────────────────────────────────────────────────────

// /** Body for POST /api/v1/jobs/. Corresponds to `JobPostCreateSerializer`. */
// export interface CreateJobPostBody {
//   title: string
//   description: string
//   company_name: string
//   department?: string
//   location?: string
//   remote?: boolean
//   job_type?: JobType
//   experience_level?: ExperienceLevel
//   salary_min?: number | null
//   salary_max?: number | null
//   currency?: string
//   responsibilities?: string[]
//   requirements?: string[]
//   benefits?: string[]
//   required_skills?: string[]
//   deadline?: string | null
// }

// /** Body for PATCH /api/v1/jobs/{id}/ — all fields optional */
// export type UpdateJobPostBody = Partial<CreateJobPostBody>

// // ─────────────────────────────────────────────────────────────────────────────
// // Query parameters
// // ─────────────────────────────────────────────────────────────────────────────

// export interface JobFilters {
//   search?: string
//   ordering?:
//     | 'created_at' | '-created_at'
//     | 'deadline'   | '-deadline'
//     | 'salary_min' | '-salary_min'
//     | 'salary_max' | '-salary_max'
//   job_type?: JobType | JobType[]
//   experience_level?: ExperienceLevel | ExperienceLevel[]
//   location?: string | string[]
//   department?: string | string[]
//   is_active?: boolean
//   is_published?: boolean
//   salary_min_gte?: number
//   salary_max_lte?: number
//   deadline_after?: string
//   page?: number
//   page_size?: number
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // Response shapes
// // ─────────────────────────────────────────────────────────────────────────────

// export interface MessageResponse {
//   message: string
// }

// /**
//  * Pipeline summary — recruiter / admin only.
//  * Exposes aggregate stage counts; never individual application records.
//  */
// export interface PipelineSummary {
//   job_id: string
//   title: string
//   total_applications: number
//   by_stage: Partial<Record<ApplicationStage, number>>
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // Label maps
// // ─────────────────────────────────────────────────────────────────────────────

// export const JOB_TYPE_LABELS: Record<JobType, string> = {
//   full_time:  'Full-time',
//   part_time:  'Part-time',
//   contract:   'Contract',
//   temporary:  'Temporary',
//   internship: 'Internship',
// }

// export const EXPERIENCE_LEVEL_LABELS: Record<ExperienceLevel, string> = {
//   entry:     'Entry Level',
//   mid:       'Mid Level',
//   senior:    'Senior',
//   lead:      'Lead',
//   executive: 'Executive',
// }

// /** Reverse map: human label → backend job_type value */
// export const JOB_TYPE_BY_LABEL: Record<string, JobType> = Object.fromEntries(
//   (Object.entries(JOB_TYPE_LABELS) as [JobType, string][]).map(([k, v]) => [v, k]),
// )

// // ─────────────────────────────────────────────────────────────────────────────
// // Transform helpers
// // ─────────────────────────────────────────────────────────────────────────────

// /** Derive DerivedJobStatus from backend boolean flags */
// export function deriveJobStatus(
//   post: Pick<JobPost, 'is_active' | 'is_published'>,
// ): DerivedJobStatus {
//   if (post.is_active && post.is_published)  return 'Active'
//   if (post.is_active && !post.is_published) return 'Draft'
//   if (!post.is_active)                      return 'Paused'
//   return 'Closed'
// }

// /** Format salary range as a human-readable string */
// export function formatSalary(
//   min?: number | null,
//   max?: number | null,
//   currency = 'EUR',
// ): string | undefined {
//   if (min == null && max == null) return undefined
//   const fmt = (v: number) =>
//     new Intl.NumberFormat('en-US', {
//       style: 'currency',
//       currency,
//       maximumFractionDigits: 0,
//     }).format(v)
//   if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`
//   if (min != null) return `From ${fmt(min)}`
//   if (max != null) return `Up to ${fmt(max)}`
// }

// export interface FiltersState {
//   searchTerm:       string
//   setSearchTerm:    (v: string) => void
//   statusFilter:     string[]
//   setStatusFilter:  React.Dispatch<React.SetStateAction<string[]>>
//   locationFilter:   string[]
//   setLocationFilter: React.Dispatch<React.SetStateAction<string[]>>
//   typeFilter:       string[]
//   setTypeFilter:    React.Dispatch<React.SetStateAction<string[]>>
//   departmentFilter: string[]
//   setDepartmentFilter: React.Dispatch<React.SetStateAction<string[]>>
//   ordering:         string
//   setOrdering:      (v: string) => void
//   clearFilters:     () => void
//   hasActiveFilters: boolean
// }

// /**
//  * Convert a raw API `JobPost` to the normalised `UIJobPost`.
//  *
//  * Candidate-specific fields (match_score, match_breakdown, saved, applied)
//  * are injected via `candidateExtras` by the calling hook/component, keeping
//  * this function free of any data-fetching concerns.
//  */
// export function toUIJobPost(
//   post: JobPost,
//   candidateExtras?: {
//     match_score?: number
//     match_breakdown?: MatchBreakdown
//     saved?: boolean
//     applied?: boolean
//   },
// ): UIJobPost {
//   const jobTypeLabel = post.job_type
//     ? (JOB_TYPE_LABELS[post.job_type] ?? post.job_type)
//     : ''
//   const expLabel = post.experience_level
//     ? (EXPERIENCE_LEVEL_LABELS[post.experience_level] ?? post.experience_level)
//     : undefined

//   return {
//     id:                post.id,
//     title:             post.title,
//     company_name:      post.company_name,
//     location:          post.location ?? '',
//     remote:            post.remote ?? false,
//     job_type:          jobTypeLabel,
//     experience_level:  expLabel,
//     seniority_level:   expLabel,
//     status:            deriveJobStatus(post),
//     salary:            formatSalary(post.salary_min, post.salary_max, post.currency),
//     salary_min:        post.salary_min,
//     salary_max:        post.salary_max,
//     currency:          post.currency,
//     department:        post.department,
//     description:       post.description,
//     responsibilities:  post.responsibilities  ?? [],
//     requirements:      post.requirements      ?? [],
//     benefits:          post.benefits          ?? [],
//     skills_required:   post.required_skills   ?? [],
//     deadline:          post.deadline,
//     created_at:        post.created_at,
//     updated_at:        post.updated_at,
//     slug:              post.slug,
//     ai_summary:        post.ai_summary,
//     applications_count: post.applications_count ?? 0,
//     // Staff-only — undefined for candidates / public
//     recruiter:         post.recruiter,
//     recruiter_name:    post.recruiter_name,
//     is_active:         post.is_active,
//     is_published:      post.is_published,
//     // Candidate extras — only set when explicitly provided
//     match_score:       candidateExtras?.match_score,
//     match_breakdown:   candidateExtras?.match_breakdown,
//     saved:             candidateExtras?.saved,
//     applied:           candidateExtras?.applied,
//   }
// }

// /**
//  * Build a `UIJobPost` from a `JobMatchScore` for the candidate Recommended tab.
//  * Uses the nested `job_detail` from the serializer; populates match data from score.
//  */
// export function matchScoreToUIJobPost(score: JobMatchScore): UIJobPost {
//   const job = score.job_detail
//   return {
//     id:               job.id,
//     title:            job.title,
//     company_name:     job.company_name,
//     location:         job.location ?? '',
//     remote:           false,
//     job_type:         JOB_TYPE_LABELS[job.job_type as JobType] ?? job.job_type ?? '',
//     status:           job.is_published ? 'Active' : 'Paused',
//     salary:           formatSalary(job.salary_min ?? undefined, job.salary_max ?? undefined),
//     salary_min:       job.salary_min,
//     salary_max:       job.salary_max,
//     skills_required:  [],
//     applications_count: 0,
//     responsibilities: [],
//     requirements:     [],
//     benefits:         [],
//     match_score:      score.match_percentage ?? Math.round(score.ranking_score * 100),
//     match_breakdown: {
//       similarity_score: score.similarity_score,
//       rerank_score:     score.rerank_score,
//       ranking_score:    score.ranking_score,
//       llm_reviewed:     score.llm_reviewed,
//       justification:    score.justification,
//       strengths:        score.strengths,
//       gaps:             score.gaps,
//       recommendation:   score.recommendation,
//       confidence:       score.confidence,
//     },
//   }
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // Misc
// // ─────────────────────────────────────────────────────────────────────────────

// export type JobsNotificationType = 'new_job_posted'
// export interface FeatureDisabledError { detail: string }
// export type ValidationError = Record<string, string[]>