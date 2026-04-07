"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { interviewerService } from "@/services/interviewer.service"
import { QUERY_KEYS, STALE_TIMES } from "@/constants"
import type {
    InterviewFilters,
    LiveInterview,
    InterviewerCompany,
    InterviewerCompanyWritePayload,
    AiChatResponse,
} from "@/types/interview.types"
import type {
    ScheduleLivePayload,
    HumanScorePayload,
    AssessmentSubmitAnswer,
    InterviewerProfileUpdatePayload,
} from "@/services/interviewer.service"

// ─────────────────────────────────────────────────────────────────────────────
// Interview Processes
// ─────────────────────────────────────────────────────────────────────────────

export function useInterviewProcesses(filters?: InterviewFilters) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.processes(filters),
        queryFn:   () => interviewerService.listProcesses(filters as Record<string, unknown>),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useInterviewProcess(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.process(id),
        queryFn:   () => interviewerService.getProcess(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

/** Interviewer selects which AI-generated questions to use for a process. */
export function useSelectInterviewQuestions() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ processId, questionIds }: { processId: string; questionIds: string[] }) =>
            interviewerService.selectQuestions(processId, questionIds),
        onSuccess: (_data, { processId }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.process(processId) })
        },
    })
}

/** Schedule a live interview session for a process with proposed time slots. */
export function useScheduleLiveInterview() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ processId, payload }: { processId: string; payload: ScheduleLivePayload }) =>
            interviewerService.scheduleLiveInterview(processId, payload),
        onSuccess: (created, { processId }) => {
            queryClient.setQueryData(QUERY_KEYS.interviews.liveDetail(created.id), created)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.process(processId) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.live() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Live Interviews
// ─────────────────────────────────────────────────────────────────────────────

export function useLiveInterviews(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.live(params),
        queryFn:   () => interviewerService.listLiveInterviews(params),
        staleTime: STALE_TIMES.SHORT,
    })
}

export function useLiveInterview(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.liveDetail(id),
        queryFn:   () => interviewerService.getLiveInterview(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.SHORT,
    })
}

export function useUpdateLiveInterview() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<LiveInterview> }) =>
            interviewerService.updateLiveInterview(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.interviews.liveDetail(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.all })
        },
    })
}

export function useDeleteLiveInterview() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => interviewerService.deleteLiveInterview(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.interviews.liveDetail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.live() })
        },
    })
}

/** Candidate selects a preferred time slot from the proposed options. */
export function useSelectInterviewSlot() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ interviewId, slotId }: { interviewId: string; slotId: string }) =>
            interviewerService.selectSlot(interviewId, slotId),
        onSuccess: (_data, { interviewId }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.liveDetail(interviewId) })
        },
    })
}

/** Candidate submits a reschedule request. */
export function useRequestReschedule() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ interviewId, reason }: { interviewId: string; reason: string }) =>
            interviewerService.requestReschedule(interviewId, reason),
        onSuccess: (_data, { interviewId }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.rescheduleReqs(interviewId) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.liveDetail(interviewId) })
        },
    })
}

/** Interviewer submits their human score (0–10) for a live interview. */
export function useSubmitHumanScore() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ interviewId, payload }: { interviewId: string; payload: HumanScorePayload }) =>
            interviewerService.submitHumanScore(interviewId, payload),
        onSuccess: (updated, { interviewId }) => {
            queryClient.setQueryData(QUERY_KEYS.interviews.liveDetail(interviewId), updated)
        },
    })
}

export function useRescheduleRequests(interviewId: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.rescheduleReqs(interviewId),
        queryFn:   () => interviewerService.listRescheduleRequests(interviewId),
        enabled:   !!interviewId,
        staleTime: STALE_TIMES.SHORT,
    })
}

export function useApproveRescheduleRequest() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ interviewId, requestId }: { interviewId: string; requestId: string }) =>
            interviewerService.approveRescheduleRequest(interviewId, requestId),
        onSuccess: (_data, { interviewId }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.rescheduleReqs(interviewId) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.liveDetail(interviewId) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.live() })
        },
    })
}

export function useRejectRescheduleRequest() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ interviewId, requestId }: { interviewId: string; requestId: string }) =>
            interviewerService.rejectRescheduleRequest(interviewId, requestId),
        onSuccess: (_data, { interviewId }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.rescheduleReqs(interviewId) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.liveDetail(interviewId) })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Written Assessments
// ─────────────────────────────────────────────────────────────────────────────

export function useWrittenAssessments(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.assessments(params),
        queryFn:   () => interviewerService.listAssessments(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useWrittenAssessment(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.assessment(id),
        queryFn:   () => interviewerService.getAssessment(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

/** Candidate submits answers for a written assessment. */
export function useSubmitAssessment() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ assessmentId, answers }: { assessmentId: string; answers: AssessmentSubmitAnswer[] }) =>
            interviewerService.submitAssessment(assessmentId, answers),
        onSuccess: (updated, { assessmentId }) => {
            queryClient.setQueryData(QUERY_KEYS.interviews.assessment(assessmentId), updated)
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Interviewer Profiles
// ─────────────────────────────────────────────────────────────────────────────

export function useInterviewerProfiles(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.interviewerProfiles(params),
        queryFn:   () => interviewerService.listInterviewerProfiles(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useInterviewerProfile(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.interviewerProfile(id),
        queryFn:   () => interviewerService.getInterviewerProfile(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useMyInterviewerProfile() {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.myInterviewerProfile(),
        queryFn:   () => interviewerService.getMyInterviewerProfile(),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useUpdateMyInterviewerProfile() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: InterviewerProfileUpdatePayload) =>
            interviewerService.updateMyInterviewerProfile(data),
        onSuccess: (updated) => {
            queryClient.setQueryData(QUERY_KEYS.interviews.myInterviewerProfile(), updated)
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Interviewer Companies
// ─────────────────────────────────────────────────────────────────────────────

/** List all interviewer/consulting companies. Open to any authenticated user. */
export function useInterviewerCompanies(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.companies(params),
        queryFn:   () => interviewerService.listInterviewerCompanies(params),
        staleTime: STALE_TIMES.LONG,
    })
}

/** Retrieve a single interviewer company by ID. */
export function useInterviewerCompany(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.interviews.company(id),
        queryFn:   () => interviewerService.getInterviewerCompany(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

/** Admin: create a new consulting company record. */
export function useCreateInterviewerCompany() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: InterviewerCompanyWritePayload) =>
            interviewerService.createInterviewerCompany(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.companies() })
        },
    })
}

/** Admin: partial-update a consulting company record. */
export function useUpdateInterviewerCompany() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<InterviewerCompanyWritePayload> }) =>
            interviewerService.updateInterviewerCompany(id, data),
        onSuccess: (updated: InterviewerCompany, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.interviews.company(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.companies() })
        },
    })
}

/** Admin: permanently delete a consulting company record. */
export function useDeleteInterviewerCompany() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => interviewerService.deleteInterviewerCompany(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.interviews.company(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.interviews.companies() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// AI Interview Assistant
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Send a message to the AI interview assistant (internal staff only).
 * Returns a markdown explanation and an array of generated interview questions.
 */
export function useAiChat() {
    return useMutation({
        mutationFn: (message: string) => interviewerService.aiChat(message),
    })
}
