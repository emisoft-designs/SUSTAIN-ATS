// client/components/candidate/jobs.tsx

'use client'

import { useState, useMemo, useCallback, useEffect } from 'react'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { Sparkles, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger,
} from '@/components/ui/sheet'
import { JobFiltersSidebar } from '@/components/jobs/filters'
import { JobsList } from '@/components/jobs/jobs-list'
import { MatchDetailModal } from '@/components/jobs/match-detail-modal'
import { ViewJobDialog } from '@/components/jobs/view-job-modal'
import { QuickApplyModal } from '@/components/jobs/quick-apply-modal'
import { useJobs, useCreateApplication, useMyProfile } from '@/hooks'
import { toUIJobPost, JOB_TYPE_BY_LABEL } from '@/types'
import type { UIJobPost, JobFilters, FiltersState } from '@/types'
import { toast } from 'sonner'

const PAGE_SIZE = 12

function CandidateJobsContent() {
  const searchParams  = useSearchParams()
  const initialSearch = searchParams.get('search') ?? ''

  const { data: profile } = useMyProfile()
  const applyMutation = useCreateApplication()

  const [searchTerm,       setSearchTerm]       = useState(initialSearch)
  const [statusFilter,     setStatusFilter]      = useState<string[]>([])
  const [locationFilter,   setLocationFilter]    = useState<string[]>([])
  const [typeFilter,       setTypeFilter]        = useState<string[]>([])
  const [departmentFilter, setDepartmentFilter]  = useState<string[]>([])
  const [ordering,         setOrdering]          = useState('-created_at')
  const [page,             setPage]              = useState(1)

  // Reset to page 1 whenever filters change
  useEffect(() => { setPage(1) }, [searchTerm, locationFilter, typeFilter, departmentFilter, ordering])

  const [viewingJob,    setViewingJob]    = useState<UIJobPost | null>(null)
  const [applyingJob,   setApplyingJob]   = useState<UIJobPost | null>(null)
  const [matchScoreJob, setMatchScoreJob] = useState<UIJobPost | null>(null)
  const [isApplied,     setIsApplied]     = useState(false)
  const [isSynced,      setIsSynced]      = useState(false)
  const [isSyncing,     setIsSyncing]     = useState(false)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const queryFilters = useMemo<JobFilters>(() => ({
    ...(searchTerm            && { search: searchTerm }),
    ...(locationFilter.length && { location: locationFilter }),
    ...(typeFilter.length     && {
      job_type: typeFilter.map(l => JOB_TYPE_BY_LABEL[l] ?? l) as JobFilters['job_type'],
    }),
    ...(departmentFilter.length && { department: departmentFilter }),
    is_active:    true,
    is_published: true,
    ordering:  ordering as JobFilters['ordering'],
    page,
    page_size: PAGE_SIZE,
  }), [searchTerm, locationFilter, typeFilter, departmentFilter, ordering, page])

  const { data: jobsData, isLoading, isFetching } = useJobs(queryFilters)
  const jobs = useMemo(
    () => (jobsData?.results ?? []).map(post => toUIJobPost(post)),
    [jobsData],
  )
  const totalPages = Math.max(1, Math.ceil((jobsData?.count ?? 0) / PAGE_SIZE))

  const hasActiveFilters = !!(
    searchTerm || statusFilter.length || locationFilter.length ||
    typeFilter.length || departmentFilter.length
  )

  const clearFilters = useCallback(() => {
    setSearchTerm(''); setStatusFilter([]); setLocationFilter([])
    setTypeFilter([]); setDepartmentFilter([]); setPage(1)
  }, [])

  const filtersState: FiltersState = {
    searchTerm, setSearchTerm,
    statusFilter, setStatusFilter,
    locationFilter, setLocationFilter,
    typeFilter, setTypeFilter,
    departmentFilter, setDepartmentFilter,
    ordering, setOrdering,
    clearFilters, hasActiveFilters,
  }

  const handleQuickApply = useCallback((job: UIJobPost) => {
    setApplyingJob(job)
    setIsApplied(!!job.applied)
    setIsSynced(false)
  }, [])

  const handleSendApplication = useCallback((notes?: string) => {
    if (!applyingJob) return
    applyMutation.mutate(
      {
        job: applyingJob.id,
        ...(notes && { cover_letter: notes }),
        ...(profile?.resume_url && { resume_url: profile.resume_url }),
      },
      {
        onSuccess: () => setIsApplied(true),
        onError:   () => {},
      },
    )
  }, [applyingJob, applyMutation, profile?.resume_url])

  const handleSyncGoogleDocs = useCallback(() => {
    setIsSyncing(true)
    setTimeout(() => {
      setIsSyncing(false); setIsSynced(true)
      toast.success('CV synced from Google Docs')
    }, 1500)
  }, [])

  return (
    <>
      <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div>
            <h1 className="text-2xl font-bold font-serif">Browse Jobs</h1>
            <p className="text-muted-foreground text-sm mt-1 flex items-center gap-2">
              {isLoading ? 'Loading...' : `${jobsData?.count ?? 0} positions available`}
              {profile?.profile_completed && (
                <Badge className="bg-primary/10 text-primary border-primary/20 gap-1 text-xs">
                  <Sparkles className="w-3 h-3" />AI Match Active
                </Badge>
              )}
            </p>
          </div>

          {/* Mobile filter trigger */}
          <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="lg:hidden gap-2 self-start shadow-sm"
                aria-label="Open filters"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filters
                {hasActiveFilters && (
                  <Badge className="h-4 w-4 p-0 flex items-center justify-center text-[10px] rounded-full">
                    •
                  </Badge>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 p-0 flex flex-col">
              <SheetHeader className="px-5 pt-5 pb-3 border-b flex-shrink-0">
                <SheetTitle className="text-sm font-semibold">Filters</SheetTitle>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-5 py-4">
                <JobFiltersSidebar
                  filters={filtersState}
                  jobs={jobs}
                  onApply={() => setMobileFiltersOpen(false)}
                />
              </div>
            </SheetContent>
          </Sheet>
        </motion.div>

        {/* Two-column body */}
        <div className="flex gap-6 items-start">

          {/* Desktop sidebar */}
          <aside className="hidden lg:block w-64 flex-shrink-0" aria-label="Job filters">
            <div className="sticky top-6">
              <JobFiltersSidebar filters={filtersState} jobs={jobs} />
            </div>
          </aside>

          {/* Job grid */}
          <div className="flex-1 min-w-0">
            <JobsList
              jobs={jobs}
              loading={isLoading}
              isFetching={isFetching}
              onViewDetails={setViewingJob}
              onQuickApply={handleQuickApply}
              onMatchScoreClick={setMatchScoreJob}
              userRole="candidate"
              hasActiveFilters={hasActiveFilters}
              onClearFilters={clearFilters}
              emptyMessage="No active jobs match your search. Try adjusting your filters."
              columns={2}
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </div>
        </div>
      </main>

      <ViewJobDialog
        job={viewingJob}
        isOpen={!!viewingJob}
        onClose={() => setViewingJob(null)}
        onQuickApply={job => { setViewingJob(null); handleQuickApply(job) }}
        userRole="candidate"
      />

      <QuickApplyModal
        job={applyingJob}
        isOpen={!!applyingJob}
        onClose={() => { setApplyingJob(null); setIsApplied(false) }}
        isApplied={isApplied}
        isSynced={isSynced}
        isSyncing={isSyncing}
        onSyncGoogleDocs={handleSyncGoogleDocs}
        onSendApplication={handleSendApplication}
        isLoading={applyMutation.isPending}
      />

      <MatchDetailModal
        job={matchScoreJob}
        open={!!matchScoreJob}
        onClose={() => setMatchScoreJob(null)}
      />
    </>
  )
}

export default function CandidateJobsPage() {
  return (
    <Suspense fallback={
      <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
        <div className="h-8 w-48 bg-muted rounded animate-pulse" />
        <div className="h-10 w-full bg-muted rounded-xl animate-pulse" />
        {[1,2,3].map(i => <div key={i} className="h-28 bg-muted rounded-xl animate-pulse" />)}
      </div>
    }>
      <CandidateJobsContent />
    </Suspense>
  )
}
