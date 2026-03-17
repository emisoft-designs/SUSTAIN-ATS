'use client'

import {
  MapPin, Briefcase, Clock, DollarSign, Users, Calendar,
  CheckCircle2, Sparkles, Edit, X, Tag, Loader2,
} from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { MatchScoreBadge } from '@/components/jobs/match-score-badge'
import { useGenerateJobSummary } from '@/hooks/use-jobs'
import type { Job } from '@/types/jobs'
import { cn } from '@/lib/utils'

interface ViewJobDialogProps {
  job: Job | null
  isOpen: boolean
  onClose: () => void
  onQuickApply: (job: Job) => void
  onEdit?: (job: Job) => void
  userRole: string
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider flex items-center gap-2 mb-3">
      <div className="w-1 h-4 bg-primary rounded-full flex-shrink-0" />
      {children}
    </h4>
  )
}

const STATUS_STYLES: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-400 dark:border-emerald-800',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-400 dark:border-amber-800',
  Closed: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-400 dark:border-red-800',
  Draft: 'bg-muted text-muted-foreground border-border',
}

export function ViewJobDialog({
  job, isOpen, onClose, onQuickApply, onEdit, userRole,
}: ViewJobDialogProps) {
  // Hook must be called unconditionally — before any early return
  const generateSummary = useGenerateJobSummary()

  if (!job) return null

  const isCandidate = userRole === 'candidate'
  const isRecruiter = userRole === 'recruiter'

  const postedAgo = job.created_at
    ? formatDistanceToNow(new Date(job.created_at), { addSuffix: true })
    : ''

  const deadlineFormatted = job.deadline
    ? format(new Date(job.deadline), 'MMM d, yyyy')
    : null

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          // Mobile: full-screen sheet from bottom
          'fixed inset-x-0 bottom-0 top-auto translate-x-0 translate-y-0',
          'rounded-t-2xl rounded-b-none',
          'h-[92dvh]',
          // Desktop: centered modal
          'sm:inset-auto sm:left-[50%] sm:top-[50%]',
          'sm:-translate-x-1/2 sm:-translate-y-1/2',
          'sm:rounded-2xl',
          'sm:max-w-[680px] sm:w-full sm:h-auto sm:max-h-[90dvh]',
          // Shared
          'flex flex-col p-0 gap-0 overflow-hidden border-border shadow-2xl',
        )}
      >
        {/* Mobile drag handle */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden flex-shrink-0">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/25" />
        </div>

        {/* Header */}
        <DialogHeader className="px-4 sm:px-6 pt-3 sm:pt-6 pb-4 border-b border-border bg-muted/30 flex-shrink-0">
          <div className="flex items-start gap-3 pr-6">
            {/* Company icon — hidden on smallest screens to save space */}
            <div className="hidden xs:flex w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-card border border-border shadow-sm items-center justify-center flex-shrink-0">
              <Briefcase className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
            </div>

            <div className="flex-1 min-w-0">
              {/* Title row */}
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <DialogTitle className="text-base sm:text-xl font-bold text-foreground leading-snug flex-1 min-w-0">
                  {job.title}
                </DialogTitle>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {job.match_score != null && isCandidate && (
                    <MatchScoreBadge score={job.match_score} breakdown={job.match_breakdown} size="md" />
                  )}
                  <Badge
                    variant="outline"
                    className={cn('text-xs whitespace-nowrap', STATUS_STYLES[job.status] ?? 'bg-muted')}
                  >
                    {job.status}
                  </Badge>
                </div>
              </div>

              {/* Department / company */}
              <DialogDescription className="text-primary font-medium mt-0.5 text-sm">
                {job.department}
                {job.company_name && (
                  <span className="text-muted-foreground font-normal"> · {job.company_name}</span>
                )}
              </DialogDescription>

              {/* Meta pills — wraps naturally on mobile */}
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin className="w-3 h-3 flex-shrink-0" />{job.location}</span>
                <span className="flex items-center gap-1"><Briefcase className="w-3 h-3 flex-shrink-0" />{job.job_type}</span>
                {job.salary && <span className="flex items-center gap-1"><DollarSign className="w-3 h-3 flex-shrink-0" />{job.salary}</span>}
                <span className="flex items-center gap-1"><Clock className="w-3 h-3 flex-shrink-0" />{postedAgo}</span>
                <span className="flex items-center gap-1"><Users className="w-3 h-3 flex-shrink-0" />{job.applicants} applicants</span>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Scrollable body — native overflow scroll for momentum on iOS */}
        <div className="flex-1 overflow-y-auto overscroll-contain -webkit-overflow-scrolling-touch">
          <div className="px-4 sm:px-6 py-5 space-y-6">

            {/* Stats grid — 2 cols on mobile, 4 on sm+ */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
              {[
                { label: 'Salary',   value: job.salary || 'Not specified', icon: DollarSign },
                { label: 'Type',     value: job.job_type,                  icon: Briefcase  },
                { label: 'Posted',   value: postedAgo,                     icon: Clock      },
                { label: 'Deadline', value: deadlineFormatted || 'Open',   icon: Calendar   },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} className="bg-muted/50 rounded-xl p-2.5 sm:p-3 border border-border">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-muted-foreground flex-shrink-0" />
                    <span className="text-[10px] sm:text-xs text-muted-foreground font-medium uppercase tracking-wide truncate">
                      {label}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-foreground truncate">{value}</div>
                </div>
              ))}
            </div>

            {/* AI Summary */}
            {job.ai_summary ? (
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 sm:p-4 flex gap-3">
                <Sparkles className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-primary uppercase tracking-wider">AI Summary</span>
                    {isRecruiter && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs px-2 text-primary hover:text-primary gap-1"
                        disabled={generateSummary.isPending}
                        onClick={() => generateSummary.mutate(job.id)}
                      >
                        {generateSummary.isPending
                          ? <Loader2 className="w-3 h-3 animate-spin" />
                          : <Sparkles className="w-3 h-3" />}
                        Regenerate
                      </Button>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-foreground leading-relaxed">{job.ai_summary}</p>
                </div>
              </div>
            ) : isRecruiter && (
              <div className="bg-muted/50 border border-dashed border-border rounded-xl p-3 sm:p-4 flex items-center gap-3">
                <Sparkles className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground">No AI summary yet.</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs shrink-0"
                  disabled={generateSummary.isPending}
                  onClick={() => generateSummary.mutate(job.id)}
                >
                  {generateSummary.isPending
                    ? <><Loader2 className="w-3 h-3 animate-spin" />Generating...</>
                    : <><Sparkles className="w-3 h-3" />Generate Summary</>}
                </Button>
              </div>
            )}

            <Separator />

            {/* Description */}
            <div>
              <SectionTitle>Job Description</SectionTitle>
              <p className="text-xs sm:text-sm text-muted-foreground leading-7 whitespace-pre-wrap">
                {job.description}
              </p>
            </div>

            {/* Requirements */}
            {job.requirements && job.requirements.length > 0 && (
              <div>
                <SectionTitle>Requirements</SectionTitle>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {job.requirements.map((req, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-muted-foreground">
                      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary mt-0.5 flex-shrink-0" />
                      {req}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Benefits */}
            {job.benefits && job.benefits.length > 0 && (
              <div>
                <SectionTitle>Benefits & Perks</SectionTitle>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {job.benefits.map((benefit, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-muted-foreground">
                      <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary mt-0.5 flex-shrink-0" />
                      {benefit}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Skills */}
            {job.skills_required && job.skills_required.length > 0 && (
              <div>
                <SectionTitle>Key Skills</SectionTitle>
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  {job.skills_required.map((skill) => (
                    <span
                      key={skill}
                      className="text-xs px-2.5 py-1 bg-primary/10 text-primary border border-primary/20 rounded-full font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Keywords */}
            {job.keywords && job.keywords.length > 0 && (
              <div>
                <SectionTitle>Keywords</SectionTitle>
                <div className="flex flex-wrap gap-1.5">
                  {job.keywords.map((kw: any) => (
                    <span
                      key={kw.id ?? kw}
                      className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded-full flex items-center gap-1"
                    >
                      <Tag className="w-2.5 h-2.5 flex-shrink-0" />{kw.word ?? kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom padding so last item clears the sticky footer */}
            <div className="h-2" />
          </div>
        </div>

        {/* Footer — sticky at bottom */}
        <DialogFooter
          className={cn(
            'px-6 sm:px-8 py-4 sm:py-6 border-t border-border bg-muted/30 flex items-center justify-between',
            'flex flex-row items-center justify-between gap-2',
            // Safe area padding for iOS home indicator
            'pb-[max(0.75rem,env(safe-area-inset-bottom))]',
          )}
        >
          {/* <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-muted-foreground gap-1.5"
          >
            <X className="w-4 h-4" />
            <span className="hidden md:inline">Close</span>
          </Button> */}

          <div className="flex items-center gap-2">
            {isRecruiter && onEdit && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => { onClose(); onEdit(job) }}
              >
                <Edit className="w-4 h-4" />
                <span className=" md:inline">Edit Job</span>
              </Button>
            )}

            {isCandidate && job.status === 'Active' && (
              <Button
                size="sm"
                className="shadow-md gap-1.5"
                onClick={() => { onClose(); onQuickApply(job) }}
              >
                <CheckCircle2 className="w-4 h-4" />
                Apply
                <span className="hidden md:inline"> for this Role</span>
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}