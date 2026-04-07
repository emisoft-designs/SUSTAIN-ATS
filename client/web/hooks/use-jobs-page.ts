'use client'

import { useState, useMemo, useCallback, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { useJobs, useDeleteJob } from '@/hooks/use-jobs'
import { useMyRecommendedJobs } from '@/hooks/use-matching'
import { useCreateApplication } from '@/hooks/use-applications'
import { useAuth } from '@/hooks/use-auth'
import {
  toUIJobPost,
  matchScoreToUIJobPost,
  JOB_TYPE_BY_LABEL,
} from '@/types'
import type { UIJobPost, JobPost, JobFilters, FiltersState } from '@/types' 

// ─────────────────────────────────────────────────────────────────────────────
// Local types
// ─────────────────────────────────────────────────────────────────────────────

export type JobsUserRole = 'candidate' | 'recruiter' | 'admin' | 'interviewer' | 'board'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const PAGE_SIZE = 12

// ─────────────────────────────────────────────────────────────────────────────
// Internal filter-state hook
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Encapsulates all filter state for the jobs page.
 * `queryFilters` is the subset sent to the backend; `statusFilter` is kept
 * client-side because DerivedJobStatus is computed after the fetch.
 *
 * The `ordering` field in `JobFilters` only supports certain values. Sort
 * options like 'title' or '-applications_count' are not in that union, so we
 * type `ordering` as `string` locally and cast when building queryFilters,
 * letting the server ignore unsupported values gracefully.
 */
function useJobFilters(initialSearch = '') {
  const [searchTerm,       setSearchTerm]       = useState(initialSearch)
  const [statusFilter,     setStatusFilter]      = useState<string[]>([])
  const [locationFilter,   setLocationFilter]    = useState<string[]>([])
  const [typeFilter,       setTypeFilter]        = useState<string[]>([])
  const [departmentFilter, setDepartmentFilter]  = useState<string[]>([])
  const [ordering,         setOrdering]          = useState<string>('-created_at')
  const [page,             setPage]              = useState(1)

  // Auto-reset to page 1 whenever filter terms change
  useEffect(() => { setPage(1) }, [searchTerm, locationFilter, typeFilter, departmentFilter, ordering])

  const clearFilters = useCallback(() => {
    setSearchTerm('')
    setStatusFilter([])
    setLocationFilter([])
    setTypeFilter([])
    setDepartmentFilter([])
    setOrdering('-created_at')
    setPage(1)
  }, [])

  const hasActiveFilters =
    !!searchTerm ||
    statusFilter.length > 0 ||
    locationFilter.length > 0 ||
    typeFilter.length > 0 ||
    departmentFilter.length > 0

  /**
   * Build the backend query params.
   * - `statusFilter` is omitted — DerivedJobStatus is a client-side concept.
   * - `typeFilter` values are human labels ('Full-time') mapped to backend
   *   enum values ('full_time') via JOB_TYPE_BY_LABEL.
   * - `ordering` is cast to `JobFilters['ordering']`; any values not in the
   *   union (e.g. 'title') are passed through and ignored by the server.
   */
  const queryFilters = useMemo<JobFilters>(() => ({
    ...(searchTerm              && { search:     searchTerm }),
    ...(locationFilter.length   && { location:   locationFilter }),
    ...(typeFilter.length       && {
      job_type: typeFilter.map((l) => JOB_TYPE_BY_LABEL[l] ?? l) as JobFilters['job_type'],
    }),
    ...(departmentFilter.length && { department: departmentFilter }),
    ordering:  ordering as JobFilters['ordering'],
    page,
    page_size: PAGE_SIZE,
  }), [searchTerm, locationFilter, typeFilter, departmentFilter, ordering, page])

  return {
    searchTerm,       setSearchTerm,
    statusFilter,     setStatusFilter,
    locationFilter,   setLocationFilter,
    typeFilter,       setTypeFilter,
    departmentFilter, setDepartmentFilter,
    ordering,         setOrdering,
    page,             setPage,
    clearFilters,
    hasActiveFilters,
    queryFilters,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Main page hook
// ─────────────────────────────────────────────────────────────────────────────

/**
 * `useJobsPage` — all state, queries, mutations, and handlers for the jobs
 * page. Must be called inside a `<Suspense>` boundary because it calls
 * `useSearchParams()`.
 */
export function useJobsPage() {
  const { user, isAuthenticated } = useAuth()
  const userRole    = (user?.role ?? 'candidate') as JobsUserRole
  const isRecruiter = isAuthenticated && (userRole === 'recruiter' || userRole === 'admin')
  const isCandidate = isAuthenticated && userRole === 'candidate'

  // Read ?search= written by the dashboard global search bar
  const searchParams  = useSearchParams()
  const initialSearch = searchParams.get('search') ?? ''

  // ── UI state ───────────────────────────────────────────────────────────────
  const [activeTab,    setActiveTab]    = useState('all')
  const [selectedJobs, setSelectedJobs] = useState<string[]>([])

  // ── Modal / sheet state ────────────────────────────────────────────────────
  const [viewingJob,    setViewingJob]    = useState<UIJobPost | null>(null)
  const [quickApplyJob, setQuickApplyJob] = useState<UIJobPost | null>(null)
  const [matchScoreJob, setMatchScoreJob] = useState<UIJobPost | null>(null)
  const [isApplied,     setIsApplied]     = useState(false)
  const [isCreateOpen,  setIsCreateOpen]  = useState(false)

  /**
   * id → raw JobPost lookup so we can pass the raw shape to CreateJobSheet
   * when the recruiter clicks "Edit" on a UIJobPost card. CreateJobSheet
   * reads raw field names (required_skills, not skills_required).
   */
  const [rawJobsById, setRawJobsById] = useState<Map<string, JobPost>>(new Map())
  const [editingRaw,  setEditingRaw]  = useState<JobPost | null>(null)

  // ── Filters ────────────────────────────────────────────────────────────────
  const filters = useJobFilters(initialSearch)

  // ── Queries ────────────────────────────────────────────────────────────────
  const {
    data: jobsResponse,
    isLoading,
    isFetching,
    isError,
  } = useJobs(filters.queryFilters)

  const recommendedQuery = useMyRecommendedJobs(isCandidate)

  // ── Data transforms ────────────────────────────────────────────────────────

  const rawResults = jobsResponse?.results ?? []

  /**
   * Convert raw API responses to UIJobPost at the page boundary.
   * Candidate-specific extras (match_score, saved, applied) are not injected
   * here for the "all jobs" list — they come from the recommended tab where
   * we have full JobMatchScore objects.
   */
  const jobs = useMemo(
    () => rawResults.map((post) => toUIJobPost(post)),
    // We deliberately depend on rawResults (the array ref from the API
    // response) rather than spreading into deps to avoid re-running the memo
    // on every render. jobsResponse identity drives this correctly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [jobsResponse],
  )

  /**
   * Rebuild the raw-lookup map in a separate effect to avoid the
   * "setState during render" anti-pattern of calling setRawJobsById inside
   * useMemo.
   */
  useEffect(() => {
    if (!jobsResponse?.results) return
    setRawJobsById(new Map(jobsResponse.results.map((j) => [j.id, j])))
  }, [jobsResponse])

  const totalCount  = jobsResponse?.count ?? 0
  const totalPages  = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  // Client-side status filter — DerivedJobStatus is computed, not a backend field
  const filteredJobs = useMemo(() => {
    if (filters.statusFilter.length === 0) return jobs
    return jobs.filter((j) => filters.statusFilter.includes(j.status))
  }, [jobs, filters.statusFilter])

  /**
   * Recommended tab — each JobMatchScore carries full match data.
   * matchScoreToUIJobPost populates match_score + match_breakdown.
   */
  const recommendedJobs = useMemo(
    () => (recommendedQuery.data ?? []).map(matchScoreToUIJobPost),
    [recommendedQuery.data],
  )

  // ── Mutations ──────────────────────────────────────────────────────────────
  const deleteJobMutation         = useDeleteJob()
  const createApplicationMutation = useCreateApplication()

  // ── Selection helpers ──────────────────────────────────────────────────────
  const toggleSelect = useCallback((id: string) =>
    setSelectedJobs((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    ), [])

  const clearSelection = useCallback(() => setSelectedJobs([]), [])

  // ── Handlers ───────────────────────────────────────────────────────────────

  /** Candidate clicks "Apply Now" on a job card or the view-job dialog. */
  const handleQuickApply = useCallback((job: UIJobPost) => {
    setIsApplied(!!job.applied)
    setQuickApplyJob(job)
  }, [])

  /**
   * Recruiter clicks "Edit". Resolves UIJobPost → raw JobPost via the lookup
   * map so CreateJobSheet receives `required_skills` (not `skills_required`).
   */
  const handleEdit = useCallback((job: UIJobPost) => {
    const raw = rawJobsById.get(job.id) ?? null
    setEditingRaw(raw)
  }, [rawJobsById])

  const handleSendApplication = useCallback(async (notes?: string) => {
    if (!quickApplyJob) return
    try {
      await createApplicationMutation.mutateAsync({
        job:           quickApplyJob.id,
        ...(notes && { cover_letter: notes }),
      })
      setIsApplied(true)
    } catch {
      // Errors surfaced via toast in the mutation's onError handler
    }
  }, [quickApplyJob, createApplicationMutation])

  /** Bulk delete selected jobs — recruiter / admin only. */
  const handleBulkDelete = useCallback(() => {
    selectedJobs.forEach((id) => deleteJobMutation.mutate(id))
    clearSelection()
  }, [selectedJobs, deleteJobMutation, clearSelection])

  const handleDeleteJob = useCallback((id: string) => {
    deleteJobMutation.mutate(id)
  }, [deleteJobMutation])

  const handleCloseQuickApply = useCallback(() => {
    setQuickApplyJob(null)
    setIsApplied(false)
  }, [])

  const handleCloseSheet = useCallback((open: boolean) => {
    if (!open) {
      setIsCreateOpen(false)
      setEditingRaw(null)
    }
  }, [])

  const handleSheetSuccess = useCallback(() => {
    setIsCreateOpen(false)
    setEditingRaw(null)
  }, [])

  // ── FiltersState prop object for <JobFiltersSidebar /> ───────────────────────────
  const filtersState: FiltersState = {
    searchTerm:          filters.searchTerm,
    setSearchTerm:       filters.setSearchTerm,
    statusFilter:        filters.statusFilter,
    setStatusFilter:     filters.setStatusFilter,
    locationFilter:      filters.locationFilter,
    setLocationFilter:   filters.setLocationFilter,
    typeFilter:          filters.typeFilter,
    setTypeFilter:       filters.setTypeFilter,
    departmentFilter:    filters.departmentFilter,
    setDepartmentFilter: filters.setDepartmentFilter,
    ordering:            filters.ordering,
    setOrdering:         filters.setOrdering,
    clearFilters:        filters.clearFilters,
    hasActiveFilters:    filters.hasActiveFilters,
  }

  return {
    // Auth
    user,
    isAuthenticated,
    userRole,
    isRecruiter,
    isCandidate,

    // UI
    activeTab,     setActiveTab,
    selectedJobs,

    // Modals
    viewingJob,    setViewingJob,
    quickApplyJob,
    matchScoreJob, setMatchScoreJob,
    isApplied,
    isCreateOpen,  setIsCreateOpen,
    editingRaw,

    // Data
    filteredJobs,
    recommendedJobs,
    totalCount,
    totalPages,
    isLoading,
    isFetching,
    isError,
    recommendedQuery,

    // Pagination
    page:    filters.page,
    setPage: filters.setPage,

    // Mutations
    createApplicationMutation,

    // Handlers
    toggleSelect,
    clearSelection,
    handleQuickApply,
    handleEdit,
    handleSendApplication,
    handleBulkDelete,
    handleDeleteJob,
    handleCloseQuickApply,
    handleCloseSheet,
    handleSheetSuccess,

    // Filters
    filtersState,
    hasActiveFilters: filters.hasActiveFilters,
    clearFilters:     filters.clearFilters,
  }
}