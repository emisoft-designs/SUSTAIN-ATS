// ── Pagination & API ──────────────────────────────────────────────────────────

import { ApplicationStage, ApplicationStatus } from "./applications.types"
import { AuthUser } from "./auth.types"
import { JobPost, JobPostSummary } from "./jobs.types"

/**
 * Paginated list response for `GET /api/v1/jobs/`.
 * `results` type depends on auth state.
 */
export interface PaginatedResponse<T> {
  count: number
  next?: string | null
  previous?: string | null
  results: T[]
}

export interface ApiError {
  detail?: string
  message?: string
  [key: string]: unknown
}

export interface TableColumn<T> {
  key: keyof T | string
  header: string
  sortable?: boolean
  render?: (row: T) => React.ReactNode
}

// ── Filters ───────────────────────────────────────────────────────────────────

export interface JobFilters {
  search?: string
  job_type?: string | string[]
  experience_level?: string | string[]
  location?: string | string[]
  department?: string | string[]
  is_active?: boolean
  is_published?: boolean
  salary_min?: number
  salary_max?: number
  ordering?: string
  page?: number
  page_size?: number
}

export interface ApplicationFilters {
  stage?: ApplicationStage
  status?: ApplicationStatus
  job_id?: string
  ordering?: string
  page?: number
}

export interface CandidateFilters {
  search?: string
  stage?: ApplicationStage
  job_id?: string
  min_score?: number
  max_score?: number
  ordering?: string
  page?: number
}

// ─── System / Audit ───────────────────────────────────────────────────────────
export interface AuditLog {
  id: string
  actor: AuthUser
  action: string
  resource_type: string
  resource_id: string
  details: Record<string, unknown>
  ip_address: string
  created_at: string
}

export interface SystemHealth {
  database: "healthy" | "degraded" | "down"
  cache: "healthy" | "degraded" | "down"
  queue: "healthy" | "degraded" | "down"
  storage: "healthy" | "degraded" | "down"
  ai_service: "healthy" | "degraded" | "down"
  uptime_hours: number
  active_connections: number
  queue_depth: number
}

export interface TrendSeries {
  date: string
  value: number
  label?: string
}


/** Unauthenticated list response */
export type PublicJobListResponse = PaginatedResponse<JobPostSummary>;
 
/** Authenticated list response */
export type AuthJobListResponse = PaginatedResponse<JobPost>;
 