// client/app/(home)/jobs/page.tsx
'use client'

import { useState, useMemo, useCallback, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { Plus, LayoutGrid, List, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { JobsFilters } from '@/components/jobs/filters'
import { JobsList } from '@/components/jobs/jobs-list'
import { ViewJobDialog } from '@/components/jobs/view-job-modal'
import { QuickApplyModal } from '@/components/jobs/quick-apply-modal'
import { CreateJobSheet } from '@/components/jobs/job-create-form'
import { useJobs, useDeleteJob } from '@/hooks/use-jobs'
import { useMyRecommendedJobs } from '@/hooks/use-matching'
import { useCreateApplication } from '@/hooks/use-applications'
import { useAuth } from '@/hooks/use-auth'
import {
  toUIJobPost,
  matchScoreToUIJobPost,
  JOB_TYPE_BY_LABEL,
} from '@/types'
import type { UIJobPost, JobPost, JobFilters } from '@/types'
import type { FiltersState } from '@/components/jobs/filters'
import { cn } from '@/lib/utils'
import Navbar from '@/components/landing/navbar'
import Footer from '@/components/landing/footer'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type ViewMode = 'grid' | 'list'
type UserRole = 'candidate' | 'recruiter' | 'admin' | 'interviewer' | 'board'

// ─────────────────────────────────────────────────────────────────────────────
// Filter state hook
// ─────────────────────────────────────────────────────────────────────────────

function useJobFilters(initialSearch = '') {
  const [searchTerm,       setSearchTerm]       = useState(initialSearch)
  const [statusFilter,     setStatusFilter]      = useState<string[]>([])
  const [locationFilter,   setLocationFilter]    = useState<string[]>([])
  const [typeFilter,       setTypeFilter]        = useState<string[]>([])
  const [departmentFilter, setDepartmentFilter]  = useState<string[]>([])
  const [ordering,         setOrdering]          = useState<string>('-created_at')

  const clearFilters = useCallback(() => {
    setSearchTerm('')
    setStatusFilter([])
    setLocationFilter([])
    setTypeFilter([])
    setDepartmentFilter([])
    setOrdering('-created_at')
  }, [])

  const hasActiveFilters =
    !!searchTerm ||
    statusFilter.length > 0 ||
    locationFilter.length > 0 ||
    typeFilter.length > 0 ||
    departmentFilter.length > 0

  /**
   * Query params sent to the backend.
   * `statusFilter` is purely client-side — `DerivedJobStatus` is not a backend
   * field; it is derived from is_active + is_published after the fetch.
   * `typeFilter` values are human-readable labels (e.g. 'Full-time'); they are
   * mapped back to backend enum values (e.g. 'full_time') via JOB_TYPE_BY_LABEL.
   */
  const queryFilters = useMemo<JobFilters>(() => ({
    ...(searchTerm              && { search:     searchTerm }),
    ...(locationFilter.length   && { location:   locationFilter }),
    ...(typeFilter.length       && { job_type:   typeFilter.map((l) => JOB_TYPE_BY_LABEL[l] ?? l) }),
    ...(departmentFilter.length && { department: departmentFilter }),
    ordering: ordering as JobFilters['ordering'],
  }), [searchTerm, locationFilter, typeFilter, departmentFilter, ordering])

  return {
    searchTerm,       setSearchTerm,
    statusFilter,     setStatusFilter,
    locationFilter,   setLocationFilter,
    typeFilter,       setTypeFilter,
    departmentFilter, setDepartmentFilter,
    ordering,         setOrdering,
    clearFilters,
    hasActiveFilters,
    queryFilters,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Inner page — needs useSearchParams, so must live inside <Suspense>
// ─────────────────────────────────────────────────────────────────────────────

function JobsPageContent() {
  const { user, isAuthenticated } = useAuth()
  const userRole = (user?.role ?? 'candidate') as UserRole
  const isRecruiter = userRole === 'recruiter' || userRole === 'admin'
  const isCandidate = userRole === 'candidate'

  // Read ?search= from URL (set by the dashboard global search bar)
  const searchParams   = useSearchParams()
  const initialSearch  = searchParams.get('search') ?? ''

  // ── UI state ─────────────────────────────────────────────────────────────
  const [viewMode,     setViewMode]     = useState<ViewMode>('list')
  const [activeTab,    setActiveTab]    = useState('all')
  const [selectedJobs, setSelectedJobs] = useState<string[]>([])

  // ── Modal state ───────────────────────────────────────────────────────────
  /**
   * viewingJob / quickApplyJob hold UIJobPost — all components downstream of
   * this page accept UIJobPost. The conversion from raw JobPost happens at
   * the point where we call toUIJobPost() on the query results below.
   *
   * editingJob holds the raw JobPost because CreateJobSheet reads raw field
   * names (required_skills, not skills_required, etc). The boundary is:
   *   JobsList  →  onEdit(UIJobPost)  →  we look up the raw post  →  CreateJobSheet
   */
  const [viewingJob,    setViewingJob]    = useState<UIJobPost | null>(null)
  const [quickApplyJob, setQuickApplyJob] = useState<UIJobPost | null>(null)
  const [isApplied,     setIsApplied]     = useState(false)
  const [isCreateOpen,  setIsCreateOpen]  = useState(false)

  /**
   * We keep a parallel map of id → raw JobPost so we can pass the correct
   * shape to CreateJobSheet when the recruiter clicks "Edit" on a UIJobPost card.
   */
  const [rawJobsById, setRawJobsById]   = useState<Map<string, JobPost>>(new Map())
  const [editingRaw,  setEditingRaw]    = useState<JobPost | null>(null)

  // ── Filters ───────────────────────────────────────────────────────────────
  const filters = useJobFilters(initialSearch)

  // ── Queries ───────────────────────────────────────────────────────────────
  const {
    data: jobsResponse,
    isLoading,
    isFetching,
    isError,
  } = useJobs(filters.queryFilters)

  const recommendedQuery = useMyRecommendedJobs()

  // ── Data transforms ───────────────────────────────────────────────────────
  /**
   * Convert raw JobPosts to UIJobPosts at the page boundary.
   * candidate-specific extras (match_score, saved, applied) are NOT injected
   * here for the "all jobs" list — they come from the recommended tab where
   * we have JobMatchScore objects. For the browsing list they remain undefined
   * (not shown) since we don't have per-job match data at the list level.
   */
  const jobs = useMemo(() => {
    const results = jobsResponse?.results ?? []
    // Rebuild the raw lookup map on each fetch so editingRaw is always fresh
    setRawJobsById(new Map(results.map((j) => [j.id, j])))
    return results.map((post) => toUIJobPost(post))
  }, [jobsResponse])

  const totalCount = jobsResponse?.count ?? 0

  // Client-side status filter — DerivedJobStatus is computed from flags,
  // not a query param, so we filter after the transform.
  const filteredJobs = useMemo(() => {
    if (filters.statusFilter.length === 0) return jobs
    return jobs.filter((j) => filters.statusFilter.includes(j.status))
  }, [jobs, filters.statusFilter])

  /**
   * Recommended tab — each JobMatchScore carries full match data.
   * matchScoreToUIJobPost populates match_score + match_breakdown automatically.
   */
  const recommendedJobs = useMemo(
    () => (recommendedQuery.data ?? []).map(matchScoreToUIJobPost),
    [recommendedQuery.data],
  )

  // ── Mutations ─────────────────────────────────────────────────────────────
  const deleteJobMutation         = useDeleteJob()
  const createApplicationMutation = useCreateApplication()

  // ── Selection helpers ─────────────────────────────────────────────────────
  const toggleSelect   = useCallback((id: string) =>
    setSelectedJobs((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    ), [])

  const clearSelection = useCallback(() => setSelectedJobs([]), [])

  // ── Handlers ──────────────────────────────────────────────────────────────

  /**
   * Called when the candidate clicks "Apply Now" on a job card or dialog.
   * `job` is already a UIJobPost — pass it directly to QuickApplyModal.
   */
  const handleQuickApply = useCallback((job: UIJobPost) => {
    setIsApplied(!!job.applied)
    setQuickApplyJob(job)
  }, [])

  /**
   * Called when a recruiter clicks "Edit" on a UIJobPost card.
   * We need to pass the raw JobPost to CreateJobSheet, so we look it up
   * from the rawJobsById map populated during the data transform above.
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
      // Errors are surfaced via toast in the mutation's onError handler
    }
  }, [quickApplyJob, createApplicationMutation])

  /**
   * Bulk delete — recruiter / admin only.
   * Fires one delete mutation per selected job then clears the selection.
   */
  const handleBulkDelete = useCallback(() => {
    selectedJobs.forEach((id) => deleteJobMutation.mutate(id))
    clearSelection()
  }, [selectedJobs, deleteJobMutation, clearSelection])

  // ── FiltersState — typed prop object for JobsFilters ─────────────────────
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

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-12 space-y-6">

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold tracking-tight text-foreground">
              {isRecruiter ? 'Job Postings' : 'Find Your Next Role'}
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              {isRecruiter
                ? 'Manage your open positions and track applications'
                : `${totalCount} opportunit${totalCount === 1 ? 'y' : 'ies'} available`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* View mode toggle */}
            <div className="flex items-center border border-border rounded-lg overflow-hidden bg-card shadow-sm">
              <button
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={cn(
                  'p-2.5 transition-colors',
                  viewMode === 'list'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={cn(
                  'p-2.5 transition-colors',
                  viewMode === 'grid'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>

            {isRecruiter && (
              <Button
                onClick={() => setIsCreateOpen(true)}
                className="shadow-md gap-2"
              >
                <Plus className="w-4 h-4" />Post a Job
              </Button>
            )}
          </div>
        </div>

        {/* ── Filters ─────────────────────────────────────────────────────── */}
        <JobsFilters filters={filtersState} jobs={filteredJobs} />

        {/* ── Tabs ────────────────────────────────────────────────────────── */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <TabsList className="bg-card border border-border shadow-sm">
              <TabsTrigger value="all">
                All Jobs
                {totalCount > 0 && (
                  <Badge variant="secondary" className="ml-2 text-xs">
                    {totalCount}
                  </Badge>
                )}
              </TabsTrigger>

              {isCandidate && (
                <TabsTrigger value="recommended">
                  <Sparkles className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
                  Recommended
                  {recommendedJobs.length > 0 && (
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {recommendedJobs.length}
                    </Badge>
                  )}
                </TabsTrigger>
              )}

              {isRecruiter && (
                <TabsTrigger value="mine">My Postings</TabsTrigger>
              )}
            </TabsList>

            {/* Bulk-selection toolbar — recruiter / admin only */}
            <AnimatePresence>
              {selectedJobs.length > 0 && isRecruiter && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="flex items-center gap-2 px-4 py-2 bg-primary/5 border border-primary/20 rounded-lg"
                >
                  <span className="text-sm font-medium text-primary">
                    {selectedJobs.length} selected
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs h-7 text-destructive hover:bg-destructive/10"
                    onClick={handleBulkDelete}
                  >
                    Delete
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={clearSelection}
                    className="text-xs h-7"
                  >
                    Cancel
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* All Jobs tab */}
          <TabsContent value="all" className="mt-6">
            {isError ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <p className="font-medium text-destructive">Failed to load jobs.</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Check your connection and try again.
                </p>
              </div>
            ) : (
              <JobsList
                jobs={filteredJobs}
                loading={isLoading}
                isFetching={isFetching}
                viewMode={viewMode}
                selectedJobs={selectedJobs}
                onToggleSelect={isRecruiter ? toggleSelect : undefined}
                onViewDetails={setViewingJob}
                onQuickApply={isCandidate ? handleQuickApply : undefined}
                onEdit={isRecruiter ? handleEdit : undefined}
                onDelete={isRecruiter ? (id) => deleteJobMutation.mutate(id) : undefined}
                userRole={userRole}
                hasActiveFilters={filters.hasActiveFilters}
                onClearFilters={filters.clearFilters}
              />
            )}
          </TabsContent>

          {/* Recommended tab — candidate only, includes match_score + match_breakdown */}
          {isCandidate && (
            <TabsContent value="recommended" className="mt-6">
              <JobsList
                jobs={recommendedJobs}
                loading={recommendedQuery.isLoading}
                viewMode={viewMode}
                onViewDetails={setViewingJob}
                onQuickApply={handleQuickApply}
                userRole={userRole}
                hasActiveFilters={false}
                emptyMessage={
                  isAuthenticated
                    ? 'Complete your profile to get personalised job recommendations.'
                    : 'Sign in to see AI-powered recommendations tailored to your profile.'
                }
              />
            </TabsContent>
          )}

          {/* My Postings tab — recruiter only, same data as "All" (scoped server-side) */}
          {isRecruiter && (
            <TabsContent value="mine" className="mt-6">
              <JobsList
                jobs={filteredJobs}
                loading={isLoading}
                isFetching={isFetching}
                viewMode={viewMode}
                selectedJobs={selectedJobs}
                onToggleSelect={toggleSelect}
                onViewDetails={setViewingJob}
                onEdit={handleEdit}
                onDelete={(id) => deleteJobMutation.mutate(id)}
                userRole={userRole}
                hasActiveFilters={filters.hasActiveFilters}
                onClearFilters={filters.clearFilters}
                emptyMessage="You haven't posted any jobs yet. Click 'Post a Job' to get started."
              />
            </TabsContent>
          )}
        </Tabs>
      </main>

      <Footer />

      {/* ── Modals ──────────────────────────────────────────────────────────── */}

      {/*
       * ViewJobDialog — receives UIJobPost (already converted at the jobs useMemo).
       * onEdit passes a UIJobPost back; we resolve to the raw JobPost via handleEdit.
       * userRole is narrowed to the UserRole union — no loose string fallback.
       */}
      <ViewJobDialog
        job={viewingJob}
        isOpen={!!viewingJob}
        onClose={() => setViewingJob(null)}
        onQuickApply={handleQuickApply}
        onEdit={isRecruiter ? handleEdit : undefined}
        userRole={userRole}
      />

      {/*
       * QuickApplyModal — receives UIJobPost.
       * The job's salary, company_name, and location are already formatted strings.
       */}
      <QuickApplyModal
        job={quickApplyJob}
        isOpen={!!quickApplyJob}
        onClose={() => { setQuickApplyJob(null); setIsApplied(false) }}
        isApplied={isApplied}
        isSynced={false}
        isSyncing={false}
        onSyncGoogleDocs={() => {}}
        onSendApplication={handleSendApplication}
        isLoading={createApplicationMutation.isPending}
      />

      {/*
       * CreateJobSheet — receives the raw JobPost (editingRaw), never UIJobPost.
       * The form reads raw field names (required_skills, not skills_required).
       * isEditing is derived from whether editingRaw is non-null.
       */}
      <CreateJobSheet
        open={isCreateOpen || !!editingRaw}
        onOpenChange={(open) => {
          if (!open) { setIsCreateOpen(false); setEditingRaw(null) }
        }}
        onSuccess={() => { setIsCreateOpen(false); setEditingRaw(null) }}
        initialData={editingRaw}
        isEditing={!!editingRaw}
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Page export
// Wrapped in Suspense so useSearchParams() inside JobsPageContent is safe.
// ─────────────────────────────────────────────────────────────────────────────

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-12">
            <div className="h-8 w-48 bg-muted rounded animate-pulse mb-2" />
            <div className="h-4 w-64 bg-muted rounded animate-pulse mb-8" />
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-28 bg-muted rounded-xl animate-pulse" />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <JobsPageContent />
    </Suspense>
  )
}




















// // client/app/(home)/jobs/page.tsx

// 'use client'

// import { useState, useMemo, Suspense } from 'react'
// import { useSearchParams } from 'next/navigation'
// import { AnimatePresence, motion } from 'framer-motion'
// import { Plus, LayoutGrid, List, Sparkles } from 'lucide-react'
// import { Button } from '@/components/ui/button'
// import { Badge } from '@/components/ui/badge'
// import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
// import { JobsFilters } from '@/components/jobs/filters'
// import { JobsList } from '@/components/jobs/jobs-list'
// import { ViewJobDialog } from '@/components/jobs/view-job-modal'
// import { QuickApplyModal } from '@/components/jobs/quick-apply-modal'
// import { CreateJobSheet } from '@/components/jobs/job-create-form'
// import { useJobs, useDeleteJob } from '@/hooks/use-jobs'
// import { useMyRecommendedJobs } from '@/hooks/use-matching'
// import { useCreateApplication } from '@/hooks/use-applications'
// import { useAuth } from '@/hooks/use-auth'
// import { Job, toUIJobPost, matchScoreToUIJobPost, JOB_TYPE_BY_LABEL } from '@/types'
// import type { JobPost } from '@/types'
// import type { JobFilters } from '@/types'
// import { cn } from '@/lib/utils'
// import Navbar from '@/components/landing/navbar'
// import Footer from '@/components/landing/footer'

// type ViewMode = 'grid' | 'list'

// // ─── Filter state hook ────────────────────────────────────────────────────────

// function useJobFilters(initialSearch = '') {
//     const [searchTerm,       setSearchTerm]       = useState(initialSearch)
//     const [statusFilter,     setStatusFilter]      = useState<string[]>([])
//     const [locationFilter,   setLocationFilter]    = useState<string[]>([])
//     const [typeFilter,       setTypeFilter]        = useState<string[]>([])
//     const [departmentFilter, setDepartmentFilter]  = useState<string[]>([])
//     const [ordering,         setOrdering]          = useState('-posted_date')

//     const clearFilters = () => {
//         setSearchTerm('')
//         setStatusFilter([])
//         setLocationFilter([])
//         setTypeFilter([])
//         setDepartmentFilter([])
//         setOrdering('-posted_date')
//     }

//     const hasActiveFilters =
//         !!searchTerm ||
//         statusFilter.length > 0 ||
//         locationFilter.length > 0 ||
//         typeFilter.length > 0 ||
//         departmentFilter.length > 0

//     // Build query params sent to the backend.
//     // Status filter is client-side only (it's a derived field, not a raw param).
//     const queryFilters: JobFilters = useMemo(() => ({
//         ...(searchTerm        ? { search:     searchTerm }                                        : {}),
//         ...(locationFilter.length ? { location: locationFilter }                                  : {}),
//         ...(typeFilter.length     ? { job_type: typeFilter.map((l) => JOB_TYPE_BY_LABEL[l] ?? l) } : {}),
//         ...(departmentFilter.length ? { department: departmentFilter }                             : {}),
//         ordering: ordering === '-posted_date' ? '-created_at' : ordering,
//     }), [searchTerm, locationFilter, typeFilter, departmentFilter, ordering])

//     return {
//         searchTerm,       setSearchTerm,
//         statusFilter,     setStatusFilter,
//         locationFilter,   setLocationFilter,
//         typeFilter,       setTypeFilter,
//         departmentFilter, setDepartmentFilter,
//         ordering,         setOrdering,
//         clearFilters,
//         hasActiveFilters,
//         queryFilters,
//     }
// }

// // ─── Inner page (needs useSearchParams → must be inside Suspense) ────────────

// function JobsPageContent() {
//     const { user, isAuthenticated } = useAuth()
//     const isRecruiter = user?.role === 'recruiter'
//     const isCandidate = user?.role === 'candidate'

//     // Read ?search= from URL (set by GlobalSearch in dashboard header)
//     const searchParams = useSearchParams()
//     const initialSearch = searchParams.get('search') ?? ''

//     // ── UI state ──
//     const [viewMode,      setViewMode]      = useState<ViewMode>('list')
//     const [activeTab,     setActiveTab]     = useState('all')
//     const [selectedJobs,  setSelectedJobs]  = useState<string[]>([])

//     // ── Modal state ──
//     const [viewingJob,    setViewingJob]    = useState<JobPost | null>(null)
//     const [quickApplyJob, setQuickApplyJob] = useState<JobPost | null>(null)
//     const [isApplied,     setIsApplied]     = useState(false)
//     const [isCreateOpen,  setIsCreateOpen]  = useState(false)
//     const [editingJob,    setEditingJob]    = useState<JobPost | null>(null)

//     // ── Filters ──
//     const filters = useJobFilters(initialSearch)

//     // ── Queries ──
//     const {
//         data:      jobsResponse,
//         isLoading,
//         isFetching,
//         isError,
//     } = useJobs(filters.queryFilters)

//     const recommendedQuery = useMyRecommendedJobs()

//     // ── Data transforms ──
//     const jobs       = useMemo(() => (jobsResponse?.results ?? []).map(toUIJobPost), [jobsResponse])
//     const totalCount = jobsResponse?.count ?? 0

//     // Apply client-side status filter on top of server results
//     const filteredJobs = useMemo(() => {
//         if (filters.statusFilter.length === 0) return jobs
//         return jobs.filter((j) => filters.statusFilter.includes(j.status))
//     }, [jobs, filters.statusFilter])

//     const recommendedJobs = useMemo(
//         () => (recommendedQuery.data ?? []).map(matchScoreToUIJobPost),
//         [recommendedQuery.data],
//     )

//     // ── Mutations ──
//     const deleteJobMutation          = useDeleteJob()
//     const createApplicationMutation  = useCreateApplication()

//     // ── Selection helpers ──
//     const toggleSelect   = (id: string) =>
//         setSelectedJobs((prev) =>
//             prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
//         )
//     const clearSelection = () => setSelectedJobs([])

//     // ── Quick-apply handlers ──
//     const handleQuickApply = (job: Job) => {
//         setIsApplied(!!job.applied)
//         setQuickApplyJob(job)
//     }

//     const handleSendApplication = async (notes?: string) => {
//         if (!quickApplyJob) return
//         try {
//             await createApplicationMutation.mutateAsync({
//                 job: quickApplyJob.id,
//                 ...(notes ? { cover_letter: notes } : {}),
//             })
//             setIsApplied(true)
//         } catch {
//             // Errors surfaced via toast in mutation's onError if configured
//         }
//     }

//     // Props object expected by JobsFilters
//     const filtersState = {
//         searchTerm:          filters.searchTerm,
//         setSearchTerm:       filters.setSearchTerm,
//         statusFilter:        filters.statusFilter,
//         setStatusFilter:     filters.setStatusFilter,
//         locationFilter:      filters.locationFilter,
//         setLocationFilter:   filters.setLocationFilter,
//         typeFilter:          filters.typeFilter,
//         setTypeFilter:       filters.setTypeFilter,
//         departmentFilter:    filters.departmentFilter,
//         setDepartmentFilter: filters.setDepartmentFilter,
//         ordering:            filters.ordering,
//         setOrdering:         filters.setOrdering,
//         clearFilters:        filters.clearFilters,
//         hasActiveFilters:    filters.hasActiveFilters,
//     }

//     return (
//         <div className="min-h-screen bg-background">
//             <Navbar />

//             <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-12 space-y-6">

//                 {/* ── Header ──────────────────────────────────────────────── */}
//                 <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
//                     <div>
//                         <h1 className="text-3xl font-serif font-bold tracking-tight text-foreground">
//                             {isRecruiter ? 'Job Postings' : 'Find Your Next Role'}
//                         </h1>
//                         <p className="text-muted-foreground mt-1 text-sm">
//                             {isRecruiter
//                                 ? 'Manage your open positions and track applications'
//                                 : `${totalCount} opportunit${totalCount === 1 ? 'y' : 'ies'} available`}
//                         </p>
//                     </div>

//                     <div className="flex items-center gap-3">
//                         {/* View mode toggle */}
//                         <div className="flex items-center border border-border rounded-lg overflow-hidden bg-card shadow-sm">
//                             <button
//                                 onClick={() => setViewMode('list')}
//                                 aria-label="List view"
//                                 className={cn(
//                                     'p-2.5 transition-colors',
//                                     viewMode === 'list'
//                                         ? 'bg-primary text-primary-foreground'
//                                         : 'text-muted-foreground hover:bg-muted',
//                                 )}
//                             >
//                                 <List className="w-4 h-4" />
//                             </button>
//                             <button
//                                 onClick={() => setViewMode('grid')}
//                                 aria-label="Grid view"
//                                 className={cn(
//                                     'p-2.5 transition-colors',
//                                     viewMode === 'grid'
//                                         ? 'bg-primary text-primary-foreground'
//                                         : 'text-muted-foreground hover:bg-muted',
//                                 )}
//                             >
//                                 <LayoutGrid className="w-4 h-4" />
//                             </button>
//                         </div>

//                         {isRecruiter && (
//                             <Button
//                                 onClick={() => setIsCreateOpen(true)}
//                                 className="shadow-md gap-2"
//                             >
//                                 <Plus className="w-4 h-4" />
//                                 Post a Job
//                             </Button>
//                         )}
//                     </div>
//                 </div>

//                 {/* ── Filters ─────────────────────────────────────────────── */}
//                 <JobsFilters filters={filtersState} jobs={filteredJobs} />

//                 {/* ── Tabs ────────────────────────────────────────────────── */}
//                 <Tabs value={activeTab} onValueChange={setActiveTab}>
//                     <div className="flex items-center justify-between flex-wrap gap-2">
//                         <TabsList className="bg-card border border-border shadow-sm">
//                             <TabsTrigger value="all">
//                                 All Jobs
//                                 {totalCount > 0 && (
//                                     <Badge variant="secondary" className="ml-2 text-xs">
//                                         {totalCount}
//                                     </Badge>
//                                 )}
//                             </TabsTrigger>

//                             {isCandidate && (
//                                 <TabsTrigger value="recommended">
//                                     <Sparkles className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
//                                     Recommended
//                                     {recommendedJobs.length > 0 && (
//                                         <Badge variant="secondary" className="ml-2 text-xs">
//                                             {recommendedJobs.length}
//                                         </Badge>
//                                     )}
//                                 </TabsTrigger>
//                             )}

//                             {isRecruiter && (
//                                 <TabsTrigger value="mine">My Postings</TabsTrigger>
//                             )}
//                         </TabsList>

//                         {/* Bulk selection toolbar */}
//                         <AnimatePresence>
//                             {selectedJobs.length > 0 && (
//                                 <motion.div
//                                     initial={{ opacity: 0, x: 20 }}
//                                     animate={{ opacity: 1, x: 0 }}
//                                     exit={{ opacity: 0, x: 20 }}
//                                     className="flex items-center gap-2 px-4 py-2 bg-primary/5 border border-primary/20 rounded-lg"
//                                 >
//                                     <span className="text-sm font-medium text-primary">
//                                         {selectedJobs.length} selected
//                                     </span>
//                                     <Button
//                                         size="sm"
//                                         variant="outline"
//                                         className="text-xs h-7 text-destructive hover:bg-destructive/10"
//                                         onClick={() => {
//                                             selectedJobs.forEach((id) => deleteJobMutation.mutate(id))
//                                             clearSelection()
//                                         }}
//                                     >
//                                         Delete
//                                     </Button>
//                                     <Button
//                                         size="sm"
//                                         variant="ghost"
//                                         onClick={clearSelection}
//                                         className="text-xs h-7"
//                                     >
//                                         Cancel
//                                     </Button>
//                                 </motion.div>
//                             )}
//                         </AnimatePresence>
//                     </div>

//                     {/* All Jobs tab */}
//                     <TabsContent value="all" className="mt-6">
//                         {isError ? (
//                             <div className="flex flex-col items-center justify-center py-20 text-center">
//                                 <p className="font-medium text-destructive">Failed to load jobs.</p>
//                                 <p className="text-sm text-muted-foreground mt-1">
//                                     Check your connection and try again.
//                                 </p>
//                             </div>
//                         ) : (
//                             <JobsList
//                                 jobs={filteredJobs}
//                                 loading={isLoading}
//                                 isFetching={isFetching}
//                                 viewMode={viewMode}
//                                 selectedJobs={selectedJobs}
//                                 onToggleSelect={toggleSelect}
//                                 onViewDetails={setViewingJob}
//                                 onQuickApply={handleQuickApply}
//                                 onEdit={isRecruiter ? setEditingJob : undefined}
//                                 onDelete={isRecruiter ? (id) => deleteJobMutation.mutate(id) : undefined}
//                                 userRole={user?.role}
//                                 hasActiveFilters={filters.hasActiveFilters}
//                                 onClearFilters={filters.clearFilters}
//                             />
//                         )}
//                     </TabsContent>

//                     {/* Recommended tab (candidate only) */}
//                     {isCandidate && (
//                         <TabsContent value="recommended" className="mt-6">
//                             <JobsList
//                                 jobs={recommendedJobs}
//                                 loading={recommendedQuery.isLoading}
//                                 viewMode={viewMode}
//                                 selectedJobs={[]}
//                                 onToggleSelect={() => {}}
//                                 onViewDetails={setViewingJob}
//                                 onQuickApply={handleQuickApply}
//                                 userRole={user?.role}
//                                 hasActiveFilters={false}
//                                 onClearFilters={() => {}}
//                                 emptyMessage={
//                                     isAuthenticated
//                                         ? 'Complete your profile to get personalised job recommendations.'
//                                         : 'Sign in to see AI-powered recommendations tailored to your profile.'
//                                 }
//                             />
//                         </TabsContent>
//                     )}

//                     {/* My Postings tab (recruiter only) */}
//                     {isRecruiter && (
//                         <TabsContent value="mine" className="mt-6">
//                             <JobsList
//                                 jobs={filteredJobs}
//                                 loading={isLoading}
//                                 isFetching={isFetching}
//                                 viewMode={viewMode}
//                                 selectedJobs={selectedJobs}
//                                 onToggleSelect={toggleSelect}
//                                 onViewDetails={setViewingJob}
//                                 onEdit={setEditingJob}
//                                 onDelete={(id) => deleteJobMutation.mutate(id)}
//                                 userRole={user?.role}
//                                 hasActiveFilters={filters.hasActiveFilters}
//                                 onClearFilters={filters.clearFilters}
//                                 emptyMessage="You haven't posted any jobs yet. Click 'Post a Job' to get started."
//                             />
//                         </TabsContent>
//                     )}
//                 </Tabs>
//             </main>

//             <Footer />

//             {/* ── Modals ───────────────────────────────────────────────────── */}
//             <ViewJobDialog
//                 job={viewingJob}
//                 isOpen={!!viewingJob}
//                 onClose={() => setViewingJob(null)}
//                 onQuickApply={handleQuickApply}
//                 onEdit={isRecruiter ? setEditingJob : undefined}
//                 userRole={user?.role ?? ''}
//             />

//             <QuickApplyModal
//                 job={quickApplyJob}
//                 isOpen={!!quickApplyJob}
//                 onClose={() => { setQuickApplyJob(null); setIsApplied(false) }}
//                 isApplied={isApplied}
//                 isSynced={false}
//                 isSyncing={false}
//                 onSyncGoogleDocs={() => {}}
//                 onSendApplication={handleSendApplication}
//                 isLoading={createApplicationMutation.isPending}
//             />

//             <CreateJobSheet
//                 open={isCreateOpen || !!editingJob}
//                 onOpenChange={(open) => {
//                     if (!open) { setIsCreateOpen(false); setEditingJob(null) }
//                 }}
//                 onSuccess={() => { setIsCreateOpen(false); setEditingJob(null) }}
//                 initialData={editingJob}
//                 isEditing={!!editingJob}
//             />
//         </div>
//     )
// }

// // ─── Page ─────────────────────────────────────────────────────────────────────
// // Wrapped in Suspense so useSearchParams() inside JobsPageContent is safe.

// export default function JobsPage() {
//     return (
//         <Suspense
//             fallback={
//                 <div className="min-h-screen bg-background">
//                     <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-12">
//                         <div className="h-8 w-48 bg-muted rounded animate-pulse mb-2" />
//                         <div className="h-4 w-64 bg-muted rounded animate-pulse mb-8" />
//                         <div className="space-y-4">
//                             {[1, 2, 3].map((i) => (
//                                 <div key={i} className="h-28 bg-muted rounded-xl animate-pulse" />
//                             ))}
//                         </div>
//                     </div>
//                 </div>
//             }
//         >
//             <JobsPageContent />
//         </Suspense>
//     )
// }
