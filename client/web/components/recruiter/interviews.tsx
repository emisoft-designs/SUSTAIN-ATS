'use client'

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Calendar, Clock, Video, Search, RefreshCw, ChevronRight,
  User, Briefcase, CheckCircle2, XCircle, AlertCircle, PlayCircle,
  CalendarClock, MessageSquare, Check, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { StatCard } from '@/components/shared/stat-card'
import {
  useInterviewProcesses, useLiveInterviews,
  useRescheduleRequests, useApproveRescheduleRequest, useRejectRescheduleRequest,
} from '@/hooks'
import type { InterviewProcess, InterviewStatus } from '@/types/interview.types'

// ── Status helpers ─────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<InterviewStatus, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  scheduled:   { label: 'Scheduled',   icon: Calendar,     color: 'text-blue-600',   bg: 'bg-blue-50 dark:bg-blue-950 border-blue-200' },
  in_progress: { label: 'In Progress', icon: PlayCircle,   color: 'text-amber-600',  bg: 'bg-amber-50 dark:bg-amber-950 border-amber-200' },
  completed:   { label: 'Completed',   icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950 border-emerald-200' },
  cancelled:   { label: 'Cancelled',   icon: XCircle,      color: 'text-red-500',    bg: 'bg-red-50 dark:bg-red-950 border-red-200' },
  rescheduled: { label: 'Rescheduled', icon: AlertCircle,  color: 'text-violet-600', bg: 'bg-violet-50 dark:bg-violet-950 border-violet-200' },
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as InterviewStatus] ?? STATUS_CONFIG.scheduled
  const Icon = cfg.icon
  return (
    <Badge variant="outline" className={`text-xs border gap-1 ${cfg.bg} ${cfg.color}`}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </Badge>
  )
}

// ── Reschedule Requests Panel ──────────────────────────────────────────────────
function RescheduleRequestsPanel({ interviewId }: { interviewId: string }) {
  const { data: requests = [], isLoading } = useRescheduleRequests(interviewId)
  const approveMutation = useApproveRescheduleRequest()
  const rejectMutation  = useRejectRescheduleRequest()

  const pending = (requests as any[]).filter(r => r.status === 'pending')

  function handleApprove(requestId: string) {
    approveMutation.mutate(
      { interviewId, requestId },
      {
        onSuccess: () => toast.success('Reschedule request approved'),
        onError:   () => toast.error('Failed to approve request'),
      }
    )
  }

  function handleReject(requestId: string) {
    rejectMutation.mutate(
      { interviewId, requestId },
      {
        onSuccess: () => toast.success('Reschedule request rejected'),
        onError:   () => toast.error('Failed to reject request'),
      }
    )
  }

  if (isLoading) return (
    <div className="space-y-2">
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-16 w-full rounded-lg" />
    </div>
  )

  if (!(requests as any[]).length) return (
    <p className="text-sm text-muted-foreground italic">No reschedule requests.</p>
  )

  return (
    <div className="space-y-3">
      {pending.length > 0 && (
        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-xs gap-1">
          <AlertCircle className="w-3 h-3" />
          {pending.length} pending action{pending.length > 1 ? 's' : ''}
        </Badge>
      )}
      {(requests as any[]).map((req: any) => (
        <div key={req.id} className="rounded-lg border bg-muted/30 p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 flex-1 min-w-0">
              <MessageSquare className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
              <p className="text-sm">{req.reason || 'No reason provided'}</p>
            </div>
            <Badge
              variant="outline"
              className={`text-[10px] shrink-0 ${
                req.status === 'approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                req.status === 'rejected' ? 'bg-red-50 text-red-600 border-red-200' :
                'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {req.status}
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
            <CalendarClock className="w-3 h-3" />
            Requested {new Date(req.created_at).toLocaleDateString('en-US', {
              month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
            })}
            {req.proposed_slots?.length > 0 && (
              <span>· {req.proposed_slots.length} proposed slot{req.proposed_slots.length > 1 ? 's' : ''}</span>
            )}
          </div>
          {req.status === 'pending' && (
            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                onClick={() => handleApprove(req.id)}
                disabled={approveMutation.isPending}
              >
                <Check className="w-3 h-3" />Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-red-200 text-red-600 hover:bg-red-50 gap-1"
                onClick={() => handleReject(req.id)}
                disabled={rejectMutation.isPending}
              >
                <X className="w-3 h-3" />Reject
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ── Interview Process Detail Dialog ───────────────────────────────────────────
function InterviewDetailDialog({
  process,
  open,
  onClose,
}: {
  process: InterviewProcess | null
  open: boolean
  onClose: () => void
}) {
  if (!process) return null

  const live = process.live_interview
  const initials = (process.candidate_name ?? '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl w-full max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <div className="flex items-center gap-4">
            <Avatar className="h-12 w-12">
              <AvatarImage src={process.candidate_avatar} />
              <AvatarFallback className="bg-primary/10 text-primary font-semibold">{initials}</AvatarFallback>
            </Avatar>
            <div>
              <DialogTitle>{process.candidate_name}</DialogTitle>
              <DialogDescription className="flex items-center gap-2 mt-0.5">
                <Briefcase className="w-3 h-3" />
                {process.job_title} · {process.company_name}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1">
          <div className="p-6 space-y-5">
            {/* Status row */}
            <div className="flex flex-wrap gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Stage</span>
                <Badge variant="outline" className="capitalize text-xs">{process.stage.replace('_', ' ')}</Badge>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Status</span>
                <StatusBadge status={process.status} />
              </div>
              {live?.final_score != null && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">Final Score</span>
                  <span className="text-sm font-semibold text-emerald-600">{live.final_score}/10</span>
                </div>
              )}
            </div>

            {/* Live Interview Details */}
            {live && (
              <>
                <Separator />
                <div>
                  <h4 className="text-sm font-semibold mb-3">Live Interview</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {live.selected_slot && (
                      <div className="p-3 rounded-lg border bg-muted/30">
                        <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />Scheduled Time
                        </p>
                        <p className="text-sm font-medium">
                          {new Date(live.selected_slot.start_time).toLocaleDateString('en-US', {
                            weekday: 'short', month: 'short', day: 'numeric',
                          })}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(live.selected_slot.start_time).toLocaleTimeString('en-US', {
                            hour: '2-digit', minute: '2-digit',
                          })} – {new Date(live.selected_slot.end_time).toLocaleTimeString('en-US', {
                            hour: '2-digit', minute: '2-digit',
                          })}
                        </p>
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'AI Score', value: live.ai_score != null ? `${live.ai_score}/10` : '—', color: 'text-blue-600' },
                        { label: 'Human', value: live.human_score != null ? `${live.human_score}/10` : '—', color: 'text-violet-600' },
                        { label: 'Final', value: live.final_score != null ? `${live.final_score}/10` : '—', color: 'text-emerald-600' },
                      ].map(s => (
                        <div key={s.label} className="p-2.5 rounded-lg border bg-muted/30 text-center">
                          <p className={`text-base font-bold ${s.color}`}>{s.value}</p>
                          <p className="text-[10px] text-muted-foreground">{s.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {live.meeting_link && (
                    <Button asChild className="mt-3 gradient-brand text-white gap-2" size="sm">
                      <a href={live.meeting_link} target="_blank" rel="noopener noreferrer">
                        <Video className="w-4 h-4" />Join Meeting
                      </a>
                    </Button>
                  )}
                </div>

                {/* Panelists */}
                {live.panelists.length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="text-sm font-semibold mb-3">Panel</h4>
                      <div className="space-y-2">
                        {live.panelists.map(p => (
                          <div key={p.id} className="flex items-center gap-3">
                            <Avatar className="h-7 w-7">
                              <AvatarImage src={p.interviewer_avatar} />
                              <AvatarFallback className="text-xs bg-muted">{p.interviewer_name[0]}</AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-sm font-medium">{p.interviewer_name}</p>
                              <p className="text-xs text-muted-foreground capitalize">{p.role}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}

            {/* Reschedule Requests */}
            {live && (
              <>
                <Separator />
                <div>
                  <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-muted-foreground" />
                    Reschedule Requests
                  </h4>
                  <RescheduleRequestsPanel interviewId={live.id} />
                </div>
              </>
            )}

            {/* Questions */}
            {process.questions.length > 0 && (
              <>
                <Separator />
                <div>
                  <h4 className="text-sm font-semibold mb-3">Interview Questions ({process.questions.length})</h4>
                  <div className="space-y-2">
                    {process.questions.slice(0, 5).map((q, i) => (
                      <div key={q.id} className="flex gap-3 p-2.5 rounded-lg bg-muted/30">
                        <span className="text-xs font-medium text-muted-foreground shrink-0 pt-0.5">Q{i + 1}</span>
                        <div className="flex-1">
                          <p className="text-sm">{q.text}</p>
                          <div className="flex gap-2 mt-1">
                            <Badge variant="outline" className="text-[10px] capitalize">{q.category}</Badge>
                            <Badge variant="outline" className={`text-[10px] ${q.difficulty === 'hard' ? 'text-red-600' : q.difficulty === 'medium' ? 'text-amber-600' : 'text-emerald-600'}`}>
                              {q.difficulty}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    ))}
                    {process.questions.length > 5 && (
                      <p className="text-xs text-muted-foreground pl-1">+{process.questions.length - 5} more questions</p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </ScrollArea>

        <DialogFooter className="px-6 py-4 border-t shrink-0">
          {live?.meeting_link ? (
            <div className="flex gap-2 w-full">
              <DialogClose asChild>
                <Button variant="outline" className="flex-1">Close</Button>
              </DialogClose>
              <Button className="flex-1 gradient-brand text-white gap-2" asChild>
                <a href={live.meeting_link} target="_blank" rel="noopener noreferrer">
                  <Video className="w-4 h-4" />Join Meeting
                </a>
              </Button>
            </div>
          ) : (
            <DialogClose asChild>
              <Button variant="outline" className="w-full">Close</Button>
            </DialogClose>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Interview Row ──────────────────────────────────────────────────────────────
function InterviewRow({ process, onView }: { process: InterviewProcess; onView: () => void }) {
  const initials = (process.candidate_name ?? '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const live = process.live_interview

  return (
    <tr className="border-b hover:bg-muted/30 transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarImage src={process.candidate_avatar} />
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{process.candidate_name}</p>
            <p className="text-xs text-muted-foreground truncate">{process.candidate_email}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3 hidden sm:table-cell">
        <p className="text-sm truncate">{process.job_title}</p>
      </td>
      <td className="px-4 py-3 hidden md:table-cell">
        <Badge variant="outline" className="text-xs capitalize">{process.stage.replace('_', ' ')}</Badge>
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={process.status} />
      </td>
      <td className="px-4 py-3 hidden lg:table-cell text-xs text-muted-foreground">
        {live?.selected_slot
          ? new Date(live.selected_slot.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
          : '—'
        }
      </td>
      <td className="px-4 py-3 hidden lg:table-cell text-sm font-medium">
        {live?.final_score != null ? (
          <span className={live.final_score >= 7 ? 'text-emerald-600' : live.final_score >= 5 ? 'text-amber-600' : 'text-red-500'}>
            {live.final_score}/10
          </span>
        ) : '—'}
      </td>
      <td className="px-4 py-3 text-right">
        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={onView}>
          <ChevronRight className="w-4 h-4" />
        </Button>
      </td>
    </tr>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function RecruiterInterviewsPage() {
  const [search, setSearch]               = useState('')
  const [statusFilter, setStatusFilter]   = useState('all')
  const [selected, setSelected]           = useState<InterviewProcess | null>(null)

  const { data, isLoading, isFetching } = useInterviewProcesses({
    ...(search && { search }),
    ...(statusFilter !== 'all' && { status: statusFilter as any }),
  })

  const { data: liveData } = useLiveInterviews()

  const processes: InterviewProcess[] = (data as any)?.results ?? data ?? []
  const liveInterviews = (liveData as any)?.results ?? liveData ?? []

  // Stats
  const scheduled   = processes.filter(p => p.status === 'scheduled').length
  const inProgress  = processes.filter(p => p.status === 'in_progress').length
  const completed   = processes.filter(p => p.status === 'completed').length
  const avgScore    = useMemo(() => {
    const withScore = processes.filter(p => p.live_interview?.final_score != null)
    if (!withScore.length) return 0
    return Math.round(withScore.reduce((s, p) => s + (p.live_interview!.final_score ?? 0), 0) / withScore.length * 10)
  }, [processes])

  const stats = [
    { label: 'Scheduled',   value: String(scheduled),  change: 'Upcoming sessions',   trend: 'neutral' as const, icon: Calendar,     colorClass: 'text-blue-600',   bgClass: 'bg-blue-50 dark:bg-blue-950' },
    { label: 'In Progress', value: String(inProgress), change: 'Active right now',    trend: 'up' as const,      icon: PlayCircle,   colorClass: 'text-amber-600',  bgClass: 'bg-amber-50 dark:bg-amber-950' },
    { label: 'Completed',   value: String(completed),  change: 'Total completed',     trend: 'up' as const,      icon: CheckCircle2, colorClass: 'text-emerald-600', bgClass: 'bg-emerald-50 dark:bg-emerald-950' },
    { label: 'Avg Score',   value: String(avgScore / 10), suffix: '/10', change: 'Average interview score', trend: 'up' as const, icon: User, colorClass: 'text-violet-600', bgClass: 'bg-violet-50 dark:bg-violet-950' },
  ]

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Interviews</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isLoading ? 'Loading...' : `${(data as any)?.count ?? processes.length} interview sessions`}
            {isFetching && !isLoading && <RefreshCw className="w-3 h-3 inline ml-1.5 animate-spin" />}
          </p>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
            <StatCard {...s} loading={isLoading} />
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by candidate or job..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40 h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="scheduled">Scheduled</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
            <SelectItem value="rescheduled">Rescheduled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
        </div>
      ) : processes.length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center gap-3 text-center">
            <Calendar className="w-12 h-12 text-muted-foreground/30" />
            <p className="font-medium text-muted-foreground">No interviews found</p>
            <p className="text-sm text-muted-foreground">Try adjusting your filters.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Candidate</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground hidden sm:table-cell">Position</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground hidden md:table-cell">Stage</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground hidden lg:table-cell">Scheduled</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground hidden lg:table-cell">Score</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {processes.map(p => (
                  <InterviewRow key={p.id} process={p} onView={() => setSelected(p)} />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <InterviewDetailDialog
        process={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
      />
    </main>
  )
}
