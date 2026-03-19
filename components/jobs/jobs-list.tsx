'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { SearchX, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { JobCard } from '@/components/jobs/job-card'
import type { UIJobPost } from '@/types/jobs.types'
import { cn } from '@/lib/utils'

type UserRole = 'candidate' | 'recruiter' | 'admin' | 'interviewer' | 'board'

interface JobsListProps {
  jobs: UIJobPost[]
  loading?: boolean
  isFetching?: boolean
  viewMode?: 'list' | 'grid'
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
  userRole?: UserRole
  hasActiveFilters?: boolean
  onClearFilters?: () => void
  emptyMessage?: string
}

export function JobsList({
  jobs,
  loading,
  isFetching,
  viewMode = 'list',
  selectedJobs = [],
  onToggleSelect,
  onViewDetails,
  onQuickApply,
  onEdit,
  onSave,
  onDelete,
  userRole,
  hasActiveFilters,
  onClearFilters,
  emptyMessage,
}: JobsListProps) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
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
      >
        <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mb-4">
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

  return (
    <div className="relative">
      {/* Refetch indicator */}
      {isFetching && !loading && (
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-primary/20 overflow-hidden rounded-full z-10">
          <motion.div
            className="h-full bg-primary"
            animate={{ x: ['-100%', '100%'] }}
            transition={{ duration: 1, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      )}

      <AnimatePresence mode="popLayout">
        <div className={cn(
          viewMode === 'grid'
            ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4'
            : 'flex flex-col gap-3',
        )}>
          {jobs.map((job, index) => (
            <JobCard
              key={job.id}
              job={job}
              index={index}
              isSelected={selectedJobs.includes(job.id)}
              onToggleSelect={onToggleSelect}
              onViewDetails={onViewDetails}
              onQuickApply={onQuickApply}
              onEdit={onEdit}
              onSave={onSave}
              onDelete={onDelete}
              userRole={userRole}
              viewMode={viewMode}
            />
          ))}
        </div>
      </AnimatePresence>
    </div>
  )
}









// 'use client'

// import { AnimatePresence, motion } from 'framer-motion'
// import { SearchX, Loader2 } from 'lucide-react'
// import { Button } from '@/components/ui/button'
// import { JobCard } from '@/components/jobs/job-card'
// import type { Job } from '@/types/jobs'
// import { cn } from '@/lib/utils'

// interface JobsListProps {
//   jobs: Job[]
//   loading?: boolean
//   isFetching?: boolean
//   viewMode?: 'list' | 'grid'
//   selectedJobs?: string[]
//   onToggleSelect?: (id: string) => void
//   onViewDetails: (job: Job) => void
//   onQuickApply?: (job: Job) => void
//   onEdit?: (job: Job) => void
//   onSave?: (job: Job) => void
//   onDelete?: (id: string) => void
//   userRole?: string
//   hasActiveFilters?: boolean
//   onClearFilters?: () => void
//   emptyMessage?: string
// }

// export function JobsList({
//   jobs,
//   loading,
//   isFetching,
//   viewMode = 'list',
//   selectedJobs = [],
//   onToggleSelect,
//   onViewDetails,
//   onQuickApply,
//   onEdit,
//   onSave,
//   onDelete,
//   userRole,
//   hasActiveFilters,
//   onClearFilters,
//   emptyMessage,
// }: JobsListProps) {
//   if (loading) {
//     return (
//       <div className="flex flex-col items-center justify-center py-20 gap-4">
//         <Loader2 className="w-8 h-8 text-primary animate-spin" />
//         <p className="text-muted-foreground text-sm">Loading jobs...</p>
//       </div>
//     )
//   }

//   if (jobs.length === 0) {
//     return (
//       <motion.div
//         initial={{ opacity: 0, y: 12 }}
//         animate={{ opacity: 1, y: 0 }}
//         className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-border rounded-2xl bg-muted/30"
//       >
//         <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mb-4">
//           <SearchX className="w-8 h-8 text-muted-foreground" />
//         </div>
//         <h3 className="font-semibold text-foreground mb-2">No jobs found</h3>
//         <p className="text-sm text-muted-foreground text-center max-w-xs mb-4">
//           {emptyMessage ?? 'No jobs match your current filters.'}
//         </p>
//         {hasActiveFilters && onClearFilters && (
//           <Button variant="outline" onClick={onClearFilters} className="gap-2">
//             Clear all filters
//           </Button>
//         )}
//       </motion.div>
//     )
//   }

//   return (
//     <div className="relative">
//       {isFetching && !loading && (
//         <div className="absolute top-0 left-0 right-0 h-0.5 bg-primary/20 overflow-hidden rounded-full z-10">
//           <motion.div
//             className="h-full bg-primary"
//             animate={{ x: ['-100%', '100%'] }}
//             transition={{ duration: 1, repeat: Infinity, ease: 'easeInOut' }}
//           />
//         </div>
//       )}

//       <AnimatePresence mode="popLayout">
//         <div className={cn(
//           viewMode === 'grid'
//             ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4'
//             : 'flex flex-col gap-3',
//         )}>
//           {jobs.map((job, index) => (
//             <JobCard
//               key={job.id}
//               job={job}
//               index={index}
//               isSelected={selectedJobs.includes(job.id)}
//               onToggleSelect={onToggleSelect}
//               onViewDetails={onViewDetails}
//               onQuickApply={onQuickApply}
//               onEdit={onEdit}
//               onSave={onSave}
//               onDelete={onDelete}
//               userRole={userRole}
//               viewMode={viewMode}
//             />
//           ))}
//         </div>
//       </AnimatePresence>
//     </div>
//   )
// }
