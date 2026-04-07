'use client'

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Clock,
  Play,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Plus,
  ExternalLink,
  Star,
  MoreHorizontal,
  Eye,
  Search,
  Trash2,
  Loader2,
  Video,
  Calendar,
  Info,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Slider } from '@/components/ui/slider'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from '@/components/ui/sheet'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useInterviewProcesses } from '@/hooks'
import { useLiveInterviews } from '@/hooks'
import { useScheduleLiveInterview } from '@/hooks'
import { useSubmitHumanScore } from '@/hooks'
import type { InterviewProcess, LiveInterview, InterviewStatus } from '@/types/interview.types'
import type { ScheduleLivePayload } from '@/services/interviewer.service'

// ---------------------------------------------------------------------------
// STATUS CONFIG
// ---------------------------------------------------------------------------
const STATUS_CONFIG: Record<InterviewStatus, { label: string; color: string; bg: string; icon: any }> = {
  scheduled:   { label: 'Scheduled',   color: 'text-blue-600',    bg: 'bg-blue-50 dark:bg-blue-950',     icon: Clock },
  in_progress: { label: 'In Progress', color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-950',   icon: Play },
  completed:   { label: 'Completed',   color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950', icon: CheckCircle2 },
  cancelled:   { label: 'Cancelled',   color: 'text-red-600',     bg: 'bg-red-50 dark:bg-red-950',       icon: XCircle },
  rescheduled: { label: 'Rescheduled', color: 'text-violet-600',  bg: 'bg-violet-50 dark:bg-violet-950', icon: RefreshCw },
}

const DURATION_OPTIONS = [
  { label: '30 min', value: '30' },
  { label: '45 min', value: '45' },
  { label: '60 min', value: '60' },
  { label: '90 min', value: '90' },
  { label: '120 min', value: '120' },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function formatScore(score: number | null | undefined): string {
  if (score === null || score === undefined) return '—'
  return score.toFixed(1)
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function getDuration(li: LiveInterview): string {
  if (!li.started_at || !li.completed_at) return '—'
  const diffMin = Math.round(
    (new Date(li.completed_at).getTime() - new Date(li.started_at).getTime()) / 60000
  )
  return `${diffMin} min`
}

// ---------------------------------------------------------------------------
// StatusBadge
// ---------------------------------------------------------------------------
function StatusBadge({ status }: { status: InterviewStatus }) {
  const cfg = STATUS_CONFIG[status]
  if (!cfg) return <span className="text-xs text-muted-foreground">{status}</span>
  const Icon = cfg.icon
  return (
    <Badge
      className={`inline-flex items-center gap-1 ${cfg.bg} ${cfg.color} border-0 text-xs font-medium`}
    >
      <Icon className="h-3 w-3" />
      {cfg.label}
    </Badge>
  )
}

// ---------------------------------------------------------------------------
// AvailabilitySlot row
// ---------------------------------------------------------------------------
interface SlotRow {
  id: string
  start_time: string
  end_time: string
}

// ---------------------------------------------------------------------------
// Score Dialog
// ---------------------------------------------------------------------------
interface ScoreDialogProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  liveInterview: LiveInterview | null
  process: InterviewProcess | null
}

function ScoreDialog({ open, onOpenChange, liveInterview, process }: ScoreDialogProps) {
  const [humanScore, setHumanScore] = useState<number>(
    liveInterview?.human_score ?? 5
  )
  const [notes, setNotes] = useState<string>(liveInterview?.notes ?? '')
  const { mutate: submitScore, isPending } = useSubmitHumanScore()

  // Sync state when dialog opens with a new interview
  useMemo(() => {
    if (liveInterview) {
      setHumanScore(liveInterview.human_score ?? 5)
      setNotes(liveInterview.notes ?? '')
    }
  }, [liveInterview?.id])

  const candidateName = process?.candidate_name ?? 'Unknown Candidate'
  const jobTitle = process?.job_title ?? '—'
  const aiScore = liveInterview?.ai_score
  const existingHuman = liveInterview?.human_score

  function handleSubmit() {
    if (!liveInterview) return
    submitScore(
      {
        interviewId: liveInterview.id,
        payload: { score: humanScore, notes: notes || undefined },
      },
      {
        onSuccess: () => onOpenChange(false),
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'Syne, sans-serif' }}>
            Score Interview
          </DialogTitle>
          <DialogDescription>
            {candidateName} — {jobTitle}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* AI Score */}
          <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Star className="h-4 w-4 text-amber-500" />
              AI Score
            </div>
            {aiScore !== null && aiScore !== undefined ? (
              <Badge className="bg-amber-50 dark:bg-amber-950 text-amber-600 border-0 font-semibold">
                {aiScore.toFixed(1)} / 10
              </Badge>
            ) : (
              <span className="text-sm text-muted-foreground">Not available</span>
            )}
          </div>

          {existingHuman !== null && existingHuman !== undefined && (
            <div className="flex items-center justify-between rounded-lg border bg-emerald-50 dark:bg-emerald-950 px-4 py-3">
              <span className="text-sm text-emerald-700 dark:text-emerald-300">
                Previously scored
              </span>
              <Badge className="bg-emerald-100 dark:bg-emerald-900 text-emerald-700 border-0 font-semibold">
                {existingHuman.toFixed(1)} / 10
              </Badge>
            </div>
          )}

          {/* Human Score Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="human-score-slider" className="text-sm font-medium">
                Human Score
              </Label>
              <span className="text-lg font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                {humanScore} / 10
              </span>
            </div>
            <Slider
              id="human-score-slider"
              min={0}
              max={10}
              step={0.5}
              value={[humanScore]}
              onValueChange={([v]) => setHumanScore(v)}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>0 — Poor</span>
              <span>5 — Average</span>
              <span>10 — Excellent</span>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="score-notes" className="text-sm font-medium">
              Notes (optional)
            </Label>
            <Textarea
              id="score-notes"
              rows={3}
              placeholder="Add interviewer notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button
            className="gradient-brand text-white"
            onClick={handleSubmit}
            disabled={isPending}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Submit Score
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Schedule Interview Sheet
// ---------------------------------------------------------------------------
interface ScheduleSheetProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  processes: InterviewProcess[]
}

function ScheduleSheet({ open, onOpenChange, processes }: ScheduleSheetProps) {
  const { mutate: scheduleLive, isPending } = useScheduleLiveInterview()

  const [processId, setProcessId] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [duration, setDuration] = useState('60')
  const [meetLink, setMeetLink] = useState('')
  const [showMeetInput, setShowMeetInput] = useState(false)
  const [calendarConnected, setCalendarConnected] = useState(false)
  const [slots, setSlots] = useState<SlotRow[]>([])
  const [scheduleNotes, setScheduleNotes] = useState('')

  const openProcesses = processes.filter(
    (p) => p.status !== 'completed' && p.status !== 'cancelled'
  )

  function addSlot() {
    setSlots((prev) => [
      ...prev,
      { id: crypto.randomUUID(), start_time: '', end_time: '' },
    ])
  }

  function removeSlot(id: string) {
    setSlots((prev) => prev.filter((s) => s.id !== id))
  }

  function updateSlot(id: string, field: 'start_time' | 'end_time', value: string) {
    setSlots((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    )
  }

  function handleGenerateMeet() {
    window.open('https://meet.google.com/new', '_blank')
    setShowMeetInput(true)
  }

  function handleConnectCalendar() {
    // Placeholder for OAuth flow
    setCalendarConnected(true)
  }

  function handleSubmit() {
    if (!processId || !scheduledAt) return

    const payload: ScheduleLivePayload = {
      scheduled_at: scheduledAt,
      duration_min: parseInt(duration, 10),
      ...(meetLink ? { meeting_link: meetLink } : {}),
      slots: slots
        .filter((s) => s.start_time && s.end_time)
        .map(({ start_time, end_time }) => ({ start_time, end_time })),
    }

    scheduleLive(
      { processId, payload },
      {
        onSuccess: () => {
          onOpenChange(false)
          setProcessId('')
          setScheduledAt('')
          setDuration('60')
          setMeetLink('')
          setShowMeetInput(false)
          setSlots([])
          setScheduleNotes('')
        },
      }
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-6">
          <SheetTitle style={{ fontFamily: 'Syne, sans-serif' }}>
            Schedule Interview
          </SheetTitle>
          <SheetDescription>
            Set up a new live interview session for a candidate.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6">
          {/* 1. Process Selector */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Interview Process</Label>
            <Select value={processId} onValueChange={setProcessId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a candidate process..." />
              </SelectTrigger>
              <SelectContent>
                {openProcesses.length === 0 ? (
                  <SelectItem value="_none" disabled>
                    No open processes
                  </SelectItem>
                ) : (
                  openProcesses.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.candidate_name} — {p.job_title}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {/* 2. Scheduled Date/Time */}
          <div className="space-y-1.5">
            <Label htmlFor="scheduled-at" className="text-sm font-medium">
              Scheduled Date & Time
            </Label>
            <Input
              id="scheduled-at"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
          </div>

          {/* 3. Duration */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Duration</Label>
            <Select value={duration} onValueChange={setDuration}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DURATION_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 4. Google Meet Section */}
          <div className="space-y-3 rounded-lg border p-4">
            <div className="flex items-center gap-2">
              <Video className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-semibold">Google Meet</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleGenerateMeet}
              className="w-full"
            >
              <ExternalLink className="mr-2 h-3.5 w-3.5" />
              Generate Google Meet Link
            </Button>
            {showMeetInput && (
              <div className="space-y-1.5">
                <Label htmlFor="meet-link" className="text-xs text-muted-foreground">
                  Paste generated Meet URL below
                </Label>
                <Input
                  id="meet-link"
                  type="url"
                  placeholder="https://meet.google.com/xxx-xxxx-xxx"
                  value={meetLink}
                  onChange={(e) => setMeetLink(e.target.value)}
                />
              </div>
            )}
          </div>

          {/* 5. Google Calendar Section */}
          <div className="space-y-3 rounded-lg border p-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-emerald-500" />
              <span className="text-sm font-semibold">Google Calendar</span>
            </div>
            <div className="flex items-start gap-2 rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <p>
                Schedule saved to system. To sync with Google Calendar, connect your account.
              </p>
            </div>

            {!calendarConnected ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                onClick={handleConnectCalendar}
              >
                {/* Google G icon */}
                <svg
                  className="mr-2 h-4 w-4"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
                Connect Google Calendar
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Calendar className="mr-2 h-3.5 w-3.5" />
                Add to Google Calendar
              </Button>
            )}
          </div>

          {/* 6. Availability Slots */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Availability Slots</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={addSlot}
                className="h-7 text-xs"
              >
                <Plus className="mr-1 h-3 w-3" />
                Add Slot
              </Button>
            </div>

            {slots.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No slots added. Add time slots for the candidate to confirm.
              </p>
            )}

            {slots.map((slot) => (
              <div key={slot.id} className="flex items-end gap-2 rounded-lg border p-3">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs text-muted-foreground">Start</Label>
                  <Input
                    type="datetime-local"
                    value={slot.start_time}
                    onChange={(e) => updateSlot(slot.id, 'start_time', e.target.value)}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="flex-1 space-y-1">
                  <Label className="text-xs text-muted-foreground">End</Label>
                  <Input
                    type="datetime-local"
                    value={slot.end_time}
                    onChange={(e) => updateSlot(slot.id, 'end_time', e.target.value)}
                    className="h-8 text-sm"
                  />
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 shrink-0 text-red-500 hover:text-red-600"
                  onClick={() => removeSlot(slot.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>

          {/* 7. Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="schedule-notes" className="text-sm font-medium">
              Notes (optional)
            </Label>
            <Textarea
              id="schedule-notes"
              rows={3}
              placeholder="Any additional notes for the interview..."
              value={scheduleNotes}
              onChange={(e) => setScheduleNotes(e.target.value)}
            />
          </div>
        </div>

        <SheetFooter className="mt-8 flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="gradient-brand text-white flex-1"
            onClick={handleSubmit}
            disabled={isPending || !processId || !scheduledAt}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Schedule Interview
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------
// Main Interviews Page
// ---------------------------------------------------------------------------
export default function InterviewerInterviews() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [stageFilter, setStageFilter] = useState<string>('all')
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [scoreDialogOpen, setScoreDialogOpen] = useState(false)
  const [selectedLive, setSelectedLive] = useState<LiveInterview | null>(null)
  const [selectedProcess, setSelectedProcess] = useState<InterviewProcess | null>(null)
  const [sortField, setSortField] = useState<string>('scheduled_at')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const filters = useMemo(() => {
    const f: Record<string, string> = {}
    if (statusFilter !== 'all') f.status = statusFilter
    if (stageFilter !== 'all') f.stage = stageFilter
    if (search) f.search = search
    return f
  }, [statusFilter, stageFilter, search])

  const { data: processData, isLoading: processesLoading } = useInterviewProcesses(filters)
  const { data: liveData, isLoading: liveLoading } = useLiveInterviews(filters)

  const processes: InterviewProcess[] = ((processData as any)?.results ?? processData ?? []) as InterviewProcess[]
  const liveInterviews: LiveInterview[] = ((liveData as any)?.results ?? liveData ?? []) as LiveInterview[]

  const isLoading = processesLoading || liveLoading

  // Build merged rows: for each live interview, find its process
  const rows = useMemo(() => {
    return liveInterviews.map((li) => {
      const proc =
        processes.find(
          (p) =>
            p.live_interview?.id === li.id ||
            (p.live_interview as any) === li.id
        ) ?? null
      return { li, proc }
    })
  }, [liveInterviews, processes])

  // Sort
  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => {
      let valA: any
      let valB: any
      if (sortField === 'candidate') {
        valA = a.proc?.candidate_name ?? ''
        valB = b.proc?.candidate_name ?? ''
      } else if (sortField === 'job') {
        valA = a.proc?.job_title ?? ''
        valB = b.proc?.job_title ?? ''
      } else if (sortField === 'scheduled_at') {
        valA = a.li.scheduled_at ? new Date(a.li.scheduled_at).getTime() : 0
        valB = b.li.scheduled_at ? new Date(b.li.scheduled_at).getTime() : 0
      } else if (sortField === 'ai_score') {
        valA = a.li.ai_score ?? -1
        valB = b.li.ai_score ?? -1
      } else if (sortField === 'human_score') {
        valA = a.li.human_score ?? -1
        valB = b.li.human_score ?? -1
      } else if (sortField === 'final_score') {
        valA = a.li.final_score ?? -1
        valB = b.li.final_score ?? -1
      } else if (sortField === 'status') {
        valA = a.li.status ?? ''
        valB = b.li.status ?? ''
      } else {
        return 0
      }
      if (valA < valB) return sortDir === 'asc' ? -1 : 1
      if (valA > valB) return sortDir === 'asc' ? 1 : -1
      return 0
    })
  }, [rows, sortField, sortDir])

  function toggleSort(field: string) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  function SortableHead({ field, children }: { field: string; children: React.ReactNode }) {
    const active = sortField === field
    return (
      <TableHead
        className="cursor-pointer select-none whitespace-nowrap"
        onClick={() => toggleSort(field)}
      >
        <span className="flex items-center gap-1">
          {children}
          <span className="text-muted-foreground text-xs">
            {active ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
          </span>
        </span>
      </TableHead>
    )
  }

  function openScoreDialog(li: LiveInterview, proc: InterviewProcess | null) {
    setSelectedLive(li)
    setSelectedProcess(proc)
    setScoreDialogOpen(true)
  }

  // Unique stages for filter
  const stages = useMemo(() => {
    const s = new Set<string>()
    processes.forEach((p) => { if (p.stage) s.add(p.stage) })
    return Array.from(s)
  }, [processes])

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1
            className="text-3xl font-bold tracking-tight text-foreground"
            style={{ fontFamily: 'Syne, sans-serif' }}
          >
            My Interviews
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage, schedule, and score your live interview sessions.
          </p>
        </div>
        <Button
          className="gradient-brand text-white shrink-0"
          onClick={() => setScheduleOpen(true)}
        >
          <Plus className="mr-2 h-4 w-4" />
          Schedule Interview
        </Button>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search candidate or job..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {(Object.keys(STATUS_CONFIG) as InterviewStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_CONFIG[s].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Stage" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            {stages.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </motion.div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
      >
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableHead field="candidate">Candidate</SortableHead>
                    <SortableHead field="job">Job</SortableHead>
                    <SortableHead field="scheduled_at">Scheduled</SortableHead>
                    <TableHead>Duration</TableHead>
                    <SortableHead field="status">Status</SortableHead>
                    <SortableHead field="ai_score">AI Score</SortableHead>
                    <SortableHead field="human_score">Human Score</SortableHead>
                    <SortableHead field="final_score">Final Score</SortableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        {Array.from({ length: 9 }).map((__, j) => (
                          <TableCell key={j}>
                            <Skeleton className="h-4 w-full" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : sortedRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-12 text-center text-sm text-muted-foreground">
                        No interviews found. Try adjusting your filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortedRows.map(({ li, proc }) => {
                      const candidateName = proc?.candidate_name ?? '—'
                      const jobTitle = proc?.job_title ?? '—'
                      const avatarUrl = proc?.candidate_avatar
                      const initials = getInitials(candidateName)
                      const status = li.status as InterviewStatus
                      const isCompleted = status === 'completed'

                      return (
                        <TableRow key={li.id} className="group">
                          {/* Candidate */}
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <Avatar className="h-8 w-8">
                                {avatarUrl && (
                                  <AvatarImage src={avatarUrl} alt={candidateName} />
                                )}
                                <AvatarFallback className="text-xs bg-blue-100 text-blue-700">
                                  {initials}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="text-sm font-medium text-foreground leading-tight">
                                  {candidateName}
                                </p>
                                {proc?.candidate_email && (
                                  <p className="text-xs text-muted-foreground">
                                    {proc.candidate_email}
                                  </p>
                                )}
                              </div>
                            </div>
                          </TableCell>

                          {/* Job */}
                          <TableCell className="text-sm text-muted-foreground">
                            {jobTitle}
                          </TableCell>

                          {/* Scheduled */}
                          <TableCell className="text-sm whitespace-nowrap">
                            {formatDate(li.scheduled_at)}
                          </TableCell>

                          {/* Duration */}
                          <TableCell className="text-sm text-muted-foreground">
                            {getDuration(li)}
                          </TableCell>

                          {/* Status */}
                          <TableCell>
                            <StatusBadge status={status} />
                          </TableCell>

                          {/* AI Score */}
                          <TableCell>
                            {li.ai_score !== null && li.ai_score !== undefined ? (
                              <Badge className="bg-amber-50 dark:bg-amber-950 text-amber-600 border-0 text-xs">
                                {li.ai_score.toFixed(1)}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>

                          {/* Human Score */}
                          <TableCell>
                            {li.human_score !== null && li.human_score !== undefined ? (
                              <Badge className="bg-violet-50 dark:bg-violet-950 text-violet-600 border-0 text-xs">
                                {li.human_score.toFixed(1)}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>

                          {/* Final Score */}
                          <TableCell>
                            {li.final_score !== null && li.final_score !== undefined ? (
                              <Badge className="bg-emerald-50 dark:bg-emerald-950 text-emerald-600 border-0 font-semibold text-xs">
                                {li.final_score.toFixed(1)}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>

                          {/* Actions */}
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {isCompleted && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  onClick={() => openScoreDialog(li, proc)}
                                >
                                  <Star className="mr-1 h-3 w-3" />
                                  Score
                                </Button>
                              )}

                              {li.meeting_link && (
                                <Button
                                  size="sm"
                                  className="gradient-brand text-white h-7 text-xs"
                                  onClick={() => window.open(li.meeting_link!, '_blank')}
                                >
                                  <ExternalLink className="mr-1 h-3 w-3" />
                                  Join
                                </Button>
                              )}

                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button size="icon" variant="ghost" className="h-7 w-7">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    onClick={() =>
                                      proc &&
                                      window.open(`/processes/${proc.id}`, '_blank')
                                    }
                                  >
                                    <Eye className="mr-2 h-3.5 w-3.5" />
                                    View Process
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Schedule Sheet */}
      <ScheduleSheet
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        processes={processes}
      />

      {/* Score Dialog */}
      <ScoreDialog
        open={scoreDialogOpen}
        onOpenChange={setScoreDialogOpen}
        liveInterview={selectedLive}
        process={selectedProcess}
      />
    </div>
  )
}
