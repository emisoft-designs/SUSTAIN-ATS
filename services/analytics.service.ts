// client/services/analytics.service.ts
import apiClient from "../lib/api-client"
import { PaginatedResponse } from "@/types/common.types"
import {
    SystemStats,
    FunnelData,
    HiringMetrics,
    WorkforceInsights,
    DiversityMetrics,
    FinancialImpact,
    BoardReport,
    RecruitmentFunnelData,
    RecruiterDashboardData,
    CandidateDashboardData,
} from "@/types/analytics.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET /api/v1/analytics/admin/stats/
// GET /api/v1/analytics/recruiter-dashboard/
// GET /api/v1/analytics/candidate-dashboard/
// GET /api/v1/analytics/recruitment-funnel/
// GET /api/v1/analytics/system-health/
// GET /api/v1/analytics/system-health/history/
// GET /api/v1/analytics/platform/
// GET /api/v1/analytics/funnel/
// GET /api/v1/analytics/matching/
// GET /api/v1/analytics/audit-logs/
// GET /api/v1/analytics/audit-logs/{id}/
// GET /api/v1/analytics/hiring-metrics/
// GET /api/v1/analytics/hiring-metrics-snapshots/
// GET /api/v1/analytics/hiring-metrics-snapshots/{id}/
// GET /api/v1/analytics/workforce/
// GET /api/v1/analytics/diversity/
// GET /api/v1/analytics/financial-impact/
// GET|POST   /api/v1/analytics/financial-periods/
// GET|PATCH|DELETE /api/v1/analytics/financial-periods/{id}/
// GET /api/v1/analytics/recruiter-performance/
// GET /api/v1/analytics/board-reports/
// GET /api/v1/analytics/board-reports/{id}/
// POST /api/v1/analytics/board-reports/generate/
// DELETE /api/v1/analytics/board-reports/{id}/

// ── Local types ───────────────────────────────────────────────────────────────

export interface AdminStats {
    total_users: number
    total_candidates: number
    total_recruiters: number
    active_jobs: number
    total_applications: number
    hired_this_month: number
    pending_verifications: number
}

export interface SystemHealthSnapshot {
    status: "healthy" | "degraded" | "down"
    database: "ok" | "degraded" | "down"
    redis: "ok" | "degraded" | "down"
    celery: "ok" | "degraded" | "down"
    supabase: "ok" | "degraded" | "down"
    checked_at: string
}

export interface SystemHealthHistoryEntry extends SystemHealthSnapshot {
    id: string
    created_at: string
}

export interface PlatformSnapshot {
    snapshot_date: string
    total_candidates: number
    total_recruiters: number
    total_jobs: number
    total_applications: number
    hired_to_date: number
}

export interface FunnelAnalytics {
    job_id: string | null
    total: number
    stages: Array<{ stage: string; count: number; conversion_rate: number | null }>
}

export interface MatchingAnalytics {
    total_match_scores: number
    computed: number
    avg_vector_score: number
    avg_ranking_score: number
    llm_reviewed: number
    top_match_threshold: number
}

export interface AuditLogEntry {
    id: string
    actor: { id: string; email: string }
    action: string
    category: string
    resource_type: string
    resource_id: string
    details: Record<string, unknown>
    created_at: string
}

export interface AuditLogFilters {
    category?: string
    actor_id?: string
    resource_type?: string
    action?: string
    date_from?: string
    date_to?: string
    page?: number
}

export interface HiringMetricsReport {
    period_months: number
    total_hired: number
    avg_time_to_hire_days: number
    offer_acceptance_rate: number
    by_month: Array<{ month: string; hired: number; avg_days: number }>
}

export interface HiringMetricsSnapshot {
    id: string
    [key: string]: unknown
}

export interface WorkforceReport {
    total_employees: number
    by_department: Record<string, number>
    by_level: Record<string, number>
    by_location: Record<string, number>
}

export interface DiversityReport {
    pipeline_diversity: Record<string, Record<string, number>>
    representation_index: number
}

export interface FinancialImpactReport {
    total_recruitment_cost: number
    cost_per_hire: number
    roi_percentage: number
    by_month: Array<{ month: string; cost: number; hires: number }>
}

export interface FinancialPeriod {
    id: string
    period: string
    total_spend: number
    headcount_target: number
    notes: string
    created_at: string
    updated_at: string
}

export interface FinancialPeriodPayload {
    period: string
    total_spend: number
    headcount_target?: number
    notes?: string
}

export interface RecruiterPerformanceEntry {
    recruiter: { id: string; full_name: string }
    total_hires: number
    avg_time_to_hire_days: number
    offer_acceptance_rate: number
    active_jobs: number
}

export interface BoardReportPayload {
    title: string
    period: string
    report_type: "hiring" | "workforce" | "diversity" | "financial" | "full"
}

export interface GenerateBoardReportResponse {
    message: string
    data: { id: string; status: string }
}

export const analyticsService = {

    // ── Dashboards ────────────────────────────────────────────────────────────

    /** Live platform KPIs for the admin dashboard (internal staff). Cached 1 min. */
    async getAdminStats(): Promise<AdminStats> {
        return apiClient.get("/analytics/admin/stats/")
    },

    /** Recruiter's own job and application statistics. */
    async getRecruiterDashboard(): Promise<RecruiterDashboardData> {
        return apiClient.get("/analytics/recruiter-dashboard/")
    },

    /** Candidate's own application statistics. */
    async getCandidateDashboard(): Promise<CandidateDashboardData> {
        return apiClient.get("/analytics/candidate-dashboard/")
    },

    /** Pipeline stage counts across all jobs or a specific job (internal). */
    async getRecruitmentFunnel(
        params?: { job_id?: string }
    ): Promise<RecruitmentFunnelData> {
        return apiClient.get("/analytics/recruitment-funnel/", { params })
    },

    // ── System health ─────────────────────────────────────────────────────────

    /** Current platform service health snapshot (internal). Cached 1 min. */
    async getSystemHealth(): Promise<SystemHealthSnapshot> {
        return apiClient.get("/analytics/system-health/")
    },

    /** Last N health snapshots for trend charting (internal). */
    async getSystemHealthHistory(
        params?: { limit?: number }
    ): Promise<SystemHealthHistoryEntry[]> {
        return apiClient.get("/analytics/system-health/history/", { params })
    },

    // ── Platform stats history ─────────────────────────────────────────────────

    /** Last N daily platform snapshots (internal). */
    async getPlatformHistory(
        params?: { days?: number }
    ): Promise<PlatformSnapshot[]> {
        return apiClient.get("/analytics/platform/", { params })
    },

    // ── Funnel & matching ─────────────────────────────────────────────────────

    /** Stage-to-stage conversion rates (internal). Cached 5 min. */
    async getFunnelAnalytics(
        params?: { job_id?: string }
    ): Promise<FunnelAnalytics> {
        return apiClient.get("/analytics/funnel/", { params })
    },

    /** AI matching quality statistics (internal). Cached 5 min. */
    async getMatchingAnalytics(): Promise<MatchingAnalytics> {
        return apiClient.get("/analytics/matching/")
    },

    // ── Audit logs ────────────────────────────────────────────────────────────

    async listAuditLogs(
        params?: AuditLogFilters
    ): Promise<PaginatedResponse<AuditLogEntry>> {
        return apiClient.get("/analytics/audit-logs/", { params })
    },

    async getAuditLog(id: string): Promise<AuditLogEntry> {
        return apiClient.get(`/analytics/audit-logs/${id}/`)
    },

    // ── Hiring metrics ────────────────────────────────────────────────────────

    /** Board-level hiring performance metrics. Cached 5 min. */
    async getHiringMetrics(
        params?: { months?: number }
    ): Promise<HiringMetricsReport> {
        return apiClient.get("/analytics/hiring-metrics/", { params })
    },

    async listHiringMetricsSnapshots(
        params?: Record<string, unknown>
    ): Promise<PaginatedResponse<HiringMetricsSnapshot>> {
        return apiClient.get("/analytics/hiring-metrics-snapshots/", { params })
    },

    async getHiringMetricsSnapshot(id: string): Promise<HiringMetricsSnapshot> {
        return apiClient.get(`/analytics/hiring-metrics-snapshots/${id}/`)
    },

    // ── Board analytics ───────────────────────────────────────────────────────

    /** Headcount and department breakdown (internal). Cached 1 hour. */
    async getWorkforce(): Promise<WorkforceReport> {
        return apiClient.get("/analytics/workforce/")
    },

    /** Anonymised D&I pipeline metrics (internal). Cached 1 hour. */
    async getDiversity(): Promise<DiversityReport> {
        return apiClient.get("/analytics/diversity/")
    },

    /** Aggregated recruitment cost and ROI (internal). Cached 1 hour. */
    async getFinancialImpact(
        params?: { months?: number }
    ): Promise<FinancialImpactReport> {
        return apiClient.get("/analytics/financial-impact/", { params })
    },

    // ── Financial periods CRUD ─────────────────────────────────────────────────

    async listFinancialPeriods(
        params?: Record<string, unknown>
    ): Promise<PaginatedResponse<FinancialPeriod>> {
        return apiClient.get("/analytics/financial-periods/", { params })
    },

    async createFinancialPeriod(
        data: FinancialPeriodPayload
    ): Promise<FinancialPeriod> {
        return apiClient.post("/analytics/financial-periods/", data)
    },

    async getFinancialPeriod(id: string): Promise<FinancialPeriod> {
        return apiClient.get(`/analytics/financial-periods/${id}/`)
    },

    async updateFinancialPeriod(
        id: string,
        data: Partial<FinancialPeriodPayload>
    ): Promise<FinancialPeriod> {
        return apiClient.patch(`/analytics/financial-periods/${id}/`, data)
    },

    async deleteFinancialPeriod(id: string): Promise<void> {
        return apiClient.delete(`/analytics/financial-periods/${id}/`)
    },

    // ── Recruiter performance ─────────────────────────────────────────────────

    /** Recruiter leaderboard for the board dashboard (internal). Cached 1 hour. */
    async getRecruiterPerformance(
        params?: { year?: number; month?: number }
    ): Promise<RecruiterPerformanceEntry[]> {
        return apiClient.get("/analytics/recruiter-performance/", { params })
    },

    // ── Board reports ─────────────────────────────────────────────────────────

    async listBoardReports(
        params?: { status?: string; report_type?: string }
    ): Promise<BoardReport[]> {
        return apiClient.get("/analytics/board-reports/", { params })
    },

    async getBoardReport(id: string): Promise<BoardReport> {
        return apiClient.get(`/analytics/board-reports/${id}/`)
    },

    /** Queue a board report for async generation. Returns 202 with id+status. */
    async generateBoardReport(
        data: BoardReportPayload
    ): Promise<GenerateBoardReportResponse> {
        return apiClient.post("/analytics/board-reports/generate/", data)
    },

    async deleteBoardReport(id: string): Promise<void> {
        return apiClient.delete(`/analytics/board-reports/${id}/`)
    },
}
