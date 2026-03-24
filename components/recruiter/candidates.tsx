'use client'

/**
 * RecruiterCandidatesPage — Application-anchored candidate view.
 *
 * Candidates visible to recruiters are surfaced strictly through their
 * applications. There is no raw candidate pool query. Every candidate row
 * is backed by an Application entity, which is the central relational node
 * linking candidates and jobs.
 *
 * Layout:
 *   - Job selector    — focus on a specific job's pipeline (default: all jobs)
 *   - Stage filter    — filter pipeline stage chips
 *   - Search          — fulltext search across candidate name / job title
 *   - Sortable table  — candidate, applied job, stage, scores, verification
 *   - Detail dialog   — application-centric view: stage log, scores, actions
 */

import { useState, useMemo, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Search, Users, Briefcase, Eye, RefreshCw,
  CheckCircle2, XCircle, Clock, Shield,
  ChevronUp, ChevronDown, ChevronsUpDown,
  ArrowRight, Star, TrendingUp,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Progress } from '@/components/ui/progress'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TableSkeleton } from '@/components/ui/spinner'
import {
  Pagination, PaginationContent, PaginationEllipsis,
  PaginationItem, PaginationLink, PaginationNext, PaginationPrevious,
} from '@/components/ui/pagination'
import {
  useApplications, useAdvanceApplicationStage, useRecruiterDecision,
} from '@/hooks'
import { useJobs } from '@/hooks'
import { StageBadge } from '@/components/shared/stage-badge'
import { toast } from 'sonner'
import type { Application, ApplicationStage } from '@/types/applications.types'

// ── Constants ─────────────────────────────────────────────────────────────────

const PAGE_SIZE = 20

function buildPageItems(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const items: (number | 'ellipsis')[] = [1]
  if (current > 3) items.push('ellipsis')
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p++) items.push(p)
  if (current < total - 2) items.push('ellipsis')
  items.push(total)
  return items
}

const PIPELINE_STAGES: ApplicationStage[] = [
  'applied', 'screening', 'background', 'assessment',
  'video_intro', 'interview', 'offer', 'hired',
]

const VERIFY_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  verified:      { label: 'Verified',    icon: CheckCircle2, color: 'text-emerald-600' },
  pending:       { label: 'Pending',     icon: Clock,        color: 'text-amber-500'   },
  in_progress:   { label: 'In Progress', icon: Clock,        color: 'text-blue-500'    },
  failed:        { label: 'Failed',      icon: XCircle,      color: 'text-red-500'     },
  manual_review: { label: 'Review',      icon: Shield,       color: 'text-violet-500'  },
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function stageIdx(stage: string): number {
  const i = PIPELINE_STAGES.indexOf(stage as ApplicationStage)
  return i === -1 ? 0 : i
}

function stageProgress(stage: string): number {
  return Math.round(((stageIdx(stage) + 1) / PIPELINE_STAGES.length) * 100)
}

function initials(name?: string): string {
  return (name ?? '?').split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}

function scoreColor(score: number): string {
  if (score >= 80) return 'text-emerald-600'
  if (score >= 60) return 'text-blue-600'
  if (score >= 40) return 'text-amber-600'
  return 'text-red-500'
}

// ── Sortable Column Header ─────────────────────────────────────────────────────
type SortField = 'name' | 'stage' | 'match_score' | 'final_score' | 'created_at'

function SortHead({
  label, field, sortBy, setSortBy,
}: {
  label: string
  field: SortField
  sortBy: { field: SortField; dir: 'asc' | 'desc' }
  setSortBy: (s: { field: SortField; dir: 'asc' | 'desc' }) => void
}) {
  const active = sortBy.field === field
  const toggle = () => setSortBy({ field, dir: active && sortBy.dir === 'asc' ? 'desc' : 'asc' })
  return (
    <TableHead className="cursor-pointer select-none" onClick={toggle}>
      <div className="flex items-center gap-1">
        {label}
        {active
          ? sortBy.dir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
          : <ChevronsUpDown className="w-3 h-3 text-muted-foreground/50" />}
      </div>
    </TableHead>
  )
}

// ── Application Detail Dialog ─────────────────────────────────────────────────

function ApplicationDetailDialog({
  app, open, onClose,
}: {
  app: Application | null
  open: boolean
  onClose: () => void
}) {
  const [decideNote, setDecideNote] = useState('')
  const advanceStage  = useAdvanceApplicationStage()
  const decide        = useRecruiterDecision()

  if (!app) return null

  const name   = app.candidate_name ?? 'Candidate'
  const pct    = stageProgress(app.stage)
  const verify = VERIFY_CONFIG[app.verification_status ?? 'pending'] ?? VERIFY_CONFIG.pending
  const VIcon  = verify.icon

  const currentIdx  = stageIdx(app.stage)
  const nextStage   = currentIdx < PIPELINE_STAGES.length - 2 ? PIPELINE_STAGES[currentIdx + 1] : null
  const canAdvance  = !!nextStage && app.stage !== 'offer' && app.stage !== 'hired' && app.stage !== 'rejected'

  function handleAdvance() {
    if (!nextStage || !app) return
    advanceStage.mutate(
      { id: app.id, payload: { next_stage: nextStage } },
      {
        onSuccess: () => { toast.success(`Advanced to ${nextStage.replace(/_/g, ' ')}`); onClose() },
        onError: (e: any) => toast.error(e?.message ?? 'Could not advance stage'),
      },
    )
  }

  function handleDecide(decision: 'approved' | 'rejected' | 'shortlisted') {
    if (!app) return
    decide.mutate(
      { id: app.id, payload: { decision, notes: decideNote || undefined } },
      {
        onSuccess: () => { toast.success(`Application ${decision}`); onClose() },
        onError: (e: any) => toast.error(e?.message ?? 'Decision failed'),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-xl w-full max-h-[90vh] flex flex-col p-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <div className="flex items-start gap-4">
            <Avatar className="h-12 w-12 shrink-0">
              <AvatarFallback className="bg-primary/10 text-primary font-bold text-base">
                {initials(name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-base">{name}</DialogTitle>
              <p className="text-sm text-muted-foreground truncate">
                Applied for: <span className="font-medium text-foreground">{app.job_title ?? 'Unknown role'}</span>
              </p>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <StageBadge stage={app.stage} />
                <span className={`text-xs flex items-center gap-1 ${verify.color}`}>
                  <VIcon className="w-3 h-3" />{verify.label}
                </span>
              </div>
            </div>
          </div>
        </DialogHeader>

        <Tabs defaultValue="pipeline" className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="mx-6 mt-3 w-fit shrink-0">
            <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
            <TabsTrigger value="scores">Scores</TabsTrigger>
            <TabsTrigger value="actions">Actions</TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1">
            {/* Pipeline tab */}
            <TabsContent value="pipeline" className="p-6 space-y-5 mt-0">
              {/* Progress bar */}
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-muted-foreground">Pipeline progress</span>
                  <span className="font-semibold">{pct}%</span>
                </div>
                <Progress value={pct} className="h-2" />
              </div>

              {/* Stage steps */}
              <div className="space-y-1.5">
                {PIPELINE_STAGES.filter((s) => s !== 'rejected').map((s, i) => {
                  const done    = i < currentIdx
                  const current = s === app.stage
                  return (
                    <div
                      key={s}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                        current
                          ? 'bg-primary/10 text-primary font-semibold'
                          : done
                          ? 'text-emerald-600'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {done
                        ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        : current
                        ? <div className="w-3.5 h-3.5 rounded-full border-2 border-primary shrink-0" />
                        : <div className="w-3.5 h-3.5 rounded-full border border-muted-foreground/30 shrink-0" />
                      }
                      <span className="capitalize">{s.replace(/_/g, ' ')}</span>
                      {current && <Badge className="ml-auto text-[10px] bg-primary/10 text-primary border-0">Current</Badge>}
                    </div>
                  )
                })}
              </div>

              {/* Stage log */}
              {(app.stage_logs ?? []).length > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">History</p>
                    <div className="space-y-1.5">
                      {[...(app.stage_logs ?? [])].reverse().map((log) => (
                        <div key={log.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="capitalize font-medium text-foreground">{log.to_stage.replace(/_/g, ' ')}</span>
                          <ArrowRight className="w-3 h-3 shrink-0" />
                          <span>{new Date(log.changed_at).toLocaleDateString()}</span>
                          {log.notes && <span className="truncate">· {log.notes}</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </TabsContent>

            {/* Scores tab */}
            <TabsContent value="scores" className="p-6 space-y-4 mt-0">
              {[
                { label: 'Match Score',     value: app.match_score,     desc: 'AI relevance to job requirements' },
                { label: 'Interview Score', value: app.interview_score, desc: 'Panel interview rating' },
                { label: 'Final Score',     value: app.final_score,     desc: 'Composite evaluation score' },
              ].map(({ label, value, desc }) => (
                <div key={label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div>
                      <span className="font-medium">{label}</span>
                      <p className="text-xs text-muted-foreground">{desc}</p>
                    </div>
                    <span className={`text-lg font-bold ${scoreColor(value)}`}>
                      {value > 0 ? `${value.toFixed(0)}` : '—'}
                    </span>
                  </div>
                  {value > 0 && <Progress value={value} className="h-2" />}
                </div>
              ))}
            </TabsContent>

            {/* Actions tab */}
            <TabsContent value="actions" className="p-6 space-y-4 mt-0">
              {/* Advance stage */}
              {canAdvance && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Advance Stage</p>
                  <p className="text-xs text-muted-foreground">
                    Move candidate to{' '}
                    <span className="font-semibold capitalize">{nextStage?.replace(/_/g, ' ')}</span>
                  </p>
                  <Button
                    className="w-full gap-2"
                    onClick={handleAdvance}
                    disabled={advanceStage.isPending}
                  >
                    {advanceStage.isPending
                      ? <RefreshCw className="w-4 h-4 animate-spin" />
                      : <ArrowRight className="w-4 h-4" />
                    }
                    Advance to {nextStage?.replace(/_/g, ' ')}
                  </Button>
                </div>
              )}

              {/* Recruiter decision */}
              {app.stage !== 'hired' && app.stage !== 'rejected' && (
                <>
                  {canAdvance && <Separator />}
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Recruiter Decision</p>
                    <textarea
                      className="w-full text-sm px-3 py-2 rounded-lg border bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
                      placeholder="Optional notes…"
                      rows={2}
                      value={decideNote}
                      onChange={(e) => setDecideNote(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                        onClick={() => handleDecide('shortlisted')}
                        disabled={decide.isPending}
                      >
                        <Star className="w-3.5 h-3.5 mr-1.5" />Shortlist
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 text-destructive border-destructive/30 hover:bg-destructive/10"
                        onClick={() => handleDecide('rejected')}
                        disabled={decide.isPending}
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1.5" />Reject
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function RecruiterCandidatesPage() {
  const [search, setSearch]           = useState('')
  const [debouncedSearch, setDebounced] = useState('')
  const [jobFilter, setJobFilter]     = useState('all')
  const [stageFilter, setStageFilter] = useState('all')
  const [page, setPage]               = useState(1)
  const [selected, setSelected]       = useState<Application | null>(null)
  const [sortBy, setSortBy]           = useState<{ field: SortField; dir: 'asc' | 'desc' }>({
    field: 'match_score', dir: 'desc',
  })

  // Debounce search input; reset page when any filter changes
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])
  useEffect(() => { setPage(1) }, [jobFilter, stageFilter])

  // Fetch recruiter's own jobs for the job selector
  const { data: jobsData } = useJobs({ ordering: '-created_at', page_size: 100 } as any)
  const jobs = (jobsData as any)?.results ?? []

  // Application-anchored: only candidates who applied
  const { data, isLoading, isFetching } = useApplications({
    ...(jobFilter !== 'all'    && { job_id: jobFilter }),
    ...(stageFilter !== 'all'  && { stage: stageFilter as ApplicationStage }),
    ...(debouncedSearch        && { search: debouncedSearch }),
    ordering:  '-created_at',
    page,
    page_size: PAGE_SIZE,
  } as any)

  const applications: Application[] = (data as any)?.results ?? []
  const total      = (data as any)?.count ?? applications.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const sorted = useMemo(() => {
    const arr = [...applications]
    arr.sort((a, b) => {
      let cmp = 0
      if (sortBy.field === 'name')        cmp = (a.candidate_name ?? '').localeCompare(b.candidate_name ?? '')
      if (sortBy.field === 'stage')       cmp = stageIdx(a.stage) - stageIdx(b.stage)
      if (sortBy.field === 'match_score') cmp = (a.match_score ?? 0) - (b.match_score ?? 0)
      if (sortBy.field === 'final_score') cmp = (a.final_score ?? 0) - (b.final_score ?? 0)
      if (sortBy.field === 'created_at')  cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      return sortBy.dir === 'asc' ? cmp : -cmp
    })
    return arr
  }, [applications, sortBy])

  // Quick stats from current page results
  const avgMatch    = applications.length ? Math.round(applications.reduce((s, a) => s + (a.match_score ?? 0), 0) / applications.length) : 0
  const hiredCount  = applications.filter((a) => a.stage === 'hired').length
  const shortlisted = applications.filter((a) => a.recruiter_approved).length

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Candidates</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isLoading ? 'Loading…' : `${total} applicant${total !== 1 ? 's' : ''}`}
            {isFetching && !isLoading && <RefreshCw className="w-3 h-3 inline ml-1.5 animate-spin" />}
          </p>
        </div>
      </motion.div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Applicants',   value: String(total),      icon: Users,        color: 'text-blue-600',    bg: 'bg-blue-50 dark:bg-blue-950'       },
          { label: 'Avg. Match',   value: `${avgMatch}%`,     icon: TrendingUp,   color: 'text-violet-600',  bg: 'bg-violet-50 dark:bg-violet-950'   },
          { label: 'Shortlisted',  value: String(shortlisted), icon: Star,        color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-950'     },
          { label: 'Hired',        value: String(hiredCount), icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950' },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-3 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${s.bg} shrink-0`}>
                <s.icon className={`w-4 h-4 ${s.color}`} />
              </div>
              <div>
                <p className="text-xl font-bold leading-tight" style={{ fontFamily: 'Syne, sans-serif' }}>{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search candidate or job title…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 pr-8"
          />
          {isFetching && !isLoading && (
            <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 animate-spin text-muted-foreground" />
          )}
        </div>
        <Select value={jobFilter} onValueChange={setJobFilter}>
          <SelectTrigger className="w-full sm:w-52 h-9">
            <Briefcase className="w-3.5 h-3.5 mr-2 text-muted-foreground shrink-0" />
            <SelectValue placeholder="All jobs" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All jobs</SelectItem>
            {jobs.map((j: any) => (
              <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-full sm:w-44 h-9">
            <SelectValue placeholder="All stages" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All stages</SelectItem>
            {PIPELINE_STAGES.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">{s.replace(/_/g, ' ')}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <SortHead label="Candidate" field="name"        sortBy={sortBy} setSortBy={setSortBy} />
                <TableHead className="hidden md:table-cell">Applied For</TableHead>
                <SortHead label="Stage"     field="stage"       sortBy={sortBy} setSortBy={setSortBy} />
                <SortHead label="Match"     field="match_score" sortBy={sortBy} setSortBy={setSortBy} />
                <SortHead label="Final"     field="final_score" sortBy={sortBy} setSortBy={setSortBy} />
                <TableHead className="hidden sm:table-cell">Verification</TableHead>
                <TableHead className="w-20">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableSkeleton rows={6} widths={['w-36', 'w-32', 'w-24', 'w-16', 'w-16', 'w-20', 'w-16']} />
              ) : sorted.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-14 text-center">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <Users className="w-10 h-10 opacity-20" />
                      <p className="font-medium">No candidates found</p>
                      <p className="text-sm">Try adjusting the job, stage, or search filters.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                sorted.map((app, i) => {
                  const name   = app.candidate_name ?? 'Candidate'
                  const ini    = initials(name)
                  const verify = VERIFY_CONFIG[app.verification_status ?? 'pending'] ?? VERIFY_CONFIG.pending
                  const VIcon  = verify.icon

                  return (
                    <motion.tr
                      key={app.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i * 0.025, 0.25) }}
                      className="hover:bg-muted/30 transition-colors cursor-pointer border-b"
                      onClick={() => setSelected(app)}
                    >
                      {/* Candidate */}
                      <TableCell>
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="h-8 w-8 shrink-0">
                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                              {ini}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{name}</p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(app.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      {/* Job */}
                      <TableCell className="hidden md:table-cell">
                        <span className="text-sm text-muted-foreground truncate max-w-[180px] block">
                          {app.job_title ?? '—'}
                        </span>
                      </TableCell>

                      {/* Stage */}
                      <TableCell>
                        <StageBadge stage={app.stage} />
                      </TableCell>

                      {/* Match */}
                      <TableCell>
                        <span className={`text-sm font-semibold ${scoreColor(app.match_score ?? 0)}`}>
                          {app.match_score > 0 ? `${Math.round(app.match_score)}%` : '—'}
                        </span>
                      </TableCell>

                      {/* Final */}
                      <TableCell>
                        <span className={`text-sm font-semibold ${scoreColor(app.final_score ?? 0)}`}>
                          {app.final_score > 0 ? `${Math.round(app.final_score)}%` : '—'}
                        </span>
                      </TableCell>

                      {/* Verification */}
                      <TableCell className="hidden sm:table-cell">
                        <span className={`text-xs flex items-center gap-1 font-medium whitespace-nowrap ${verify.color}`}>
                          <VIcon className="w-3 h-3 shrink-0" />
                          <span className="hidden lg:inline">{verify.label}</span>
                        </span>
                      </TableCell>

                      {/* Actions */}
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm" variant="outline"
                          className="h-7 text-xs gap-1 px-2"
                          onClick={() => setSelected(app)}
                        >
                          <Eye className="w-3 h-3" />
                          <span className="hidden sm:inline">View</span>
                        </Button>
                      </TableCell>
                    </motion.tr>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className={`flex items-center justify-between gap-4 ${isFetching ? 'opacity-60' : ''} transition-opacity`}>
          <p className="text-xs text-muted-foreground">
            Page {page} of {totalPages} · {total} total
          </p>
          <Pagination className="w-auto mx-0">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  aria-disabled={page === 1}
                  className={page === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                />
              </PaginationItem>
              {buildPageItems(page, totalPages).map((item, i) =>
                item === 'ellipsis' ? (
                  <PaginationItem key={`e${i}`}><PaginationEllipsis /></PaginationItem>
                ) : (
                  <PaginationItem key={item}>
                    <PaginationLink isActive={item === page} onClick={() => setPage(item)} className="cursor-pointer">
                      {item}
                    </PaginationLink>
                  </PaginationItem>
                ),
              )}
              <PaginationItem>
                <PaginationNext
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  aria-disabled={page === totalPages}
                  className={page === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}

      {/* Application Detail Dialog */}
      <ApplicationDetailDialog
        app={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
      />
    </main>
  )
}
