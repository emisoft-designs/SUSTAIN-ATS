'use client'

import { motion } from 'framer-motion'
import { formatDistanceToNow } from 'date-fns'
import {
  MapPin, Briefcase, Clock, DollarSign, Users,
  Bookmark, BookmarkCheck, Eye, Edit, Trash2, CheckCircle2, Zap, UserPlus,
} from 'lucide-react'
import Link from 'next/link'
import { Badge }    from '@/components/ui/badge'
import { Button }   from '@/components/ui/button'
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

/** job_type is already a human-readable label (e.g. 'Full-time') */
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
  /** Candidate-only — fires when the candidate clicks Apply Now */
  onQuickApply?: (job: UIJobPost) => void
  /** Recruiter-only */
  onEdit?: (job: UIJobPost) => void
  /** Candidate-only — toggles saved state */
  onSave?: (job: UIJobPost) => void
  /** Recruiter / admin only */
  onDelete?: (id: string) => void
  /**
   * Candidate-only — fires when the match score badge is clicked.
   * Parent opens MatchDetailModal with the job.
   */
  onMatchScoreClick?: (job: UIJobPost) => void
  userRole?: UserRole
  /** When false, active jobs show a "Sign Up to Apply" button for guests */
  isAuthenticated?: boolean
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
  onMatchScoreClick,
  userRole,
  isAuthenticated = false,
  index = 0,
}: JobCardProps) {
  const isCandidate = userRole === 'candidate'
  const isRecruiter = userRole === 'recruiter' || userRole === 'admin'

  const postedAgo = job.created_at
    ? formatDistanceToNow(new Date(job.created_at), { addSuffix: true })
    : ''

  return (
    <TooltipProvider>
      <motion.article
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.3) }}
        layout
        aria-label={`${job.title}${job.company_name ? ` at ${job.company_name}` : ''}`}
      >
        <Card
          className={cn(
            'group relative overflow-hidden transition-all duration-200 flex flex-col h-full',
            'border-border bg-card shadow-sm hover:shadow-md hover:border-primary/30 cursor-pointer',
            isSelected && 'border-primary bg-primary/5 shadow-md ring-1 ring-primary/30',
          )}
        >
          {isSelected && (
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-l-lg" aria-hidden="true" />
          )}

          <CardContent className="p-5 flex flex-col flex-1">

            {/* Top row */}
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                {onToggleSelect && (
                  <div
                    className="mt-0.5 flex-shrink-0"
                    onClick={(e) => { e.stopPropagation(); onToggleSelect(job.id) }}
                  >
                    <Checkbox
                      checked={isSelected}
                      aria-label={`Select ${job.title}`}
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
                  <div className="flex items-center gap-2 mt-0.5 min-w-0">
                    {job.department && (
                      <span className="text-sm text-primary font-medium truncate">{job.department}</span>
                    )}
                    {job.company_name && (
                      <>
                        {job.department && <span className="text-muted-foreground/40 flex-shrink-0">•</span>}
                        <span className="text-sm text-muted-foreground truncate">{job.company_name}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                {/* Match score badge — candidate only, clickable to open detail modal */}
                {job.match_score != null && isCandidate && (
                  <MatchScoreBadge
                    score={job.match_score}
                    size="sm"
                    onClick={onMatchScoreClick ? () => onMatchScoreClick(job) : undefined}
                  />
                )}
                <Badge
                  variant="outline"
                  className={cn('text-xs font-medium', STATUS_STYLES[job.status])}
                >
                  {job.status}
                </Badge>
              </div>
            </div>

            {/* Meta row */}
            <div
              className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground mb-3"
              onClick={() => onViewDetails(job)}
            >
              {job.location && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />{job.location}
                </span>
              )}
              {job.job_type && (
                <span className="flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                  <span className={cn('px-1.5 py-0.5 rounded text-xs font-medium', TYPE_COLORS[job.job_type] ?? 'bg-muted text-muted-foreground')}>
                    {job.job_type}
                  </span>
                </span>
              )}
              {job.salary && (
                <span className="flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />{job.salary}
                </span>
              )}
              {postedAgo && (
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />{postedAgo}
                </span>
              )}
              {job.applications_count > 0 && (
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                  {job.applications_count} applicants
                </span>
              )}
            </div>

            {/* Skills */}
            {job.skills_required.length > 0 && (
              <div
                className="flex flex-wrap gap-1.5 mb-3"
                onClick={() => onViewDetails(job)}
                aria-label="Required skills"
              >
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
                <Zap className="w-3.5 h-3.5 text-sustain-accent flex-shrink-0" aria-hidden="true" />
                <span className="text-xs text-muted-foreground">{job.seniority_level}</span>
              </div>
            )}

            {/* Action row */}
            <div className="flex items-center justify-between gap-2 mt-auto pt-3 border-t border-border">
              <div className="flex items-center gap-1">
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
                        aria-label={job.saved ? 'Remove from saved jobs' : 'Save this job'}
                        onClick={(e) => { e.stopPropagation(); onSave(job) }}
                      >
                        {job.saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">
                      {job.saved ? 'Remove from saved' : 'Save job'}
                    </TooltipContent>
                  </Tooltip>
                )}

                {isRecruiter && onEdit && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10"
                        aria-label="Edit job"
                        onClick={(e) => { e.stopPropagation(); onEdit(job) }}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">Edit job</TooltipContent>
                  </Tooltip>
                )}

                {isRecruiter && onDelete && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        aria-label="Delete job"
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
                  aria-label={`View details for ${job.title}`}
                  onClick={(e) => { e.stopPropagation(); onViewDetails(job) }}
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  Details
                </Button>

                {isCandidate && onQuickApply && job.status === 'Active' && (
                  <Button
                    size="sm"
                    className="h-8 text-xs gap-1.5 shadow-sm"
                    aria-label={`Apply for ${job.title}`}
                    onClick={(e) => { e.stopPropagation(); onQuickApply(job) }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Apply Now
                  </Button>
                )}

                {!isAuthenticated && !isRecruiter && job.status === 'Active' && (
                  <Button
                    size="sm"
                    className="h-8 text-xs gap-1.5 shadow-sm"
                    aria-label="Sign up to apply"
                    asChild
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Link href="/sign-up/candidate">
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Sign Up
                    </Link>
                  </Button>
                )}
              </div>
            </div>

          </CardContent>
        </Card>
      </motion.article>
    </TooltipProvider>
  )
}
