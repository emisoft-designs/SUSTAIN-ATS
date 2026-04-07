"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { analyticsService } from "@/services/analytics.service"
import { QUERY_KEYS, STALE_TIMES, POLL_INTERVALS } from "@/constants"
import type {
    AuditLogFilters,
    FinancialPeriodPayload,
    BoardReportPayload,
} from "@/services/analytics.service"

// ─────────────────────────────────────────────────────────────────────────────
// Dashboards
// ─────────────────────────────────────────────────────────────────────────────

export function useAdminStats() {
    return useQuery({
        queryKey:        QUERY_KEYS.analytics.adminStats(),
        queryFn:         () => analyticsService.getAdminStats(),
        staleTime:       STALE_TIMES.SHORT,
        refetchInterval: POLL_INTERVALS.DASHBOARD,
    })
}

export function useRecruiterDashboard() {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.recruiterDashboard(),
        queryFn:   () => analyticsService.getRecruiterDashboard(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCandidateDashboard() {
    return useQuery({
        queryKey:        QUERY_KEYS.analytics.candidateDashboard(),
        queryFn:         () => analyticsService.getCandidateDashboard(),
        staleTime:       STALE_TIMES.MEDIUM,
        refetchInterval: POLL_INTERVALS.DASHBOARD,
    })
}

export function useRecruitmentFunnel(jobId?: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.recruitmentFunnel(jobId),
        queryFn:   () => analyticsService.getRecruitmentFunnel(jobId ? { job_id: jobId } : undefined),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// System Health
// ─────────────────────────────────────────────────────────────────────────────

export function useSystemHealth() {
    return useQuery({
        queryKey:        QUERY_KEYS.analytics.systemHealth(),
        queryFn:         () => analyticsService.getSystemHealth(),
        staleTime:       STALE_TIMES.SHORT,
        refetchInterval: POLL_INTERVALS.DASHBOARD,
    })
}

export function useSystemHealthHistory(params?: { limit?: number }) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.systemHealthHistory(params),
        queryFn:   () => analyticsService.getSystemHealthHistory(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Platform + Funnel
// ─────────────────────────────────────────────────────────────────────────────

export function usePlatformHistory(params?: { days?: number }) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.platform(params),
        queryFn:   () => analyticsService.getPlatformHistory(params),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useFunnelAnalytics(jobId?: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.funnel(jobId),
        queryFn:   () => analyticsService.getFunnelAnalytics(jobId ? { job_id: jobId } : undefined),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useMatchingAnalytics() {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.matching(),
        queryFn:   () => analyticsService.getMatchingAnalytics(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Audit Logs
// ─────────────────────────────────────────────────────────────────────────────

export function useAuditLogs(params?: AuditLogFilters) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.auditLogs(params as Record<string, unknown>),
        queryFn:   () => analyticsService.listAuditLogs(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useAuditLog(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.auditLog(id),
        queryFn:   () => analyticsService.getAuditLog(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Hiring Metrics
// ─────────────────────────────────────────────────────────────────────────────

export function useHiringMetrics(months?: number) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.hiringMetrics(months),
        queryFn:   () => analyticsService.getHiringMetrics(months ? { months } : undefined),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useHiringMetricsSnapshots(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.hiringSnapshots(params),
        queryFn:   () => analyticsService.listHiringMetricsSnapshots(params),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useHiringMetricsSnapshot(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.hiringSnapshot(id),
        queryFn:   () => analyticsService.getHiringMetricsSnapshot(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Board Analytics
// ─────────────────────────────────────────────────────────────────────────────

export function useWorkforceInsights() {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.workforce(),
        queryFn:   () => analyticsService.getWorkforce(),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useDiversityMetrics() {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.diversity(),
        queryFn:   () => analyticsService.getDiversity(),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useFinancialImpact(months?: number) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.financialImpact(months),
        queryFn:   () => analyticsService.getFinancialImpact(months ? { months } : undefined),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useRecruiterPerformance(year?: number, month?: number) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.recruiterPerformance(year, month),
        queryFn:   () => analyticsService.getRecruiterPerformance({ year, month }),
        staleTime: STALE_TIMES.LONG,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Financial Periods CRUD
// ─────────────────────────────────────────────────────────────────────────────

export function useFinancialPeriods(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.financialPeriods(),
        queryFn:   () => analyticsService.listFinancialPeriods(params),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useFinancialPeriod(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.financialPeriod(id),
        queryFn:   () => analyticsService.getFinancialPeriod(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

export function useCreateFinancialPeriod() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: FinancialPeriodPayload) => analyticsService.createFinancialPeriod(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics.financialPeriods() })
            // Creating a period invalidates the cached financial impact totals.
            queryClient.invalidateQueries({ queryKey: ["analytics", "financialImpact"] })
        },
    })
}

export function useUpdateFinancialPeriod() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<FinancialPeriodPayload> }) =>
            analyticsService.updateFinancialPeriod(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.analytics.financialPeriod(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics.financialPeriods() })
        },
    })
}

export function useDeleteFinancialPeriod() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => analyticsService.deleteFinancialPeriod(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.analytics.financialPeriod(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics.financialPeriods() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Board Reports
// ─────────────────────────────────────────────────────────────────────────────

export function useBoardReports(params?: { status?: string; report_type?: string }) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.boardReports(params),
        queryFn:   () => analyticsService.listBoardReports(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useBoardReport(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.analytics.boardReport(id),
        queryFn:   () => analyticsService.getBoardReport(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

/** Queue async report generation. Invalidates the list so the new entry appears. */
export function useGenerateBoardReport() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: BoardReportPayload) => analyticsService.generateBoardReport(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics.boardReports() })
        },
    })
}

export function useDeleteBoardReport() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => analyticsService.deleteBoardReport(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.analytics.boardReport(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics.boardReports() })
        },
    })
}
