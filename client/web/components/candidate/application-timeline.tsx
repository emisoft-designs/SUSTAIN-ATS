// src/components/candidate/ApplicationTimeline.tsx
'use client'

import React from 'react'
import { useParams } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  Building, MapPin, Clock, MessageSquare, FileX,
  CheckCircle2, XCircle, CircleDot, Trophy, TrendingUp,
  Send, Search, ShieldCheck, ClipboardList, Video, Users, FileCheck,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogClose,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { MatchReviewModal } from '@/components/shared/match-review-modal'
import type { Application } from '@/types'

// ── Stage styling — explicit maps to prevent Tailwind purging ─────────────────
const STAGE_BADGE: Record<string, string> = {
  applied:     'bg-blue-50 text-blue-700 border-blue-200',
  screening:   'bg-amber-50 text-amber-700 border-amber-200',
  background:  'bg-orange-50 text-orange-700 border-orange-200',
  assessment:  'bg-purple-50 text-purple-700 border-purple-200',
  video_intro: 'bg-pink-50 text-pink-700 border-pink-200',
  interview:   'bg-violet-50 text-violet-700 border-violet-200',
  offer:       'bg-emerald-50 text-emerald-700 border-emerald-200',
  hired:       'bg-green-50 text-green-700 border-green-200',
  rejected:    'bg-red-50 text-red-700 border-red-200',
}

const STAGE_COLORS_CSS: Record<string, string> = {
  applied:     '#3b82f6',
  screening:   '#f59e0b',
  background:  '#f97316',
  assessment:  '#a855f7',
  video_intro: '#ec4899',
  interview:   '#7c3aed',
  offer:       '#10b981',
  hired:       '#16a34a',
  rejected:    '#ef4444',
}

// Timeline node backgrounds
const STAGE_NODE_BG: Record<string, string> = {
  applied:     'bg-blue-500',
  screening:   'bg-amber-500',
  background:  'bg-orange-500',
  assessment:  'bg-purple-500',
  video_intro: 'bg-pink-500',
  interview:   'bg-violet-600',
  offer:       'bg-emerald-500',
  hired:       'bg-green-600',
  rejected:    'bg-red-500',
}

// Card left-border color
const STAGE_BORDER_L: Record<string, string> = {
  applied:     'border-l-blue-400',
  screening:   'border-l-amber-400',
  background:  'border-l-orange-400',
  assessment:  'border-l-purple-400',
  video_intro: 'border-l-pink-400',
  interview:   'border-l-violet-500',
  offer:       'border-l-emerald-400',
  hired:       'border-l-green-500',
  rejected:    'border-l-red-400',
}

// Subtle card tint for milestone/terminal stages
const STAGE_CARD_TINT: Record<string, string> = {
  hired:    'bg-green-50/40 dark:bg-green-950/10',
  offer:    'bg-emerald-50/30 dark:bg-emerald-950/10',
  rejected: 'bg-red-50/30 dark:bg-red-950/10',
}

// Node icons
const STAGE_NODE_ICON: Record<string, React.ElementType> = {
  applied:     Send,
  screening:   Search,
  background:  ShieldCheck,
  assessment:  ClipboardList,
  video_intro: Video,
  interview:   Users,
  offer:       FileCheck,
  hired:       Trophy,
  rejected:    XCircle,
}

// Pipeline progress percentages
const STAGE_PROGRESS_PCT: Record<string, number> = {
  applied: 10, screening: 22, background: 35, assessment: 48,
  video_intro: 60, interview: 73, offer: 87, hired: 100, rejected: 0,
}

const PIPELINE_STAGES = [
  { key: 'applied',     label: 'Applied'    },
  { key: 'screening',   label: 'Screening'  },
  { key: 'background',  label: 'Background' },
  { key: 'assessment',  label: 'Assessment' },
  { key: 'video_intro', label: 'Video'      },
  { key: 'interview',   label: 'Interview'  },
  { key: 'offer',       label: 'Offer'      },
  { key: 'hired',       label: 'Hired'      },
]

function StageBadge({ stage }: { stage: string }) {
  return (
    <Badge variant="outline" className={`text-xs capitalize border whitespace-nowrap ${STAGE_BADGE[stage] ?? 'bg-gray-100 text-gray-600'}`}>
      {stage.replace('_', ' ')}
    </Badge>
  )
}

// ── Pipeline Stepper ──────────────────────────────────────────────────────────
function PipelineStepper({ stage, isRejected }: { stage: string; isRejected?: boolean }) {
  const currentIdx = PIPELINE_STAGES.findIndex(s => s.key === stage)
  const pct = isRejected ? 0 : (STAGE_PROGRESS_PCT[stage] ?? 0)

  return (
    <div className="space-y-4">
      <div>
        <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
          <span>Application Progress</span>
          <span className="font-semibold" style={{ color: isRejected ? '#ef4444' : (STAGE_COLORS_CSS[stage] ?? '#94a3b8') }}>
            {isRejected ? 'Not progressing' : `${pct}%`}
          </span>
        </div>
        <Progress
          value={isRejected ? 100 : pct}
          className={`h-2 ${isRejected ? '[&>div]:bg-red-500' : ''}`}
        />
      </div>

      <div className="flex items-center justify-between relative">
        <div className="absolute inset-x-0 top-3 h-0.5 bg-muted z-0" />
        {PIPELINE_STAGES.map((s, idx) => {
          const isPast    = idx < currentIdx
          const isCurrent = idx === currentIdx
          const isFuture  = idx > currentIdx
          return (
            <div key={s.key} className="flex flex-col items-center gap-1 z-10" style={{ width: `${100 / PIPELINE_STAGES.length}%` }}>
              <div className={[
                'w-6 h-6 rounded-full flex items-center justify-center border-2 transition-all',
                isCurrent  ? 'border-primary bg-primary text-primary-foreground shadow-md scale-110' : '',
                isPast     ? 'border-emerald-500 bg-emerald-500 text-white' : '',
                isFuture   ? 'border-muted-foreground/30 bg-background text-muted-foreground/40' : '',
                isRejected && isCurrent ? 'border-red-500 bg-red-500 text-white scale-110' : '',
              ].join(' ')}>
                {isPast
                  ? <CheckCircle2 className="w-3.5 h-3.5" />
                  : isCurrent && isRejected
                    ? <XCircle className="w-3.5 h-3.5" />
                    : isCurrent
                      ? <CircleDot className="w-3.5 h-3.5" />
                      : <span className="w-1.5 h-1.5 rounded-full bg-current" />
                }
              </div>
              <span className={[
                'text-[9px] font-medium text-center leading-tight',
                isCurrent ? 'text-primary font-semibold' : '',
                isPast    ? 'text-emerald-600' : '',
                isFuture  ? 'text-muted-foreground/50' : '',
              ].join(' ')}>
                {s.label}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Application Details Dialog ────────────────────────────────────────────────
function ApplicationDetailsDialog({ application, open, onClose }: { application: Application; open: boolean; onClose: () => void }) {
  const req: string[] = (application as any).job_requirements ?? []
  const ben: string[] = (application as any).job_benefits ?? []
  const isRejected    = application.stage === 'rejected' || application.status === 'rejected'
  const stageLogs: any[] = (application.stage_logs ?? []).slice().sort(
    (a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime()
  )

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[640px] w-full max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-3">
          <DialogTitle className="text-lg font-semibold">{(application as any).job_title ?? 'Job Details'}</DialogTitle>
          <DialogDescription>
            {(application as any).job_company} &middot; {(application as any).job_location}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1">
          <div className="px-6 pb-6 space-y-6 py-4">
            {/* Pipeline Progress */}
            <div className={`rounded-xl p-4 border ${isRejected ? 'border-red-200 bg-red-50/50 dark:bg-red-950/20' : 'border-primary/20 bg-primary/5'}`}>
              {isRejected && (
                <div className="flex items-center gap-2 mb-3">
                  <XCircle className="w-4 h-4 text-red-500" />
                  <p className="text-sm font-semibold text-red-600">Application not progressing</p>
                </div>
              )}
              <PipelineStepper stage={application.stage} isRejected={isRejected} />
            </div>

            {/* Scores */}
            {(application.match_score > 0 || application.interview_score > 0 || application.final_score > 0) && (
              <div>
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />Scores
                </h4>
                <div className="grid grid-cols-3 gap-3">
                  <MatchReviewModal
                    jobId={application.job}
                    trigger={
                      <div className="bg-muted/50 rounded-lg p-3 text-center cursor-pointer hover:bg-blue-50 hover:border-blue-200 border border-transparent transition-colors"
                        title="Click to view AI match analysis">
                        <p className="text-2xl font-bold text-blue-600" style={{ fontFamily: 'Syne, sans-serif' }}>
                          {Math.round(application.match_score ?? 0)}%
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">Match</p>
                        <Progress value={application.match_score ?? 0} className="h-1 mt-2" />
                      </div>
                    }
                  />
                  {[
                    { label: 'Interview', val: application.interview_score,  color: 'text-violet-600' },
                    { label: 'Final',     val: application.final_score,      color: 'text-emerald-600' },
                  ].map(({ label, val, color }) => (
                    <div key={label} className="bg-muted/50 rounded-lg p-3 text-center">
                      <p className={`text-2xl font-bold ${color}`} style={{ fontFamily: 'Syne, sans-serif' }}>
                        {Math.round(val ?? 0)}%
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
                      <Progress value={val ?? 0} className="h-1 mt-2" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Summary Grid */}
            <div className="grid grid-cols-2 gap-3 bg-muted/50 p-4 rounded-xl">
              {[
                { label: 'Stage',    value: <StageBadge stage={application.stage} /> },
                { label: 'Status',   value: <span className="text-sm capitalize">{application.status?.replace('_', ' ') ?? '—'}</span> },
                { label: 'Contract', value: <span className="text-sm capitalize">{(application as any).job_type ?? '—'}</span> },
                { label: 'Applied',  value: <span className="text-sm">{new Date((application as any).applied_date ?? application.created_at).toLocaleDateString()}</span> },
              ].map(({ label, value }) => (
                <div key={label}>
                  <p className="text-xs text-muted-foreground mb-1">{label}</p>
                  {value}
                </div>
              ))}
            </div>

            {/* Recruiter Feedback */}
            {application.feedback && (
              <div className="bg-amber-50 dark:bg-amber-950/30 rounded-xl p-4 border border-amber-200/60">
                <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-200 mb-1">Recruiter Feedback</h4>
                <p className="text-sm text-amber-700 dark:text-amber-300 leading-relaxed">{application.feedback}</p>
              </div>
            )}

            {/* Stage History */}
            {stageLogs.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-3">Stage History</h4>
                <div className="space-y-2">
                  {stageLogs.map((log: any) => (
                    <div key={log.id} className="flex items-center gap-3 text-xs">
                      <div className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: STAGE_COLORS_CSS[log.to_stage] }} />
                      <span className="text-muted-foreground">{new Date(log.changed_at).toLocaleDateString()}</span>
                      <span className="font-medium capitalize">&rarr; {log.to_stage?.replace('_', ' ')}</span>
                      {log.notes && <span className="text-muted-foreground italic truncate">&ldquo;{log.notes}&rdquo;</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Separator />

            {/* Job Description */}
            {(application as any).job_description && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Job Description</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">{(application as any).job_description}</p>
              </div>
            )}

            {/* Requirements */}
            {req.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Requirements</h4>
                <ul className="space-y-1">
                  {req.map((r, i) => <li key={i} className="text-sm text-muted-foreground flex items-start gap-1.5"><span className="text-primary mt-0.5">&bull;</span>{r}</li>)}
                </ul>
              </div>
            )}

            {/* Benefits */}
            {ben.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Benefits</h4>
                <ul className="space-y-1">
                  {ben.map((b, i) => <li key={i} className="text-sm text-muted-foreground flex items-start gap-1.5"><span className="text-emerald-500 mt-0.5">&#10003;</span>{b}</li>)}
                </ul>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="px-6 pb-5 border-t pt-4">
          <DialogClose asChild><Button className="w-full gradient-brand text-white">Close</Button></DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── ApplicationTimeline ───────────────────────────────────────────────────────
interface ApplicationTimelineProps {
  applications: Application[]
  loading?: boolean
  onWithdraw?: (id: string) => void
}

export function ApplicationTimeline({ applications, loading, onWithdraw }: ApplicationTimelineProps) {
  const params = useParams<{ id: string }>()
  const candidateId = params?.id ?? ''
  
  const router = useRouter()
  const [detailApp, setDetailApp] = React.useState<Application | null>(null)

  // ── Loading skeleton ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-1">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3.5 w-56" />
        </div>
        {[1, 2, 3].map(i => (
          <div key={i} className="flex gap-4">
            <div className="hidden sm:flex flex-col items-center shrink-0">
              <Skeleton className="w-10 h-10 rounded-full" />
            </div>
            <Card className="flex-1 border-l-4 border-l-muted">
              <CardContent className="p-4 sm:p-5 space-y-3">
                <div className="flex justify-between items-start">
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="h-1.5 w-full rounded-full" />
                <div className="flex gap-2">
                  <Skeleton className="h-7 w-24 rounded-md" />
                  <Skeleton className="h-7 w-20 rounded-md" />
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    )
  }

  // ── Empty state ─────────────────────────────────────────────────────────────
  if (applications.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 text-center py-16 border border-dashed border-border rounded-2xl">
        <FileX className="w-12 h-12 text-muted-foreground/25" />
        <p className="font-semibold text-muted-foreground">No applications yet</p>
        <p className="text-sm text-muted-foreground max-w-xs">
          Start browsing jobs to find your next opportunity.
        </p>
        <Button className="gradient-brand text-white mt-2" asChild>
          <a href={`/candidate/${candidateId}/jobs`}>Browse Jobs</a>
        </Button>
      </div>
    )
  }

  // ── Timeline ────────────────────────────────────────────────────────────────
  return (
    <>
      {/* Section header */}
      <div className="mb-1">
        <h3 className="font-semibold font-serif text-base">Application Timeline</h3>
        <p className="text-xs text-muted-foreground">
          {applications.length} application{applications.length !== 1 ? 's' : ''} &middot; most recent first
        </p>
      </div>

      {/* Timeline container */}
      <div className="relative">
        {/* Vertical connecting line — sm+ only */}
        <div
          className="absolute left-[19px] top-6 bottom-6 w-px hidden sm:block"
          style={{
            background: 'linear-gradient(to bottom, transparent 0%, var(--color-border) 8%, var(--color-border) 92%, transparent 100%)',
          }}
        />

        <div className="space-y-4 sm:space-y-5">
          {applications.map((app, i) => {
            const NodeIcon   = STAGE_NODE_ICON[app.stage] ?? CircleDot
            const isRejected = app.stage === 'rejected' || app.status === 'rejected'
            const isHired    = app.stage === 'hired'
            const pct        = isRejected ? 0 : (STAGE_PROGRESS_PCT[app.stage] ?? 0)
            const appliedDate = new Date((app as any).applied_date ?? app.created_at)
            const dateStr    = appliedDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
            const borderL    = STAGE_BORDER_L[app.stage] ?? 'border-l-border'
            const tint       = STAGE_CARD_TINT[app.stage] ?? ''
            const nodeBg     = STAGE_NODE_BG[app.stage] ?? 'bg-muted-foreground'

            return (
              <motion.div
                key={app.id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06, type: 'spring', stiffness: 280, damping: 26 }}
                className="flex gap-3 sm:gap-4"
              >
                {/* ── Timeline node (sm+) ─────────────────────────────── */}
                <div className="hidden sm:flex flex-col items-center shrink-0 pt-4 z-10">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: i * 0.06 + 0.08, type: 'spring', stiffness: 380, damping: 22 }}
                    className={[
                      'w-10 h-10 rounded-full flex items-center justify-center',
                      'shadow-md border-[3px] border-background',
                      nodeBg,
                    ].join(' ')}
                  >
                    <NodeIcon className="w-4 h-4 text-white" />
                  </motion.div>

                  {/* Date label below node */}
                  <span className="text-[10px] text-muted-foreground mt-1.5 whitespace-nowrap font-medium">
                    {appliedDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                  </span>
                </div>

                {/* ── Card ────────────────────────────────────────────── */}
                <Card className={[
                  'flex-1 border-l-4 overflow-hidden transition-all duration-200',
                  'hover:shadow-md',
                  borderL, tint,
                ].join(' ')}>
                  <CardContent className="p-4 sm:p-5">
                    {/* Mobile: stage dot + date */}
                    <div className="flex items-center gap-2 mb-2.5 sm:hidden">
                      <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${nodeBg}`} />
                      <span className="text-xs text-muted-foreground font-medium">{dateStr}</span>
                    </div>

                    {/* Title + badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-sm sm:text-base truncate leading-snug">
                          {(app as any).job_title ?? 'Untitled Position'}
                        </h4>
                        <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 mt-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Building className="w-3 h-3 shrink-0" />
                            {(app as any).job_company ?? '—'}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {(app as any).job_location ?? '—'}
                          </span>
                        </div>
                      </div>
                      <StageBadge stage={app.stage} />
                    </div>

                    {/* Pipeline progress mini-bar */}
                    <div className="mt-3 sm:mt-4">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                        <span>Pipeline</span>
                        <span
                          className="font-semibold"
                          style={{ color: isRejected ? '#ef4444' : (STAGE_COLORS_CSS[app.stage] ?? '#94a3b8') }}
                        >
                          {isRejected ? 'Not advancing' : `${pct}%`}
                        </span>
                      </div>
                      <Progress
                        value={isRejected ? 100 : pct}
                        className={[
                          'h-1.5',
                          isRejected ? '[&>div]:bg-red-400' : '',
                          isHired    ? '[&>div]:bg-green-500' : '',
                        ].join(' ')}
                      />
                    </div>

                    {/* Meta row */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs text-muted-foreground">
                      <span className="hidden sm:flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Applied {dateStr}
                      </span>
                      {(app as any).job_salary && (
                        <span className="font-semibold text-foreground">
                          {(app as any).job_salary}
                        </span>
                      )}
                      {(app.match_score ?? 0) > 0 && (
                        <span className="text-blue-600 font-semibold">
                          {Math.round(app.match_score)}% match
                        </span>
                      )}
                      {isHired && (
                        <span className="flex items-center gap-1 text-green-600 font-semibold">
                          <Trophy className="w-3 h-3" /> Hired
                        </span>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1"
                        onClick={() => setDetailApp(app)}
                      >
                        View Details
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs gap-1"
                        onClick={() => router.push(`/candidate/${candidateId}/messages?company=${encodeURIComponent((app as any).job_company ?? '')}`)}
                      >
                        <MessageSquare className="w-3 h-3" />Message
                      </Button>
                      {app.stage === 'applied' && onWithdraw && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs text-destructive hover:bg-destructive/10 ml-auto"
                          onClick={() => onWithdraw(app.id)}
                        >
                          Withdraw
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}
        </div>
      </div>

      {/* Detail dialog */}
      {detailApp && (
        <ApplicationDetailsDialog
          application={detailApp}
          open={!!detailApp}
          onClose={() => setDetailApp(null)}
        />
      )}
    </>
  )
}
