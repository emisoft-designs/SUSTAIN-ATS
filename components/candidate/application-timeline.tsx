// src/components/candidate/ApplicationTimeline.tsx
'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { Building, MapPin, Clock, MessageSquare, Filter, Loader2, FileX, CheckCircle2, XCircle, CircleDot, Trophy, TrendingUp } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import type { Application } from '@/types'

// ── Stage styling ─────────────────────────────────────────────────────────────
const STAGE_DOT: Record<string, string> = {
  applied: 'bg-blue-500',
  screening: 'bg-amber-500',
  background: 'bg-orange-500',
  assessment: 'bg-purple-500',
  video_intro: 'bg-pink-500',
  interview: 'bg-violet-500',
  offer: 'bg-emerald-500',
  hired: 'bg-green-600',
  rejected: 'bg-red-500',
}

const STAGE_BADGE: Record<string, string> = {
  applied: 'bg-blue-50 text-blue-700 border-blue-200',
  screening: 'bg-amber-50 text-amber-700 border-amber-200',
  background: 'bg-orange-50 text-orange-700 border-orange-200',
  assessment: 'bg-purple-50 text-purple-700 border-purple-200',
  video_intro: 'bg-pink-50 text-pink-700 border-pink-200',
  interview: 'bg-violet-50 text-violet-700 border-violet-200',
  offer: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  hired: 'bg-green-50 text-green-700 border-green-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
}

function StageBadge({ stage }: { stage: string }) {
  return (
    <Badge variant="outline" className={`text-xs capitalize border ${STAGE_BADGE[stage] ?? 'bg-gray-100 text-gray-600'}`}>
      {stage.replace('_', ' ')}
    </Badge>
  )
}

// ── Pipeline Stepper ──────────────────────────────────────────────────────────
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

const STAGE_PROGRESS_PCT: Record<string, number> = {
  applied: 10, screening: 22, background: 35, assessment: 48,
  video_intro: 60, interview: 73, offer: 87, hired: 100,
}

const STAGE_COLORS_CSS: Record<string, string> = {
  applied:     '#94a3b8', screening:  '#60a5fa', background: '#a78bfa',
  assessment:  '#f59e0b', video_intro:'#ec4899', interview:  '#3b82f6',
  offer:       '#10b981', hired:      '#059669', rejected:   '#ef4444',
}

function PipelineStepper({ stage, isRejected }: { stage: string; isRejected?: boolean }) {
  const currentIdx = PIPELINE_STAGES.findIndex(s => s.key === stage)
  const pct = isRejected ? 0 : (STAGE_PROGRESS_PCT[stage] ?? 0)

  return (
    <div className="space-y-4">
      {/* Progress bar */}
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

      {/* Stage dots */}
      <div className="flex items-center justify-between relative">
        {/* connector line */}
        <div className="absolute inset-x-0 top-3 h-0.5 bg-muted z-0" />
        {PIPELINE_STAGES.map((s, idx) => {
          const isPast    = idx < currentIdx
          const isCurrent = idx === currentIdx
          const isFuture  = idx > currentIdx
          return (
            <div key={s.key} className="flex flex-col items-center gap-1 z-10" style={{ width: `${100 / PIPELINE_STAGES.length}%` }}>
              <div className={`
                w-6 h-6 rounded-full flex items-center justify-center border-2 transition-all
                ${isCurrent  ? 'border-primary bg-primary text-primary-foreground shadow-md scale-110' : ''}
                ${isPast     ? 'border-emerald-500 bg-emerald-500 text-white' : ''}
                ${isFuture   ? 'border-muted-foreground/30 bg-background text-muted-foreground/40' : ''}
                ${isRejected && isCurrent ? 'border-red-500 bg-red-500 text-white scale-110' : ''}
              `}>
                {isPast
                  ? <CheckCircle2 className="w-3.5 h-3.5" />
                  : isCurrent && isRejected
                    ? <XCircle className="w-3.5 h-3.5" />
                    : isCurrent
                      ? <CircleDot className="w-3.5 h-3.5" />
                      : <span className="w-1.5 h-1.5 rounded-full bg-current" />
                }
              </div>
              <span className={`text-[9px] font-medium text-center leading-tight
                ${isCurrent ? 'text-primary font-semibold' : ''}
                ${isPast    ? 'text-emerald-600' : ''}
                ${isFuture  ? 'text-muted-foreground/50' : ''}
              `}>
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
            {(application as any).job_company} · {(application as any).job_location}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1">
          <div className="px-6 pb-6 space-y-6 py-4">
            {/* ── Pipeline Progress ── */}
            <div className={`rounded-xl p-4 border ${isRejected ? 'border-red-200 bg-red-50/50 dark:bg-red-950/20' : 'border-primary/20 bg-primary/5'}`}>
              {isRejected && (
                <div className="flex items-center gap-2 mb-3">
                  <XCircle className="w-4 h-4 text-red-500" />
                  <p className="text-sm font-semibold text-red-600">Application not progressing</p>
                </div>
              )}
              <PipelineStepper stage={application.stage} isRejected={isRejected} />
            </div>

            {/* ── Scores ── */}
            {(application.match_score > 0 || application.interview_score > 0 || application.final_score > 0) && (
              <div>
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />Scores
                </h4>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Match',     val: application.match_score,     color: 'text-blue-600' },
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

            {/* ── Summary Grid ── */}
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

            {/* ── Recruiter Feedback ── */}
            {application.feedback && (
              <div className="bg-amber-50 dark:bg-amber-950/30 rounded-xl p-4 border border-amber-200/60">
                <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-200 mb-1">Recruiter Feedback</h4>
                <p className="text-sm text-amber-700 dark:text-amber-300 leading-relaxed">{application.feedback}</p>
              </div>
            )}

            {/* ── Stage History ── */}
            {stageLogs.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-3">Stage History</h4>
                <div className="space-y-2">
                  {stageLogs.map((log: any) => (
                    <div key={log.id} className="flex items-center gap-3 text-xs">
                      <div className={`w-2 h-2 rounded-full shrink-0 ${STAGE_BADGE[log.to_stage] ? 'bg-primary' : 'bg-muted-foreground/40'}`}
                        style={{ backgroundColor: STAGE_COLORS_CSS[log.to_stage] }} />
                      <span className="text-muted-foreground">{new Date(log.changed_at).toLocaleDateString()}</span>
                      <span className="font-medium capitalize">→ {log.to_stage?.replace('_', ' ')}</span>
                      {log.notes && <span className="text-muted-foreground italic truncate">"{log.notes}"</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Separator />

            {/* ── Job Description ── */}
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
                  {req.map((r, i) => <li key={i} className="text-sm text-muted-foreground flex items-start gap-1.5"><span className="text-primary mt-0.5">•</span>{r}</li>)}
                </ul>
              </div>
            )}

            {/* Benefits */}
            {ben.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Benefits</h4>
                <ul className="space-y-1">
                  {ben.map((b, i) => <li key={i} className="text-sm text-muted-foreground flex items-start gap-1.5"><span className="text-emerald-500 mt-0.5">✓</span>{b}</li>)}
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
  const router = useRouter()
  const [detailApp, setDetailApp] = React.useState<Application | null>(null)

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>My Applications</CardTitle>
          <CardDescription>Track your application progress</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="flex gap-4 p-4 border rounded-xl">
              <Skeleton className="w-2 h-2 rounded-full mt-2 shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    )
  }

  if (applications.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>My Applications</CardTitle>
          <CardDescription>Track your application progress</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="py-12 flex flex-col items-center gap-3 text-center">
            <FileX className="w-12 h-12 text-muted-foreground/30" />
            <p className="font-medium text-muted-foreground">No applications yet</p>
            <p className="text-sm text-muted-foreground">Start browsing jobs to find your next opportunity.</p>
            <Button className="gradient-brand text-white mt-2" asChild>
              <a href="/candidate/jobs">Browse Jobs</a>
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>My Applications</CardTitle>
              <CardDescription>Track your application progress</CardDescription>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 h-8">
                  <Filter className="w-3.5 h-3.5" />Filter
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel className="text-xs">Filter by Status</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {['applied', 'screening', 'interview', 'offer', 'rejected'].map(s => (
                  <DropdownMenuItem key={s} onClick={() => toast.info(`Filtering by ${s}`)} className="capitalize text-sm">
                    {s.replace('_', ' ')}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[420px] pr-3">
            <div className="space-y-3">
              {applications.map((app, i) => (
                <motion.div
                  key={app.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="group relative border rounded-xl p-4 hover:border-primary/40 hover:shadow-sm transition-all"
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-2 h-2 rounded-full ${STAGE_DOT[app.stage] ?? 'bg-gray-400'} mt-2 shrink-0`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-semibold text-sm truncate">{(app as any).job_title}</h4>
                          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground">
                            <Building className="w-3 h-3" />
                            {(app as any).job_company}
                          </div>
                        </div>
                        <StageBadge stage={app.stage} />
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2.5 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{(app as any).job_location}</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />Applied {new Date((app as any).applied_date ?? app.created_at).toLocaleDateString()}</span>
                        {(app as any).job_salary && <span className="font-medium text-foreground">{(app as any).job_salary}</span>}
                      </div>
                      <div className="flex items-center gap-2 mt-3">
                        <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
                          onClick={() => setDetailApp(app)}>
                          View Details
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1"
                          onClick={() => router.push(`/candidate/messages?company=${encodeURIComponent((app as any).job_company ?? '')}`)}>
                          <MessageSquare className="w-3 h-3" />Message
                        </Button>
                        {app.stage === 'applied' && onWithdraw && (
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive hover:bg-destructive/10 ml-auto"
                            onClick={() => onWithdraw(app.id)}>
                            Withdraw
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
        <CardFooter className="pt-0">
          <Button variant="ghost" className="w-full text-muted-foreground hover:text-foreground text-sm" asChild>
            <a href="/candidate/applications">View All Applications →</a>
          </Button>
        </CardFooter>
      </Card>

      {/* Details Dialog */}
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