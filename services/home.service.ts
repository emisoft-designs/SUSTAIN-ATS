// client/services/home.service.ts
import apiClient from "../lib/api-client"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET /api/v1/home/stats/   aggregated platform KPIs (cached 5 min)
//   ?refresh=1              bypass cache (admin/super_admin/board only)

export interface PlatformStats {
    users: {
        total_candidates: number
        total_recruiters: number
        total_interviewers: number
        total_admins: number
        active_users: number
        new_this_month: number
    }
    jobs: {
        total_jobs: number
        active_jobs: number
        published_jobs: number
        jobs_this_month: number
    }
    applications: {
        total_applications: number
        active_applications: number
        hired_total: number
        rejected_total: number
        withdrawn_total: number
        application_to_hire_ratio: number
        by_stage: Record<string, number>
    }
    interviews: {
        total_processes: number
        completed_processes: number
        pending_assessments: number
        scheduled_live_interviews: number
    }
    matching: {
        total_match_scores: number
        computed_scores: number
        avg_ranking_score: number
        llm_reviewed: number
    }
    onboarding: {
        total_processes: number
        in_progress: number
        completed: number
        blocked: number
    }
}

export const homeService = {
    /** Get aggregated platform KPIs. Pass refresh=true to bypass cache (admin/board only). */
    async getPlatformStats(refresh = false): Promise<PlatformStats> {
        return apiClient.get("/home/stats/", { params: refresh ? { refresh: 1 } : undefined })
    },
}
