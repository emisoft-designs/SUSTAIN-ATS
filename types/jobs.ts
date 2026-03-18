// /**
//  * @/types/jobs — UI-facing Job type
//  *
//  * The backend stores jobs as `JobPost` (see @/types/jobs.types.ts) with
//  * snake_case, machine-readable values.  The UI components (JobCard,
//  * JobsList, ViewJobDialog, etc.) were built against this richer `Job` type
//  * that has:
//  *   • Human-readable labels  (job_type → type: 'Full-time')
//  *   • Derived status string  (is_active + is_published → status: 'Active')
//  *   • Formatted salary range (salary_min + salary_max → salary: '$60k – $80k')
//  *   • Aliased field names    (required_skills → skills_required)
//  *
//  * Use `jobPostToJob()` to convert a backend `JobPost` to this UI type.
//  * Use `matchScoreToJob()` to produce a partial Job from a `JobMatchScore`
//  * (for the candidate Recommended tab — only key fields are populated).
//  */

// import type { JobPost, MatchBreakdown } from "@/types/jobs.types"
// import type { JobMatchScore } from "@/types/matching.types"

// // ─────────────────────────────────────────────────────────────────────────────
// // Job — UI type
// // ─────────────────────────────────────────────────────────────────────────────

// export interface Job {
//     id: string
//     title: string
//     slug: string
//     description: string
//     department: string
//     company_name?: string
//     location: string
//     remote: boolean
//     /** Human-readable: 'Full-time' | 'Part-time' | 'Contract' | 'Temporary' | 'Internship' */
//     job_type: string
//     /** Derived: 'Active' | 'Paused' | 'Closed' | 'Draft' */
//     status: string
//     /** Formatted salary range or undefined if not set. */
//     salary?: string
//     skills_required: string[]
//     /** Human-readable experience level: 'Entry Level' | 'Mid Level' | 'Senior' | … */
//     seniority_level?: string
//     experience_required?: number
//     created_at?: string /** Job Post date */
//     updated_at?: string
//     deadline?: string
//     applicants: number
//     responsibilities: string[]
//     requirements: string[]
//     benefits: string[]
//     /** AI-generated one-liner summary (optional, backend may not populate). */
//     ai_summary?: string
//     keywords?: string[]
//     saved?: boolean
//     applied?: boolean
//     match_score?: number
//     match_breakdown?: MatchBreakdown

    
//     // Fields from JobPost
//     experience_level?: string
//     currency?: string
//     required_skills?: string[]
//     is_active?: boolean
// }


// // ─────────────────────────────────────────────────────────────────────────────
// // Label maps
// // ─────────────────────────────────────────────────────────────────────────────

// const JOB_TYPE_LABELS: Record<string, string> = {
//     full_time:  "Full-time",
//     part_time:  "Part-time",
//     contract:   "Contract",
//     temporary:  "Temporary",
//     internship: "Internship",
// }

// const EXPERIENCE_LEVEL_LABELS: Record<string, string> = {
//     entry:     "Entry Level",
//     mid:       "Mid Level",
//     senior:    "Senior",
//     lead:      "Lead",
//     executive: "Executive",
// }

// // Reverse map: human label → backend job_type value (used when sending filters)
// export const JOB_TYPE_BY_LABEL: Record<string, string> = Object.fromEntries(
//     Object.entries(JOB_TYPE_LABELS).map(([k, v]) => [v, k]),
// )

// // ─────────────────────────────────────────────────────────────────────────────
// // Helpers
// // ─────────────────────────────────────────────────────────────────────────────

// function deriveStatus(post: JobPost): string {
//     if (post.is_active && post.is_published)  return "Active"
//     if (post.is_active && !post.is_published) return "Paused"
//     if (!post.is_active && post.is_published) return "Closed"
//     return "Draft"
// }

// function formatSalary(
//     min?: number,
//     max?: number,
//     currency = "USD",
// ): string | undefined {
//     if (min == null && max == null) return undefined
//     const fmt = (v: number) =>
//         new Intl.NumberFormat("en-US", {
//             style:               "currency",
//             currency,
//             maximumFractionDigits: 0,
//         }).format(v)
//     if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`
//     if (min != null) return `From ${fmt(min)}`
//     if (max != null) return `Up to ${fmt(max)}`
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // Transforms
// // ─────────────────────────────────────────────────────────────────────────────

// /** Convert a backend JobPost to the UI Job shape. */
// export function jobPostToJob(post: JobPost): Job {
//     return {
//         id:               post.id,
//         recruiter:        post.recruiter,
//         title:            post.title,
//         slug:             post.slug,
//         description:      post.description,
//         department:       post.department,
//         company_name:     post.company_name,
//         location:         post.location,
//         remote:           post.remote,
//         job_type:         JOB_TYPE_LABELS[post.job_type] ?? post.job_type,
//         status:           deriveStatus(post),
//         salary:           formatSalary(post.salary_min, post.salary_max, post.currency),
//         skills_required:  post.required_skills ?? [],
//         seniority_level:  EXPERIENCE_LEVEL_LABELS[post.experience_level] ?? post.experience_level,
//         created_at:       post.created_at,
//         deadline:         post.deadline,
//         applicants:       post.applications_count,
//         responsibilities: post.responsibilities ?? [],
//         requirements:     post.requirements ?? [],
//         benefits:         post.benefits ?? [],
//         saved:            post.saved,
//         is_published:     post.is_published,
//         applications_count: post.applications_count,
//         applied:          post.applied,
//         match_score:      post.match_score,
//         match_breakdown:  post.match_breakdown,
//         ai_summary:       post.ai_summary,
//     }
// }

// /**
//  * Build a lightweight Job from a JobMatchScore (candidate Recommended tab).
//  * Uses the nested `job_detail` object returned by the API.
//  * `match_score` is expressed as a percentage (0–100).
//  */
// export function matchScoreToJob(score: JobMatchScore): Job {
//     const job = score.job_detail
//     return {
//         id:               job.id,
//         title:            job.title,
//         slug:             "",
//         description:      "",
//         department:       "",
//         company_name:     job.company_name,
//         location:         job.location,
//         remote:           false,
//         is_published:     job.is_published |,
//         job_type:         JOB_TYPE_LABELS[job.job_type ?? ""] ?? job.job_type ?? "",
//         status:           job.is_published ? "Active" : "Paused",
//         salary:           formatSalary(job.salary_min ?? undefined, job.salary_max ?? undefined),
//         skills_required:  [],
//         applicants:       0,
//         responsibilities: [],
//         requirements:     [],
//         benefits:         [],
//         // match_percentage comes from the serializer (0–100); fall back to ranking_score * 100
//         match_score:      score.match_percentage ?? Math.round(score.ranking_score * 100),
//         match_breakdown: {
//             similarity_score: score.similarity_score,
//             rerank_score:     score.rerank_score,
//             ranking_score:    score.ranking_score,
//             llm_reviewed:     score.llm_reviewed,
//             justification:    score.justification,
//             strengths:        score.strengths,
//             gaps:             score.gaps,
//             recommendation:   score.recommendation,
//             confidence:       score.confidence,
//         },
//     }
// }

// export interface Job extends JobPost {
//   // any Job-specific extras
//   match_score?: number
//   match_breakdown?: MatchBreakdown | undefined
// }