'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { SearchX, Loader2 } from 'lucide-react'
import { Button }  from '@/components/ui/button'
import {
  Pagination, PaginationContent, PaginationEllipsis,
  PaginationItem, PaginationLink, PaginationNext, PaginationPrevious,
} from '@/components/ui/pagination'
import { JobCard } from '@/components/jobs/job-card'
import type { UIJobPost } from '@/types/jobs.types'

type UserRole = 'candidate' | 'recruiter' | 'admin' | 'interviewer' | 'board'

/** Returns page numbers + 'ellipsis' sentinels for the pagination bar. */
function buildPageItems(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const items: (number | 'ellipsis')[] = [1]
  if (current > 3) items.push('ellipsis')
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p++) items.push(p)
  if (current < total - 2) items.push('ellipsis')
  items.push(total)
  return items
}

interface JobsListProps {
  jobs: UIJobPost[]
  loading?: boolean
  isFetching?: boolean
  selectedJobs?: string[]
  onToggleSelect?: (id: string) => void
  onViewDetails: (job: UIJobPost) => void
  /** Candidate-only — fires when the candidate clicks Apply Now */
  onQuickApply?: (job: UIJobPost) => void
  /** Recruiter / admin only */
  onEdit?: (job: UIJobPost) => void
  /** Candidate-only */
  onSave?: (job: UIJobPost) => void
  /** Recruiter / admin only */
  onDelete?: (id: string) => void
  /**
   * Candidate-only — fires when the match score badge is clicked.
   * Parent opens MatchDetailModal with the job.
   */
  onMatchScoreClick?: (job: UIJobPost) => void
  userRole?: UserRole
  isAuthenticated?: boolean
  hasActiveFilters?: boolean
  onClearFilters?: () => void
  emptyMessage?: string
  /**
   * Maximum columns in the responsive grid.
   * 2 — dashboard/authenticated context: 1 col on mobile → 2 cols at sm+
   * 3 — public/wide context:             1 col on mobile → 2 cols at sm → 3 cols at xl
   * @default 3
   */
  columns?: 2 | 3
  /** Pagination */
  currentPage?: number
  totalPages?: number
  onPageChange?: (page: number) => void
}

export function JobsList({
  jobs,
  loading,
  isFetching,
  selectedJobs = [],
  onToggleSelect,
  onViewDetails,
  onQuickApply,
  onEdit,
  onSave,
  onDelete,
  onMatchScoreClick,
  userRole,
  isAuthenticated,
  hasActiveFilters,
  onClearFilters,
  emptyMessage,
  columns = 3,
  currentPage,
  totalPages,
  onPageChange,
}: JobsListProps) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4" role="status" aria-label="Loading jobs">
        <Loader2 className="w-8 h-8 text-primary animate-spin" aria-hidden="true" />
        <p className="text-muted-foreground text-sm">Loading jobs...</p>
      </div>
    )
  }

  if (jobs.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-border rounded-2xl bg-muted/30"
        role="status"
        aria-label="No jobs found"
      >
        <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mb-4" aria-hidden="true">
          <SearchX className="w-8 h-8 text-muted-foreground" />
        </div>
        <h3 className="font-semibold text-foreground mb-2">No jobs found</h3>
        <p className="text-sm text-muted-foreground text-center max-w-xs mb-4">
          {emptyMessage ?? 'No jobs match your current filters.'}
        </p>
        {hasActiveFilters && onClearFilters && (
          <Button variant="outline" onClick={onClearFilters} className="gap-2">
            Clear all filters
          </Button>
        )}
      </motion.div>
    )
  }

  const showPagination = onPageChange && totalPages && totalPages > 1

  return (
    <div className="relative">
      {/* Background refetch progress bar */}
      {isFetching && !loading && (
        <div
          className="absolute top-0 left-0 right-0 h-0.5 bg-primary/20 overflow-hidden rounded-full z-10"
          role="progressbar"
          aria-label="Refreshing jobs"
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <motion.div
            className="h-full bg-primary"
            animate={{ x: ['-100%', '100%'] }}
            transition={{ duration: 1, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      )}

      <AnimatePresence mode="popLayout">
        {/*
         * Responsive grid — mobile-first.
         * columns=2 (dashboard): 1 col → 2 cols at sm — stays at 2 for focus/readability
         * columns=3 (public):    1 col → 2 cols at sm → 3 cols at xl
         */}
        <ul
          className={
            columns === 2
              ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
              : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4'
          }
          role="list"
          aria-label="Job listings"
        >
          {jobs.map((job, index) => (
            <li key={job.id}>
              <JobCard
                job={job}
                index={index}
                isSelected={selectedJobs.includes(job.id)}
                onToggleSelect={onToggleSelect}
                onViewDetails={onViewDetails}
                onQuickApply={onQuickApply}
                onEdit={onEdit}
                onSave={onSave}
                onDelete={onDelete}
                onMatchScoreClick={onMatchScoreClick}
                userRole={userRole}
                isAuthenticated={isAuthenticated}
              />
            </li>
          ))}
        </ul>
      </AnimatePresence>

      {/* Pagination — only rendered when there is more than one page */}
      {showPagination && (
        <div className={isFetching ? 'opacity-60 pointer-events-none transition-opacity' : 'transition-opacity'}>
          <Pagination className="mt-8">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  onClick={() => onPageChange(Math.max(1, currentPage! - 1))}
                  aria-disabled={currentPage === 1}
                  className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                />
              </PaginationItem>

              {buildPageItems(currentPage!, totalPages!).map((item, i) =>
                item === 'ellipsis' ? (
                  <PaginationItem key={`ellipsis-${i}`}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={item}>
                    <PaginationLink
                      isActive={item === currentPage}
                      onClick={() => onPageChange(item)}
                      className="cursor-pointer"
                    >
                      {item}
                    </PaginationLink>
                  </PaginationItem>
                ),
              )}

              <PaginationItem>
                <PaginationNext
                  onClick={() => onPageChange(Math.min(totalPages!, currentPage! + 1))}
                  aria-disabled={currentPage === totalPages}
                  className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </div>
  )
}
