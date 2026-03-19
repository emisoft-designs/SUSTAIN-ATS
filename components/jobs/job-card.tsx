'use client'

import { motion } from 'framer-motion'
import { formatDistanceToNow } from 'date-fns'
import {
  MapPin, Briefcase, Clock, DollarSign, Users, Bookmark, BookmarkCheck,
  Eye, Edit, Trash2, CheckCircle2, Zap,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { MatchScoreBadge } from '@/components/jobs/match-score-badge'
import type { UIJobPost, DerivedJobStatus } from '@/types/jobs.types'
import { cn } from '@/lib/utils'

// ─────────────────────────────────────────────────────────────────────────────
// Style maps
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<DerivedJobStatus, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200',
  Closed: 'bg-red-50 text-red-700 border-red-200',
  Draft:  'bg-muted text-muted-foreground border-border',
}

/** job_type is already a human-readable label at this point (e.g. 'Full-time') */
const TYPE_COLORS: Record<string, string> = {
  'Full-time':  'bg-blue-50 text-blue-700',
  'Part-time':  'bg-indigo-50 text-indigo-700',
  'Contract':   'bg-orange-50 text-orange-700',
  'Internship': 'bg-pink-50 text-pink-700',
  'Temporary':  'bg-teal-50 text-teal-700',
}

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type UserRole = 'candidate' | 'recruiter' | 'admin' | 'interviewer' | 'board'

interface JobCardProps {
  job: UIJobPost
  isSelected?: boolean
  onToggleSelect?: (id: string) => void
  onViewDetails: (job: UIJobPost) => void
  /** Candidate-only — shown when status === 'Active' */
  onQuickApply?: (job: UIJobPost) => void
  /** Recruiter-only */
  onEdit?: (job: UIJobPost) => void
  /** Candidate-only — toggles saved state */
  onSave?: (job: UIJobPost) => void
  /** Recruiter / admin only */
  onDelete?: (id: string) => void
  userRole?: UserRole
  viewMode?: 'list' | 'grid'
  index?: number
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function JobCard({
  job,
  isSelected = false,
  onToggleSelect,
  onViewDetails,
  onQuickApply,
  onEdit,
  onSave,
  onDelete,
  userRole,
  viewMode = 'list',
  index = 0,
}: JobCardProps) {
  const isCandidate = userRole === 'candidate'
  const isRecruiter = userRole === 'recruiter' || userRole === 'admin'
  const isGrid      = viewMode === 'grid'

  const postedAgo = job.created_at
    ? formatDistanceToNow(new Date(job.created_at), { addSuffix: true })
    : ''

  return (
    <TooltipProvider>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.3) }}
        layout
      >
        <Card
          className={cn(
            'group relative overflow-hidden transition-all duration-200',
            'border-border bg-card shadow-sm hover:shadow-md',
            'hover:border-primary/30 cursor-pointer',
            isSelected && 'border-primary bg-primary/5 shadow-md ring-1 ring-primary/30',
            isGrid && 'flex flex-col h-full',
          )}
        >
          {isSelected && (
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-l-lg" />
          )}

          <CardContent className={cn('p-5', isGrid ? 'flex flex-col flex-1' : '')}>

            {/* Top Row */}
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                {onToggleSelect && (
                  <div
                    className="mt-0.5 flex-shrink-0"
                    onClick={(e) => { e.stopPropagation(); onToggleSelect(job.id) }}
                  >
                    <Checkbox
                      checked={isSelected}
                      className={cn(
                        'transition-opacity',
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
                      )}
                    />
                  </div>
                )}

                <div className="flex-1 min-w-0" onClick={() => onViewDetails(job)}>
                  <h3 className="font-semibold text-foreground text-base leading-snug truncate group-hover:text-primary transition-colors">
                    {job.title}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    {job.department && (
                      <span className="text-sm text-primary font-medium">{job.department}</span>
                    )}
                    {job.company_name && (
                      <>
                        {job.department && (
                          <span className="text-muted-foreground/40">•</span>
                        )}
                        <span className="text-sm text-muted-foreground truncate">
                          {job.company_name}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {/* Match score — candidate context only */}
                {job.match_score != null && isCandidate && (
                  <MatchScoreBadge score={job.match_score} size="sm" />
                )}
                <Badge
                  variant="outline"
                  className={cn('text-xs font-medium', STATUS_STYLES[job.status])}
                >
                  {job.status}
                </Badge>
              </div>
            </div>

            {/* Meta Row */}
            <div
              className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground mb-3"
              onClick={() => onViewDetails(job)}
            >
              {job.location && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />{job.location}
                </span>
              )}
              {job.job_type && (
                <span className="flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" />
                  <span className={cn(
                    'px-1.5 py-0.5 rounded text-xs font-medium',
                    TYPE_COLORS[job.job_type] ?? 'bg-muted text-muted-foreground',
                  )}>
                    {job.job_type}
                  </span>
                </span>
              )}
              {job.salary && (
                <span className="flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5" />{job.salary}
                </span>
              )}
              {postedAgo && (
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />{postedAgo}
                </span>
              )}
              {/* Aggregate count — visible to all; never individual application records */}
              {job.applications_count > 0 && (
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />{job.applications_count} applicants
                </span>
              )}
            </div>

            {/* Skills */}
            {job.skills_required.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3" onClick={() => onViewDetails(job)}>
                {job.skills_required.slice(0, 5).map((skill) => (
                  <span
                    key={skill}
                    className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded-full border border-border"
                  >
                    {skill}
                  </span>
                ))}
                {job.skills_required.length > 5 && (
                  <span className="text-xs px-2 py-0.5 bg-muted/50 text-muted-foreground/60 rounded-full border border-border">
                    +{job.skills_required.length - 5} more
                  </span>
                )}
              </div>
            )}

            {/* Seniority */}
            {job.seniority_level && (
              <div className="flex items-center gap-1.5 mb-3">
                <Zap className="w-3.5 h-3.5 text-sustain-accent" />
                <span className="text-xs text-muted-foreground">{job.seniority_level}</span>
              </div>
            )}

            {/* Action Row */}
            <div className={cn(
              'flex items-center justify-between gap-2 mt-auto pt-2',
              isGrid && 'border-t border-border',
            )}>
              <div className="flex items-center gap-1.5">
                {/* Save — candidate only */}
                {isCandidate && onSave && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                          'h-8 w-8 rounded-full transition-all',
                          job.saved
                            ? 'text-primary bg-primary/10 hover:bg-primary/20'
                            : 'text-muted-foreground hover:text-primary hover:bg-primary/10',
                        )}
                        onClick={(e) => { e.stopPropagation(); onSave(job) }}
                      >
                        {job.saved
                          ? <BookmarkCheck className="w-4 h-4" />
                          : <Bookmark className="w-4 h-4" />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">
                      {job.saved ? 'Remove from saved' : 'Save job'}
                    </TooltipContent>
                  </Tooltip>
                )}

                {/* Edit — recruiter / admin only */}
                {isRecruiter && onEdit && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10"
                        onClick={(e) => { e.stopPropagation(); onEdit(job) }}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">Edit job</TooltipContent>
                  </Tooltip>
                )}

                {/* Delete — recruiter / admin only */}
                {isRecruiter && onDelete && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={(e) => { e.stopPropagation(); onDelete(job.id) }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">Delete</TooltipContent>
                  </Tooltip>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs text-muted-foreground hover:text-primary hover:bg-primary/10 gap-1.5"
                  onClick={(e) => { e.stopPropagation(); onViewDetails(job) }}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Details
                </Button>

                {/* Apply — candidate only, active jobs only */}
                {isCandidate && onQuickApply && job.status === 'Active' && (
                  <Button
                    size="sm"
                    className="h-8 text-xs gap-1.5 shadow-sm"
                    onClick={(e) => { e.stopPropagation(); onQuickApply(job) }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Apply Now
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </TooltipProvider>
  )
}









// 'use client'

// import { motion } from 'framer-motion'
// import { formatDistanceToNow } from 'date-fns'
// import {
//   MapPin, Briefcase, Clock, DollarSign, Users, Bookmark, BookmarkCheck,
//   Eye, Edit, Trash2, CheckCircle2, Zap,
// } from 'lucide-react'
// import { Badge } from '@/components/ui/badge'
// import { Button } from '@/components/ui/button'
// import { Checkbox } from '@/components/ui/checkbox'
// import { Card, CardContent } from '@/components/ui/card'
// import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
// import { MatchScoreBadge } from '@/components/jobs/match-score-badge'
// import type { Job } from '@/types'
// import { cn } from '@/lib/utils'

// const STATUS_STYLES: Record<string, string> = {
//   Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
//   Paused: 'bg-amber-50 text-amber-700 border-amber-200',
//   Closed: 'bg-red-50 text-red-700 border-red-200',
//   Draft: 'bg-muted text-muted-foreground border-border',
// }

// const TYPE_COLORS: Record<string, string> = {
//   'Full-time': 'bg-blue-50 text-blue-700',
//   'Part-time': 'bg-indigo-50 text-indigo-700',
//   'Contract': 'bg-orange-50 text-orange-700',
//   'Internship': 'bg-pink-50 text-pink-700',
//   'Freelance': 'bg-teal-50 text-teal-700',
// }

// interface JobCardProps {
//   job: Job
//   isSelected?: boolean
//   onToggleSelect?: (id: string) => void
//   onViewDetails: (job: Job) => void
//   onQuickApply?: (job: Job) => void
//   onEdit?: (job: Job) => void
//   onSave?: (job: Job) => void
//   onDelete?: (id: string) => void
//   userRole?: string
//   viewMode?: 'list' | 'grid'
//   index?: number
// }

// export function JobCard({
//   job,
//   isSelected = false,
//   onToggleSelect,
//   onViewDetails,
//   onQuickApply,
//   onEdit,
//   onSave,
//   onDelete,
//   userRole,
//   viewMode = 'list',
//   index = 0,
// }: JobCardProps) {
//   const isCandidate = userRole === 'candidate'
//   const isRecruiter = userRole === 'recruiter'
//   const isGrid = viewMode === 'grid'

//   const postedAgo = job.created_at
//     ? formatDistanceToNow(new Date(job.created_at), { addSuffix: true })
//     : ''

//   return (
//     <TooltipProvider>
//       <motion.div
//         initial={{ opacity: 0, y: 16 }}
//         animate={{ opacity: 1, y: 0 }}
//         exit={{ opacity: 0, scale: 0.97 }}
//         transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.3) }}
//         layout
//       >
//         <Card
//           className={cn(
//             'group relative overflow-hidden transition-all duration-200',
//             'border-border bg-card shadow-sm hover:shadow-md',
//             'hover:border-primary/30 cursor-pointer',
//             isSelected && 'border-primary bg-primary/5 shadow-md ring-1 ring-primary/30',
//             isGrid && 'flex flex-col h-full',
//           )}
//         >
//           {isSelected && (
//             <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-l-lg" />
//           )}

//           <CardContent className={cn('p-5', isGrid ? 'flex flex-col flex-1' : '')}>
//             {/* Top Row */}
//             <div className="flex items-start justify-between gap-3 mb-3">
//               <div className="flex items-start gap-3 flex-1 min-w-0">
//                 {onToggleSelect && (
//                   <div
//                     className="mt-0.5 flex-shrink-0"
//                     onClick={(e) => { e.stopPropagation(); onToggleSelect(job.id) }}
//                   >
//                     <Checkbox
//                       checked={isSelected}
//                       className={cn(
//                         'transition-opacity',
//                         isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
//                       )}
//                     />
//                   </div>
//                 )}

//                 <div className="flex-1 min-w-0" onClick={() => onViewDetails(job)}>
//                   <h3 className="font-semibold text-foreground text-base leading-snug truncate group-hover:text-primary transition-colors">
//                     {job.title}
//                   </h3>
//                   <div className="flex items-center gap-2 mt-0.5">
//                     <span className="text-sm text-primary font-medium">{job.department}</span>
//                     {job.company_name && (
//                       <>
//                         <span className="text-muted-foreground/40">{'•'}</span>
//                         <span className="text-sm text-muted-foreground truncate">{job.company_name}</span>
//                       </>
//                     )}
//                   </div>
//                 </div>
//               </div>

//               <div className="flex items-center gap-2 flex-shrink-0">
//                 {job.match_score != null && isCandidate && (
//                   <MatchScoreBadge score={job.match_score} size="sm" />
//                 )}
//                 <Badge
//                   variant="outline"
//                   className={cn('text-xs font-medium', STATUS_STYLES[job.status] ?? 'bg-muted text-muted-foreground')}
//                 >
//                   {job.status}
//                 </Badge>
//               </div>
//             </div>

//             {/* Meta Row */}
//             <div
//               className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground mb-3"
//               onClick={() => onViewDetails(job)}
//             >
//               <span className="flex items-center gap-1.5">
//                 <MapPin className="w-3.5 h-3.5" />
//                 {job.location}
//               </span>
//               <span className="flex items-center gap-1.5">
//                 <Briefcase className="w-3.5 h-3.5" />
//                 <span className={cn('px-1.5 py-0.5 rounded text-xs font-medium', TYPE_COLORS[job.job_type] ?? 'bg-muted text-muted-foreground')}>
//                   {job.job_type}
//                 </span>
//               </span>
//               {job.salary && (
//                 <span className="flex items-center gap-1.5">
//                   <DollarSign className="w-3.5 h-3.5" />
//                   {job.salary}
//                 </span>
//               )}
//               <span className="flex items-center gap-1.5">
//                 <Clock className="w-3.5 h-3.5" />
//                 {postedAgo}
//               </span>
//               {job.applicants > 0 && (
//                 <span className="flex items-center gap-1.5">
//                   <Users className="w-3.5 h-3.5" />
//                   {job.applicants} applicants
//                 </span>
//               )}
//             </div>

//             {/* Skills */}
//             {job.skills_required && job.skills_required.length > 0 && (
//               <div className="flex flex-wrap gap-1.5 mb-3" onClick={() => onViewDetails(job)}>
//                 {job.skills_required.slice(0, 5).map((skill) => (
//                   <span
//                     key={skill}
//                     className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded-full border border-border"
//                   >
//                     {skill}
//                   </span>
//                 ))}
//                 {job.skills_required.length > 5 && (
//                   <span className="text-xs px-2 py-0.5 bg-muted/50 text-muted-foreground/60 rounded-full border border-border">
//                     +{job.skills_required.length - 5} more
//                   </span>
//                 )}
//               </div>
//             )}

//             {/* Seniority */}
//             {job.seniority_level && (
//               <div className="flex items-center gap-1.5 mb-3">
//                 <Zap className="w-3.5 h-3.5 text-sustain-accent" />
//                 <span className="text-xs text-muted-foreground">{job.seniority_level}</span>
//                 {job.experience_required ? (
//                   <span className="text-xs text-muted-foreground/60">{'•'} {job.experience_required}+ yrs</span>
//                 ) : null}
//               </div>
//             )}

//             {/* Action Row */}
//             <div className={cn('flex items-center justify-between gap-2 mt-auto pt-2', isGrid && 'border-t border-border')}>
//               <div className="flex items-center gap-1.5">
//                 {onSave && (
//                   <Tooltip>
//                     <TooltipTrigger asChild>
//                       <Button
//                         variant="ghost"
//                         size="icon"
//                         className={cn(
//                           'h-8 w-8 rounded-full transition-all',
//                           job.saved
//                             ? 'text-primary bg-primary/10 hover:bg-primary/20'
//                             : 'text-muted-foreground hover:text-primary hover:bg-primary/10',
//                         )}
//                         onClick={(e) => { e.stopPropagation(); onSave(job) }}
//                       >
//                         {job.saved
//                           ? <BookmarkCheck className="w-4 h-4" />
//                           : <Bookmark className="w-4 h-4" />
//                         }
//                       </Button>
//                     </TooltipTrigger>
//                     <TooltipContent side="top" className="text-xs">
//                       {job.saved ? 'Remove from saved' : 'Save job'}
//                     </TooltipContent>
//                   </Tooltip>
//                 )}

//                 {isRecruiter && onEdit && (
//                   <Tooltip>
//                     <TooltipTrigger asChild>
//                       <Button
//                         variant="ghost"
//                         size="icon"
//                         className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10"
//                         onClick={(e) => { e.stopPropagation(); onEdit(job) }}
//                       >
//                         <Edit className="w-4 h-4" />
//                       </Button>
//                     </TooltipTrigger>
//                     <TooltipContent side="top" className="text-xs">Edit job</TooltipContent>
//                   </Tooltip>
//                 )}

//                 {isRecruiter && onDelete && (
//                   <Tooltip>
//                     <TooltipTrigger asChild>
//                       <Button
//                         variant="ghost"
//                         size="icon"
//                         className="h-8 w-8 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
//                         onClick={(e) => { e.stopPropagation(); onDelete(job.id) }}
//                       >
//                         <Trash2 className="w-4 h-4" />
//                       </Button>
//                     </TooltipTrigger>
//                     <TooltipContent side="top" className="text-xs">Delete</TooltipContent>
//                   </Tooltip>
//                 )}
//               </div>

//               <div className="flex items-center gap-2">
//                 <Button
//                   variant="ghost"
//                   size="sm"
//                   className="h-8 text-xs text-muted-foreground hover:text-primary hover:bg-primary/10 gap-1.5"
//                   onClick={(e) => { e.stopPropagation(); onViewDetails(job) }}
//                 >
//                   <Eye className="w-3.5 h-3.5" />
//                   Details
//                 </Button>

//                 {isCandidate && onQuickApply && job.status === 'Active' && (
//                   <Button
//                     size="sm"
//                     className="h-8 text-xs gap-1.5 shadow-sm"
//                     onClick={(e) => { e.stopPropagation(); onQuickApply(job) }}
//                   >
//                     <CheckCircle2 className="w-3.5 h-3.5" />
//                     Apply Now
//                   </Button>
//                 )}
//               </div>
//             </div>
//           </CardContent>
//         </Card>
//       </motion.div>
//     </TooltipProvider>
//   )
// }
