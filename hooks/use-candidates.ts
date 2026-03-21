"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { candidateService } from "@/services/candidate.service"
import { QUERY_KEYS, STALE_TIMES, AUTH_TOKEN_KEY } from "@/constants"
import type {
    CandidateFilters,
    VerificationFilters,
    CVProcessingUpdate,
    CVProcessingStep,
} from "@/types/candidate.types"
import type {
    CandidateProfileUpdatePayload,
    CandidateSkillCreatePayload,
    CandidateSkillUpdatePayload,
    WorkExperiencePayload,
    EducationPayload,
    ProjectPayload,
    CertificationPayload,
    CandidateLanguagePayload,
    CandidateVideoPayload,
} from "@/types/candidate.types"

// ─────────────────────────────────────────────────────────────────────────────
// Profiles
// ─────────────────────────────────────────────────────────────────────────────

export function useCandidateProfiles(params?: CandidateFilters) {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.list(params),
        queryFn:   () => candidateService.listProfiles(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCandidateProfile(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.detail(id),
        queryFn:   () => candidateService.getProfile(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

/** Authenticated candidate's own full profile. */
export function useMyProfile() {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.myProfile(),
        queryFn:   () => candidateService.getMyProfile(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateCandidateProfile() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: CandidateProfileUpdatePayload) =>
            candidateService.createProfile(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.all })
        },
    })
}

export function useUpdateCandidateProfile() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: CandidateProfileUpdatePayload }) =>
            candidateService.updateProfile(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.candidates.detail(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useUpdateMyProfile() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: CandidateProfileUpdatePayload) =>
            candidateService.updateMyProfile(data),
        onSuccess: (updated) => {
            queryClient.setQueryData(QUERY_KEYS.candidates.myProfile(), updated)
        },
    })
}

export function useDeleteCandidateProfile() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => candidateService.deleteProfile(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.candidates.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.all })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Skills
// ─────────────────────────────────────────────────────────────────────────────

export function useCandidateSkills() {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.skills(),
        queryFn:   () => candidateService.listSkills(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateSkill() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: CandidateSkillCreatePayload) =>
            candidateService.createSkill(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.skills() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useUpdateSkill() {
    const queryClient = useQueryClient()
    return useMutation({
        // Use CandidateSkillUpdatePayload (level + years_experience only).
        // Never send skill_id or skill_name on a PATCH — the skill FK is
        // immutable and those fields trigger the create-only validation.
        mutationFn: ({ id, data }: { id: string; data: CandidateSkillUpdatePayload }) =>
            candidateService.updateSkill(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.skills() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useDeleteSkill() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => candidateService.deleteSkill(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.candidates.skill(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.skills() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Work Experience
// ─────────────────────────────────────────────────────────────────────────────

export function useCandidateExperiences() {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.experiences(),
        queryFn:   () => candidateService.listExperiences(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateExperience() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: WorkExperiencePayload) => candidateService.createExperience(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.experiences() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useUpdateExperience() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<WorkExperiencePayload> }) =>
            candidateService.updateExperience(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.experiences() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useDeleteExperience() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => candidateService.deleteExperience(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.experiences() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Education
// ─────────────────────────────────────────────────────────────────────────────

export function useCandidateEducation() {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.educations(),
        queryFn:   () => candidateService.listEducation(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateEducation() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: EducationPayload) => candidateService.createEducation(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.educations() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useUpdateEducation() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<EducationPayload> }) =>
            candidateService.updateEducation(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.educations() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useDeleteEducation() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => candidateService.deleteEducation(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.educations() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Projects
// ─────────────────────────────────────────────────────────────────────────────

export function useCandidateProjects() {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.projects(),
        queryFn:   () => candidateService.listProjects(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateProject() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: ProjectPayload) => candidateService.createProject(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.projects() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useUpdateProject() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<ProjectPayload> }) =>
            candidateService.updateProject(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.projects() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useDeleteProject() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => candidateService.deleteProject(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.projects() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Certifications
// ─────────────────────────────────────────────────────────────────────────────

export function useCandidateCertifications() {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.certifications(),
        queryFn:   () => candidateService.listCertifications(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateCertification() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: CertificationPayload) => candidateService.createCertification(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.certifications() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useUpdateCertification() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<CertificationPayload> }) =>
            candidateService.updateCertification(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.certifications() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useDeleteCertification() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => candidateService.deleteCertification(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.certifications() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Languages
// ─────────────────────────────────────────────────────────────────────────────

export function useCandidateLanguages() {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.languages(),
        queryFn:   () => candidateService.listLanguages(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateLanguage() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: CandidateLanguagePayload) => candidateService.createLanguage(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.languages() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useUpdateLanguage() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<CandidateLanguagePayload> }) =>
            candidateService.updateLanguage(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.languages() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

export function useDeleteLanguage() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => candidateService.deleteLanguage(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.languages() })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Videos
// ─────────────────────────────────────────────────────────────────────────────

export function useCandidateVideos() {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.videos(),
        queryFn:   () => candidateService.listVideos(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useUploadVideo() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: CandidateVideoPayload) => candidateService.uploadVideo(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.videos() })
        },
    })
}

export function useDeleteVideo() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => candidateService.deleteVideo(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.videos() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Verification — internal staff
// ─────────────────────────────────────────────────────────────────────────────

export function useCandidateVerifications(params?: VerificationFilters) {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.verifications(params as Record<string, unknown>),
        queryFn:   () => candidateService.listVerifications(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCandidateVerification(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.verification(id),
        queryFn:   () => candidateService.getVerification(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useRecheckVerification() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, force = false }: { id: string; force?: boolean }) =>
            candidateService.recheckVerification(id, force),
        onSuccess: (_data, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.verification(id) })
        },
    })
}

export function useOverrideVerification() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string
            payload: Parameters<typeof candidateService.overrideVerification>[1]
        }) => candidateService.overrideVerification(id, payload),
        onSuccess: (_data, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.verification(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.verifications() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Verification — candidate self-service
// ─────────────────────────────────────────────────────────────────────────────

export function useMyVerification() {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.myVerification(),
        queryFn:   () => candidateService.getMyVerification(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useRequestMyRecheck() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: () => candidateService.requestMyRecheck(),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myVerification() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Document upload / delete
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Upload a CV/resume file.
 *
 * Usage:
 *   const { mutate, isPending } = useUploadResume()
 *   mutate({ file, onProgress: (pct) => setUploadPct(pct) })
 *
 * Invalidates myProfile on success (resume_url refreshed).
 */
export function useUploadResume() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ file, onProgress }: { file: File; onProgress?: (pct: number) => void }) =>
            candidateService.uploadResume(file, onProgress),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

/**
 * Upload a cover letter file.
 */
export function useUploadCoverLetter() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ file, onProgress }: { file: File; onProgress?: (pct: number) => void }) =>
            candidateService.uploadCoverLetter(file, onProgress),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

/** Remove the stored resume from the profile. */
export function useDeleteResume() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: () => candidateService.deleteResume(),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

/** Remove the stored cover letter from the profile. */
export function useDeleteCoverLetter() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: () => candidateService.deleteCoverLetter(),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// CV Processing — real-time WebSocket progress
// ─────────────────────────────────────────────────────────────────────────────

const WS_BASE =
    (process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000")
        .replace(/^http/, 'ws')
        .replace(/\/api\/v1\/?$/, '')

/**
 * Subscribes to the server-side CV processing pipeline progress.
 *
 * Call `startListening()` immediately after the resume upload mutation
 * succeeds.  The hook will:
 *   - Connect to  ws://.../ws/cv-processing/?token=<jwt>
 *   - Parse incoming { type: "cv_progress", payload } messages
 *   - Invalidate the profile query when step === "complete"
 *   - Automatically disconnect on complete / error / unmount
 *
 * Returns `{ state, startListening, reset }`.
 *   state.step      – current pipeline step
 *   state.progress  – 0–100
 *   state.message   – human-readable description
 */
export function useCVProcessingSocket() {
    const queryClient = useQueryClient()
    const wsRef       = useRef<WebSocket | null>(null)

    const [state, setState] = useState<CVProcessingUpdate>({
        step:     'idle',
        progress: 0,
        message:  '',
    })
    const stepRef = useRef(state.step)

    const disconnect = useCallback(() => {
        if (wsRef.current) {
            wsRef.current.onclose   = null
            wsRef.current.onmessage = null
            wsRef.current.onerror   = null
            if (wsRef.current.readyState === WebSocket.OPEN ||
                wsRef.current.readyState === WebSocket.CONNECTING) {
                wsRef.current.close()
            }
            wsRef.current = null
        }
    }, [])

    const startListening = useCallback(() => {
        disconnect() // close any previous connection

        const token = typeof window !== 'undefined'
            ? localStorage.getItem(AUTH_TOKEN_KEY)
            : null

        if (!token) return

        const url = `${WS_BASE}/ws/cv-processing/?token=${encodeURIComponent(token)}`
        const ws  = new WebSocket(url)
        wsRef.current = ws

        ws.onopen = () => {
            setState({ step: 'downloading', progress: 5, message: 'Connecting to processing pipeline...' })
        }

        ws.onmessage = (event) => {
            try {
                const msg = JSON.parse(event.data as string)
                if (msg.type === 'cv_progress') {
                    const payload = msg.payload as CVProcessingUpdate
                    setState(payload)

                    if (payload.step === 'complete') {
                        // Refresh profile so new skills / experience appear immediately
                        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })
                        setTimeout(disconnect, 1500)
                    }
                    if (payload.step === 'error') {
                        setTimeout(disconnect, 2000)
                    }
                }
            } catch { /* ignore malformed frames */ }
        }

        ws.onerror = () => {
            // WebSocket unavailable (e.g. server running without ASGI/Daphne).
            // CV is still being processed in the background via Celery.
            setState({ step: 'error', progress: 0, message: 'Progress tracking unavailable. Your CV is still being processed in the background.' })
        }

        ws.onclose = (ev) => {
            // Unexpected close (not initiated by us) — use stepRef to avoid stale closure
            if (ev.code !== 1000 && stepRef.current !== 'complete' && stepRef.current !== 'error') {
                setState(prev => ({ ...prev, step: 'error', message: 'Progress tracking disconnected. Your CV is still being processed in the background.' }))
            }
        }
    }, [disconnect, queryClient]) // eslint-disable-line react-hooks/exhaustive-deps

    // Keep stepRef in sync so ws.onclose always sees the latest step
    useEffect(() => { stepRef.current = state.step }, [state.step])

    // Clean up on unmount
    useEffect(() => () => disconnect(), [disconnect])

    const reset = useCallback(() => {
        disconnect()
        setState({ step: 'idle', progress: 0, message: '' })
    }, [disconnect])

    return { state, startListening, reset }
}

// ─────────────────────────────────────────────────────────────────────────────
// CV generation (structured data for print/export)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetches structured profile data for CV generation.
 * The frontend renders the CV and uses the browser's print API for PDF export.
 * Enabled only when `enabled` is true (call on demand).
 */
export function useGenerateCVData(enabled: boolean) {
    return useQuery({
        queryKey:  QUERY_KEYS.candidates.myProfile(),
        queryFn:   () => candidateService.getGeneratedCVData(),
        enabled,
        staleTime: 0,   // always fresh when printing
    })
}

/**
 * Generate an ATS-optimised professional summary from the candidate's
 * existing profile data.  Returns { bio: string }.
 *
 * Usage:
 *   const { mutate, isPending } = useGenerateBio()
 *   mutate(undefined, { onSuccess: ({ bio }) => setFormData(p => ({ ...p, bio })) })
 */
/** Generate an ATS-optimised professional summary from the candidate's profile. */
export function useGenerateBio() {
    return useMutation({
        mutationFn: () => candidateService.generateBio(),
    })
}