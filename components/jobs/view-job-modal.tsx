'use client'

import {
  MapPin, Briefcase, Clock, DollarSign, Users, Calendar,
  CheckCircle2, Sparkles, Edit, X, Tag,
} from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { MatchScoreBadge } from '@/components/jobs/match-score-badge'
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
    <h4 className="font-semibold text-foreground text-sm uppercase tracking-wider flex items-center gap-2 mb-3">
      <div className="w-1 h-4 bg-primary rounded-full" />
      {children}
    </h4>
  )
}

const STATUS_STYLES: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200',
  Closed: 'bg-red-50 text-red-700 border-red-200',
  Draft: 'bg-muted text-muted-foreground border-border',
}

export function ViewJobDialog({ job, isOpen, onClose, onQuickApply, onEdit, userRole }: ViewJobDialogProps) {
  if (!job) return null

  const isCandidate = userRole === 'candidate'
  const isRecruiter = userRole === 'recruiter'

  const postedAgo = job.posted_date
    ? formatDistanceToNow(new Date(job.posted_date), { addSuffix: true })
    : ''

  const deadlineFormatted = job.deadline
    ? format(new Date(job.deadline), 'MMM d, yyyy')
    : null

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[720px] w-full max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl border-border shadow-2xl">

        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-5 border-b border-border bg-muted/30">
          <div className="flex items-start gap-4 pr-8">
            <div className="w-14 h-14 rounded-xl bg-card border border-border shadow-sm flex items-center justify-center flex-shrink-0">
              <Briefcase className="w-6 h-6 text-primary" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <DialogTitle className="text-xl font-bold text-foreground leading-snug">
                  {job.title}
                </DialogTitle>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {job.match_score != null && isCandidate && (
                    <MatchScoreBadge score={job.match_score} breakdown={job.match_breakdown} size="md" />
                  )}
                  <Badge
                    variant="outline"
                    className={cn('text-xs', STATUS_STYLES[job.status] ?? 'bg-muted')}
                  >
                    {job.status}
                  </Badge>
                </div>
              </div>
              <DialogDescription className="text-primary font-medium mt-0.5">
                {job.department}
                {job.company && <span className="text-muted-foreground font-normal"> {'·'} {job.company}</span>}
              </DialogDescription>

              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{job.location}</span>
                <span className="flex items-center gap-1"><Briefcase className="w-3 h-3" />{job.type}</span>
                {job.salary && <span className="flex items-center gap-1"><DollarSign className="w-3 h-3" />{job.salary}</span>}
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{postedAgo}</span>
                <span className="flex items-center gap-1"><Users className="w-3 h-3" />{job.applicants} applicants</span>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        <ScrollArea className="flex-1">
          <div className="px-6 py-6 space-y-7">
            {/* Stats grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Salary', value: job.salary || 'Not specified', icon: DollarSign },
                { label: 'Type', value: job.type, icon: Briefcase },
                { label: 'Posted', value: postedAgo, icon: Clock },
                { label: 'Deadline', value: deadlineFormatted || 'Open', icon: Calendar },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} className="bg-muted/50 rounded-xl p-3 border border-border">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</span>
                  </div>
                  <div className="text-sm font-semibold text-foreground">{value}</div>
                </div>
              ))}
            </div>

            {/* AI Summary */}
            {job.ai_summary && (
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex gap-3">
                <Sparkles className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                <div>
                  <div className="text-xs font-bold text-primary uppercase tracking-wider mb-1">AI Summary</div>
                  <p className="text-sm text-foreground leading-relaxed">{job.ai_summary}</p>
                </div>
              </div>
            )}

            <Separator />

            {/* Description */}
            <div>
              <SectionTitle>Job Description</SectionTitle>
              <p className="text-sm text-muted-foreground leading-7 whitespace-pre-wrap">{job.description}</p>
            </div>

            {/* Requirements */}
            {job.requirements && job.requirements.length > 0 && (
              <div>
                <SectionTitle>Requirements</SectionTitle>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {job.requirements.map((req, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                      <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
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
                    <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                      <Sparkles className="w-4 h-4 text-sustain-accent mt-0.5 flex-shrink-0" />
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
                <div className="flex flex-wrap gap-2">
                  {job.skills_required.map((skill) => (
                    <span key={skill} className="text-xs px-3 py-1 bg-primary/10 text-primary border border-primary/20 rounded-full font-medium">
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
                    <span key={kw.id ?? kw} className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded-full flex items-center gap-1">
                      <Tag className="w-2.5 h-2.5" />{kw.word ?? kw}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Footer */}
        <DialogFooter className="px-6 py-4 border-t border-border bg-muted/30 flex items-center justify-between">
          <Button variant="ghost" onClick={onClose} className="text-muted-foreground gap-2">
            <X className="w-4 h-4" />
            Close
          </Button>

          <div className="flex items-center gap-2">
            {isRecruiter && onEdit && (
              <Button variant="outline" className="gap-2" onClick={() => { onClose(); onEdit(job) }}>
                <Edit className="w-4 h-4" />
                Edit Job
              </Button>
            )}

            {isCandidate && job.status === 'Active' && (
              <Button className="shadow-md gap-2" onClick={() => { onClose(); onQuickApply(job) }}>
                <CheckCircle2 className="w-4 h-4" />
                Apply for this Role
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
