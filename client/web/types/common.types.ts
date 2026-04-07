// client/types/common.types.ts

// ── Pagination & API ──────────────────────────────────────────────────────────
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
 