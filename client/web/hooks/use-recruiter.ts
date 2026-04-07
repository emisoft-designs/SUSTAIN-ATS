"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { recruiterService } from "@/services/recruiter.service"
import { QUERY_KEYS, STALE_TIMES } from "@/constants"
import type { CompanyPayload, RecruiterProfilePayload, HiringTeamPayload } from "@/services/recruiter.service"

// ─────────────────────────────────────────────────────────────────────────────
// Companies
// ─────────────────────────────────────────────────────────────────────────────

export function useCompanies(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.recruiters.companyList(params),
        queryFn:   () => recruiterService.listCompanies(params),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useCompany(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.recruiters.companyDetail(id),
        queryFn:   () => recruiterService.getCompany(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

export function useCreateCompany() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: CompanyPayload) => recruiterService.createCompany(data),
        onSuccess: (created) => {
            queryClient.setQueryData(QUERY_KEYS.recruiters.companyDetail(created.id), created)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recruiters.companies() })
        },
    })
}

export function useUpdateCompany() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: CompanyPayload }) =>
            recruiterService.updateCompany(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.recruiters.companyDetail(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recruiters.companies() })
        },
    })
}

export function useDeleteCompany() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => recruiterService.deleteCompany(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.recruiters.companyDetail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recruiters.companies() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Recruiter Profiles
// ─────────────────────────────────────────────────────────────────────────────

export function useRecruiterProfiles(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.recruiters.profileList(params),
        queryFn:   () => recruiterService.listProfiles(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useRecruiterProfile(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.recruiters.profileDetail(id),
        queryFn:   () => recruiterService.getProfile(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateRecruiterProfile() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: RecruiterProfilePayload) => recruiterService.createProfile(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recruiters.profiles() })
        },
    })
}

export function useUpdateRecruiterProfile() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: RecruiterProfilePayload }) =>
            recruiterService.updateProfile(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.recruiters.profileDetail(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recruiters.profiles() })
        },
    })
}

export function useDeleteRecruiterProfile() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => recruiterService.deleteProfile(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.recruiters.profileDetail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recruiters.profiles() })
        },
    })
}

export function useMyRecruiterProfile() {
    return useQuery({
        queryKey:  QUERY_KEYS.recruiters.myProfile(),
        queryFn:   () => recruiterService.getMyProfile(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useUpdateMyRecruiterProfile() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: RecruiterProfilePayload) => recruiterService.updateMyProfile(data),
        onSuccess: (updated) => {
            queryClient.setQueryData(QUERY_KEYS.recruiters.myProfile(), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recruiters.profiles() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Hiring Teams
// ─────────────────────────────────────────────────────────────────────────────

export function useHiringTeams(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.recruiters.teamList(params),
        queryFn:   () => recruiterService.listTeams(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useHiringTeam(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.recruiters.teamDetail(id),
        queryFn:   () => recruiterService.getTeam(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateHiringTeam() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: HiringTeamPayload) => recruiterService.createTeam(data),
        onSuccess: (created) => {
            queryClient.setQueryData(QUERY_KEYS.recruiters.teamDetail(created.id), created)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recruiters.teams() })
        },
    })
}

export function useUpdateHiringTeam() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<HiringTeamPayload> }) =>
            recruiterService.updateTeam(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.recruiters.teamDetail(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recruiters.teams() })
        },
    })
}

export function useDeleteHiringTeam() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => recruiterService.deleteTeam(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.recruiters.teamDetail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recruiters.teams() })
        },
    })
}

/** Replace the full member list of a team (backend uses set-replacement semantics). */
export function useSetTeamMembers() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ teamId, memberIds }: { teamId: string; memberIds: string[] }) =>
            recruiterService.setTeamMembers(teamId, memberIds),
        onSuccess: (updated, { teamId }) => {
            queryClient.setQueryData(QUERY_KEYS.recruiters.teamDetail(teamId), updated)
        },
    })
}
