'use client'

import { useState, useMemo, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  ClipboardList, Search, ChevronRight, CheckCircle2,
  XCircle, Clock, Star, Eye, RefreshCw,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Tooltip, TooltipContent, TooltipTrigger,
} from '@/components/ui/tooltip'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { StageBadge, StageDot } from '@/components/shared/stage-badge'
import { PipelineChart } from '@/components/shared/pipeline-chart'
import { MatchReviewModal } from '@/components/shared/match-review-modal'
import {
  useApplications, useAdvanceApplicationStage, useRecruiterDecision,
} from '@/hooks'
import { toast } from 'sonner'
import type { Application, ApplicationStage } from '@/types/applications.types'

const STAGES: ApplicationStage[] = [
  'applied', 'screening', 'background', 'assessment',
  'video_intro', 'interview', 'offer', 'hired', 'rejected',
]

const NEXT_STAGE: Record<ApplicationStage, ApplicationStage | null> = {
  applied:     'screening',
  screening:   'background',
  background:  'assessment',
  assessment:  'video_intro',
  video_intro: 'interview',
  interview:   'offer',
  offer:       'hired',
  hired:       null,
  rejected:    null,
}

// ── Application Detail Dialog ─────────────────────────────────────────────────
function ApplicationDetailDialog({
  app,
  open,
  onClose,
}: {
  app: Application | null
  open: boolean
  onClose: () => void
}) {
  const [notes, setNotes] = useState('')
  const advanceStage = useAdvanceApplicationStage()
  const recruiterDecision = useRecruiterDecision()

  if (!app) return null

  // ── FIX: cast app.stage (ApplicationStage | string) to ApplicationStage
  // so TypeScript accepts it as a key of NEXT_STAGE.
  const nextStage = NEXT_STAGE[app.stage as ApplicationStage] ?? null
  const initials = (app.candidate_name ?? '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

  const handleAdvance = () => {
    if (!nextStage) return

    // Guard: interview stage — warn recruiter if no interview score has been
    // recorded yet. Interviewers must submit their scores before the application
    // is promoted to the offer stage.
    if (app.stage === 'interview' && !app.interview_score) {
      toast.warning(
        'No interview score recorded yet. Ensure all interviewers have submitted their evaluations before advancing.',
        { duration: 5000 },
      )
      return
    }

    advanceStage.mutate(
      { id: app.id, payload: { next_stage: nextStage, notes } },
      {
        onSuccess: () => { toast.success(`Moved to ${nextStage}`); onClose() },
        onError: () => toast.error('Failed to advance stage'),
      },
    )
  }

  const handleDecision = (decision: 'approved' | 'rejected' | 'shortlisted') => {
    recruiterDecision.mutate(
      { id: app.id, payload: { decision, notes } },
      {
        onSuccess: () => { toast.success(`Application ${decision}`); onClose() },
        onError: () => toast.error('Action failed'),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-xl w-full max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-5 pb-4 border-b">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-primary/10 text-primary font-semibold">{initials}</AvatarFallback>
            </Avatar>
            <div>
              <DialogTitle className="text-base">{app.candidate_name ?? 'Candidate'}</DialogTitle>
              <DialogDescription className="text-xs">{app.job_title ?? 'Position'}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1">
          <div className="p-6 space-y-5">
            {/* Scores */}
            <div className="grid grid-cols-3 gap-3 bg-muted/40 p-4 rounded-xl text-center">
              <div>
                <MatchReviewModal
                  jobId={app.job}
                  candidateId={app.candidate}
                  trigger={
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <p
                          className="text-2xl font-bold text-blue-600 cursor-pointer hover:underline decoration-dotted"
                          style={{ fontFamily: 'Syne, sans-serif' }}
                        >
                          {app.match_score ?? 0}
                          <span className="text-sm">%</span>
                        </p>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <p className="text-xs">Click to view AI match analysis</p>
                      </TooltipContent>
                    </Tooltip>
                  }
                />
                <p className="text-xs text-muted-foreground">Match</p>
              </div>
              {[
                { label: 'Interview', value: app.interview_score, color: 'text-violet-600' },
                { label: 'Final', value: app.final_score, color: 'text-emerald-600' },
              ].map(s => (
                <div key={s.label}>
                  <p className={`text-2xl font-bold ${s.color}`} style={{ fontFamily: 'Syne, sans-serif' }}>
                    {s.value ?? 0}
                    <span className="text-sm">%</span>
                  </p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>

            {/* Stage + flags */}
            <div className="flex flex-wrap gap-2">
              <StageBadge stage={app.stage} />
              {app.is_cleared && (
                <Badge className="bg-emerald-100 text-emerald-700 text-xs gap-1">
                  <CheckCircle2 className="w-3 h-3" />Background Cleared
                </Badge>
              )}
              {app.recruiter_approved === true && (
                <Badge className="bg-blue-100 text-blue-700 text-xs gap-1">
                  <Star className="w-3 h-3" />Recruiter Approved
                </Badge>
              )}
            </div>

            {/* Notes */}
            {app.recruiter_notes && (
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Recruiter Notes</Label>
                <p className="text-sm mt-1 text-muted-foreground bg-muted/40 rounded-lg p-3">{app.recruiter_notes}</p>
              </div>
            )}

            {/* Action notes */}
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">Add Notes</Label>
              <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Add notes about this decision..."
                className="min-h-[80px] text-sm resize-none"
              />
            </div>

            {app.cover_letter && (
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Cover Letter</Label>
                <p className="text-sm mt-1 text-muted-foreground leading-relaxed line-clamp-5">{app.cover_letter}</p>
              </div>
            )}
          </div>
        </ScrollArea>

        <DialogFooter className="px-6 py-4 border-t flex-col sm:flex-row gap-2">
          <div className="flex gap-2 flex-1">
            {/* Reject is always available for any non-terminal stage */}
            <Button
              variant="outline"
              size="sm"
              className="gap-1 text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => handleDecision('rejected')}
              disabled={recruiterDecision.isPending || app.stage === 'hired'}
            >
              <XCircle className="w-3.5 h-3.5" />Reject
            </Button>

            {/* Shortlist is meaningful during early screening stages */}
            {!['offer', 'hired', 'rejected'].includes(app.stage) && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1 text-amber-600 border-amber-200 hover:bg-amber-50"
                onClick={() => handleDecision('shortlisted')}
                disabled={recruiterDecision.isPending}
              >
                <Star className="w-3.5 h-3.5" />Shortlist
              </Button>
            )}

            {/* Approve: at offer stage this advances to hired (recruiter decision
                workflow). Hide at all earlier stages — use the advance button there. */}
            {app.stage === 'offer' && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1 text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                onClick={() => handleDecision('approved')}
                disabled={recruiterDecision.isPending}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />Approve & Hire
              </Button>
            )}
          </div>

          {/* Advance button — hidden at the offer stage because the offer→hired
              transition must go through the recruiter decision (Approve & Hire).
              This ensures onboarding is properly triggered via the /decide/ endpoint. */}
          {nextStage && app.stage !== 'offer' && (
            <Button
              className="gradient-brand text-white gap-1"
              size="sm"
              onClick={handleAdvance}
              disabled={advanceStage.isPending}
            >
              Move to {nextStage.replace('_', ' ')} <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Application Row ───────────────────────────────────────────────────────────
function ApplicationRow({ app, onClick }: { app: Application; onClick: () => void }) {
  const initials = (app.candidate_name ?? '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

  return (
    <tr
      className="border-b last:border-0 hover:bg-muted/40 transition-colors cursor-pointer"
      onClick={onClick}
    >
      <td className="py-3 px-4">
        <div className="flex items-center gap-2.5">
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{app.candidate_name ?? 'Candidate'}</p>
            <p className="text-xs text-muted-foreground truncate hidden sm:block">{app.job_title ?? '—'}</p>
          </div>
        </div>
      </td>
      <td className="py-3 px-4 hidden md:table-cell">
        <span className="text-sm text-muted-foreground">{app.job_title ?? '—'}</span>
      </td>
      <td className="py-3 px-4">
        <StageBadge stage={app.stage} size="xs" />
      </td>
      <td className="py-3 px-4 hidden sm:table-cell">
        <div className="flex items-center gap-1.5">
          <div className="w-12 h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${app.match_score ?? 0}%` }}
            />
          </div>
          <span className="text-xs font-medium">{app.match_score ?? 0}%</span>
        </div>
      </td>
      <td className="py-3 px-4 hidden lg:table-cell">
        <span className="text-xs text-muted-foreground">
          {new Date(app.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
        </span>
      </td>
      <td className="py-3 px-4">
        <Button size="icon" variant="ghost" className="h-7 w-7">
          <Eye className="w-3.5 h-3.5 text-muted-foreground" />
        </Button>
      </td>
    </tr>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function RecruiterApplicationsPage() {
  const [stageFilter, setStageFilter] = useState<string>('all')
  const [inputValue, setInputValue]   = useState('')
  const [search, setSearch]           = useState('')
  const [selectedApp, setSelectedApp] = useState<Application | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setSearch(inputValue), 350)
    return () => clearTimeout(timer)
  }, [inputValue])

  const apiFilters = useMemo(() => ({
    ...(stageFilter !== 'all' ? { stage: stageFilter as ApplicationStage } : {}),
    ...(search ? { search } : {}),
  }), [stageFilter, search])

  const { data, isLoading, isFetching } = useApplications(apiFilters)
  const apps: Application[] = data?.results ?? []

  const { data: allData } = useApplications()
  const allApps: Application[] = allData?.results ?? []
  const pipelineData = STAGES.reduce((acc, s) => ({ ...acc, [s]: allApps.filter(a => a.stage === s).length }), {} as Record<string, number>)

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Applications</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isLoading ? 'Loading...' : `${data?.count ?? 0} total applications`}
            {isFetching && !isLoading && <RefreshCw className="w-3 h-3 inline ml-1.5 animate-spin" />}
          </p>
        </div>
      </motion.div>

      {/* Pipeline summary + chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Pipeline Stages</CardTitle>
              <CardDescription>Click a stage to filter</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                <button
                  onClick={() => setStageFilter('all')}
                  className={`p-2.5 rounded-xl border text-center transition-all ${stageFilter === 'all' ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground/30'}`}
                >
                  <p className="text-xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>{allApps.length}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">All</p>
                </button>
                {STAGES.filter(s => s !== 'rejected').map(stage => (
                  <button
                    key={stage}
                    onClick={() => setStageFilter(stageFilter === stage ? 'all' : stage)}
                    className={`p-2.5 rounded-xl border text-center transition-all ${stageFilter === stage ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground/30'}`}
                  >
                    <div className="flex items-center justify-center gap-1 mb-0.5">
                      <StageDot stage={stage} />
                      <p className="text-lg font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>{pipelineData[stage] ?? 0}</p>
                    </div>
                    <p className="text-[10px] text-muted-foreground capitalize leading-tight">{stage.replace('_', ' ')}</p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <PipelineChart data={pipelineData} loading={isLoading} title="Stage Distribution" description="All applications" />
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">
                {stageFilter === 'all' ? 'All Applications' : `${stageFilter.replace('_', ' ')} Stage`}
              </CardTitle>
              <CardDescription>{data?.count ?? apps.length} record{(data?.count ?? apps.length) !== 1 ? 's' : ''}</CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search candidate or job..."
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
            </div>
          ) : apps.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              <ClipboardList className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
              No applications match your filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left text-xs font-medium text-muted-foreground py-2.5 px-4">Candidate</th>
                    <th className="text-left text-xs font-medium text-muted-foreground py-2.5 px-4 hidden md:table-cell">Position</th>
                    <th className="text-left text-xs font-medium text-muted-foreground py-2.5 px-4">Stage</th>
                    <th className="text-left text-xs font-medium text-muted-foreground py-2.5 px-4 hidden sm:table-cell">Match</th>
                    <th className="text-left text-xs font-medium text-muted-foreground py-2.5 px-4 hidden lg:table-cell">Applied</th>
                    <th className="py-2.5 px-4" />
                  </tr>
                </thead>
                <tbody>
                  {apps.map(app => (
                    <ApplicationRow key={app.id} app={app} onClick={() => setSelectedApp(app)} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ApplicationDetailDialog
        app={selectedApp}
        open={!!selectedApp}
        onClose={() => setSelectedApp(null)}
      />
    </main>
  )
}