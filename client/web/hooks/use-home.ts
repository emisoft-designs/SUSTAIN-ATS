"use client"

import { useQuery } from "@tanstack/react-query"
import { homeService } from "@/services/home.service"
import { QUERY_KEYS, STALE_TIMES, POLL_INTERVALS } from "@/constants"

/**
 * Fetch aggregated platform KPIs for the home dashboard.
 *
 * @param refresh  Pass true to bypass the server-side Redis cache (admin/board/super_admin only).
 * @param polling  Set true to auto-refresh every minute — useful for live admin dashboards.
 */
export function usePlatformStats(options?: { refresh?: boolean; polling?: boolean }) {
    return useQuery({
        queryKey:        QUERY_KEYS.home.stats(),
        queryFn:         () => homeService.getPlatformStats(options?.refresh ?? false),
        staleTime:       STALE_TIMES.MEDIUM,
        refetchInterval: options?.polling ? POLL_INTERVALS.DASHBOARD : false,
    })
}
