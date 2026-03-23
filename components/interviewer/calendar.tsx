'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ExternalLink,
  Video,
  Clock,
  CalendarDays,
  User,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useLiveInterviews, useInterviewProcesses } from '@/hooks'
import type { LiveInterview, InterviewProcess, InterviewStatus } from '@/types/interview.types'

// ---------------------------------------------------------------------------
// Constants & helpers
// ---------------------------------------------------------------------------
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const STATUS_EVENT_COLORS: Record<InterviewStatus, string> = {
  scheduled:   'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  in_progress: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
  completed:   'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
  cancelled:   'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  rescheduled: 'bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-200',
}

const STATUS_BADGE_COLORS: Record<InterviewStatus, string> = {
  scheduled:   'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  in_progress: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  completed:   'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  cancelled:   'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  rescheduled: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
}

const STATUS_LABELS: Record<InterviewStatus, string> = {
  scheduled:   'Scheduled',
  in_progress: 'In Progress',
  completed:   'Completed',
  cancelled:   'Cancelled',
  rescheduled: 'Rescheduled',
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function formatDateTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function formatTimeOnly(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatDuration(startStr: string, endStr?: string): string {
  if (!endStr) return '—'
  const diff = Math.round(
    (new Date(endStr).getTime() - new Date(startStr).getTime()) / 60000
  )
  return `${diff} min`
}

function buildGoogleCalendarUrl(
  title: string,
  startStr: string,
  endStr: string,
  details: string
): string {
  function toGCalDate(iso: string) {
    return iso.replace(/[-:]/g, '').replace('.000', '').replace('Z', 'Z')
  }
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toGCalDate(new Date(startStr).toISOString())}/${toGCalDate(new Date(endStr).toISOString())}`,
    details,
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

// ---------------------------------------------------------------------------
// Calendar grid helpers
// ---------------------------------------------------------------------------
interface CalendarDay {
  date: Date
  isCurrentMonth: boolean
  isToday: boolean
}

function buildCalendarGrid(year: number, month: number): CalendarDay[][] {
  const today = new Date()
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startPadding = firstDay.getDay() // 0 = Sunday

  const days: CalendarDay[] = []

  // Previous month padding
  for (let i = startPadding - 1; i >= 0; i--) {
    const date = new Date(year, month, -i)
    days.push({ date, isCurrentMonth: false, isToday: false })
  }

  // Current month days
  for (let d = 1; d <= lastDay.getDate(); d++) {
    const date = new Date(year, month, d)
    const isToday =
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate()
    days.push({ date, isCurrentMonth: true, isToday })
  }

  // Next month padding to fill 6 rows
  const remaining = 42 - days.length
  for (let d = 1; d <= remaining; d++) {
    const date = new Date(year, month + 1, d)
    days.push({ date, isCurrentMonth: false, isToday: false })
  }

  // Chunk into weeks
  const weeks: CalendarDay[][] = []
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7))
  }
  return weeks
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

// ---------------------------------------------------------------------------
// Google Logo SVG
// ---------------------------------------------------------------------------
function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Interview Detail Sheet
// ---------------------------------------------------------------------------
interface DetailSheetProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  interview: LiveInterview | null
  process: InterviewProcess | null
  isConnected: boolean
}

function DetailSheet({ open, onOpenChange, interview, process, isConnected }: DetailSheetProps) {
  if (!interview) return null

  const candidateName = process?.candidate_name ?? 'Unknown Candidate'
  const jobTitle = process?.job_title ?? '—'
  const status = interview.status as InterviewStatus

  const scheduledAt = interview.scheduled_at
  const selectedSlot = interview.selected_slot
  const endTime = selectedSlot?.end_time

  const gcalUrl = scheduledAt
    ? buildGoogleCalendarUrl(
        `Interview: ${candidateName} — ${jobTitle}`,
        scheduledAt,
        endTime ?? new Date(new Date(scheduledAt).getTime() + 60 * 60 * 1000).toISOString(),
        `Interview with ${candidateName} for ${jobTitle}.${interview.meeting_link ? `\n\nMeeting: ${interview.meeting_link}` : ''}`
      )
    : null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader className="mb-6">
          <SheetTitle style={{ fontFamily: 'Syne, sans-serif' }}>
            Interview Details
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-5">
          {/* Candidate */}
          <div className="flex items-center gap-3 rounded-lg border p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
              {getInitials(candidateName)}
            </div>
            <div>
              <p className="font-semibold text-foreground" style={{ fontFamily: 'Syne, sans-serif' }}>
                {candidateName}
              </p>
              <p className="text-sm text-muted-foreground">{jobTitle}</p>
            </div>
          </div>

          {/* Status */}
          <div className="flex items-center justify-between rounded-lg border px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <User className="h-4 w-4" />
              Status
            </div>
            <Badge className={`border-0 text-xs font-medium ${STATUS_BADGE_COLORS[status]}`}>
              {STATUS_LABELS[status]}
            </Badge>
          </div>

          {/* Scheduled Time */}
          {scheduledAt && (
            <div className="flex items-center justify-between rounded-lg border px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                Scheduled
              </div>
              <span className="text-sm font-medium">{formatDateTime(scheduledAt)}</span>
            </div>
          )}

          {/* Duration */}
          {selectedSlot && (
            <div className="flex items-center justify-between rounded-lg border px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CalendarDays className="h-4 w-4" />
                Duration
              </div>
              <span className="text-sm font-medium">
                {formatDuration(selectedSlot.start_time, selectedSlot.end_time)}
              </span>
            </div>
          )}

          {/* Meeting Link */}
          {interview.meeting_link && (
            <>
              <Separator />
              <Button
                className="gradient-brand w-full text-white"
                onClick={() => window.open(interview.meeting_link!, '_blank')}
              >
                <Video className="mr-2 h-4 w-4" />
                Join Meeting
              </Button>
            </>
          )}

          {/* Add to Google Calendar */}
          {isConnected && gcalUrl && (
            <Button
              variant="outline"
              className="w-full border-gray-300 bg-white text-gray-700 hover:bg-gray-50 dark:bg-background dark:text-foreground dark:border-border dark:hover:bg-muted"
              asChild
            >
              <a href={gcalUrl} target="_blank" rel="noopener noreferrer">
                <GoogleLogo />
                <span className="ml-2">Add to Google Calendar</span>
                <ExternalLink className="ml-auto h-3.5 w-3.5 opacity-60" />
              </a>
            </Button>
          )}

          {/* Notes */}
          {interview.notes && (
            <>
              <Separator />
              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
                <p className="rounded-lg bg-muted px-4 py-3 text-sm text-foreground">{interview.notes}</p>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------
// Main Calendar Component
// ---------------------------------------------------------------------------
export default function InterviewCalendar() {
  const today = new Date()
  const [currentDate, setCurrentDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
  const [selectedEvent, setSelectedEvent] = useState<LiveInterview | null>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [isConnected, setIsConnected] = useState(false)

  const { data: liveData, isLoading: liveLoading } = useLiveInterviews()
  const { data: processData, isLoading: processLoading } = useInterviewProcesses()

  const isLoading = liveLoading || processLoading

  const liveInterviews: LiveInterview[] = useMemo(() => {
    const raw = liveData?.results ?? liveData ?? []
    return Array.isArray(raw) ? raw : []
  }, [liveData])

  const processes: InterviewProcess[] = useMemo(() => {
    const raw = processData?.results ?? processData ?? []
    return Array.isArray(raw) ? raw : []
  }, [processData])

  // Build processId → process map
  const processMap = useMemo(() => {
    const map = new Map<string, InterviewProcess>()
    processes.forEach((p) => {
      map.set(p.id, p)
      // Also map by live_interview id if present
      if (p.live_interview?.id) {
        map.set(`li:${p.live_interview.id}`, p)
      }
    })
    return map
  }, [processes])

  function getProcessForInterview(li: LiveInterview): InterviewProcess | null {
    return (
      processMap.get(`li:${li.id}`) ??
      processMap.get(li.process_id) ??
      null
    )
  }

  // Filter to current month for display purposes
  const currentYear = currentDate.getFullYear()
  const currentMonth = currentDate.getMonth()

  const calendarGrid = useMemo(
    () => buildCalendarGrid(currentYear, currentMonth),
    [currentYear, currentMonth]
  )

  // Group interviews by date string (YYYY-MM-DD)
  const interviewsByDate = useMemo(() => {
    const map = new Map<string, LiveInterview[]>()
    liveInterviews.forEach((li) => {
      if (!li.scheduled_at) return
      const key = new Date(li.scheduled_at).toLocaleDateString('en-CA') // YYYY-MM-DD
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(li)
    })
    return map
  }, [liveInterviews])

  // Upcoming this month (next 5, sorted by date)
  const upcomingThisMonth = useMemo(() => {
    return liveInterviews
      .filter((li) => {
        if (!li.scheduled_at) return false
        const d = new Date(li.scheduled_at)
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth
      })
      .sort((a, b) =>
        new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime()
      )
      .slice(0, 5)
  }, [liveInterviews, currentYear, currentMonth])

  // Quick stats
  const stats = useMemo(() => {
    const thisMonth = liveInterviews.filter((li) => {
      if (!li.scheduled_at) return false
      const d = new Date(li.scheduled_at)
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth
    })
    const completed = thisMonth.filter((li) => li.status === 'completed').length
    return {
      total: thisMonth.length,
      completed,
      remaining: thisMonth.length - completed,
    }
  }, [liveInterviews, currentYear, currentMonth])

  function prevMonth() {
    setCurrentDate(new Date(currentYear, currentMonth - 1, 1))
  }

  function nextMonth() {
    setCurrentDate(new Date(currentYear, currentMonth + 1, 1))
  }

  function goToday() {
    setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1))
  }

  function openEvent(li: LiveInterview) {
    setSelectedEvent(li)
    setIsSheetOpen(true)
  }

  const selectedProcess = selectedEvent ? getProcessForInterview(selectedEvent) : null

  return (
    <div className="flex h-full min-h-[calc(100svh-120px)] flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* ------------------------------------------------------------------ */}
      {/* Header                                                               */}
      {/* ------------------------------------------------------------------ */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        {/* Title + Navigation */}
        <div className="flex items-center gap-4">
          <h1
            className="text-3xl font-bold tracking-tight"
            style={{ fontFamily: 'Syne, sans-serif' }}
          >
            Interview Calendar
          </h1>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={prevMonth} className="h-8 w-8">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[160px] text-center text-sm font-medium">
              {MONTHS[currentMonth]} {currentYear}
            </span>
            <Button variant="ghost" size="icon" onClick={nextMonth} className="h-8 w-8">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={goToday} className="h-8 text-xs">
            Today
          </Button>
        </div>

        {/* Google Calendar Connect */}
        <AnimatePresence mode="wait">
          {isConnected ? (
            <motion.div
              key="connected"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 dark:border-emerald-800 dark:bg-emerald-950"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                Synced
              </span>
            </motion.div>
          ) : (
            <motion.div
              key="disconnected"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
            >
              <Button
                variant="outline"
                size="sm"
                className="h-9 border-gray-300 bg-white text-gray-700 shadow-sm hover:bg-gray-50 dark:bg-background dark:text-foreground dark:border-border dark:hover:bg-muted"
                onClick={() => setIsConnected(true)}
              >
                <GoogleLogo />
                <span className="ml-2 text-sm">Connect Google Calendar</span>
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ------------------------------------------------------------------ */}
      {/* Main Content: Calendar + Side Panel                                  */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-1 gap-6">
        {/* Calendar Grid */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="flex-1 overflow-hidden rounded-xl border bg-card"
        >
          {/* Weekday headers */}
          <div className="grid grid-cols-7 border-b">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar days */}
          <div className="grid flex-1" style={{ gridTemplateRows: `repeat(6, minmax(100px, 1fr))` }}>
            {isLoading
              ? Array.from({ length: 42 }).map((_, i) => (
                  <div key={i} className="border-b border-r p-2">
                    <Skeleton className="h-4 w-6 mb-1" />
                    <Skeleton className="h-5 w-full mb-1" />
                  </div>
                ))
              : calendarGrid.map((week, wi) => (
                  <div key={wi} className="grid grid-cols-7">
                    {week.map((day, di) => {
                      const dateKey = day.date.toLocaleDateString('en-CA')
                      const dayEvents = interviewsByDate.get(dateKey) ?? []
                      const shownEvents = dayEvents.slice(0, 3)
                      const overflow = dayEvents.length - 3

                      return (
                        <div
                          key={di}
                          className={`min-h-[100px] border-b border-r p-1.5 ${
                            !day.isCurrentMonth ? 'bg-muted/30' : ''
                          }`}
                        >
                          {/* Day number */}
                          <div className="mb-1 flex justify-end">
                            <span
                              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                                day.isToday
                                  ? 'gradient-brand text-white'
                                  : day.isCurrentMonth
                                  ? 'text-foreground'
                                  : 'text-muted-foreground/50'
                              }`}
                            >
                              {day.date.getDate()}
                            </span>
                          </div>

                          {/* Events */}
                          <div className="flex flex-col gap-0.5">
                            {shownEvents.map((li) => {
                              const proc = getProcessForInterview(li)
                              const name = proc?.candidate_name ?? 'Interview'
                              const initial = name[0]?.toUpperCase() ?? '?'
                              const statusColor =
                                STATUS_EVENT_COLORS[li.status as InterviewStatus] ??
                                STATUS_EVENT_COLORS.scheduled

                              return (
                                <button
                                  key={li.id}
                                  onClick={() => openEvent(li)}
                                  className={`flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[10px] font-medium transition-opacity hover:opacity-80 ${statusColor}`}
                                >
                                  <span className="shrink-0 font-bold">{initial}</span>
                                  <span className="truncate">{name}</span>
                                </button>
                              )
                            })}
                            {overflow > 0 && (
                              <span className="px-1 text-[10px] text-muted-foreground">
                                +{overflow} more
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ))}
          </div>
        </motion.div>

        {/* ---------------------------------------------------------------- */}
        {/* Side Panel (hidden on mobile)                                     */}
        {/* ---------------------------------------------------------------- */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          className="hidden w-64 shrink-0 flex-col gap-4 lg:flex"
        >
          {/* Quick Stats */}
          <div className="rounded-xl border bg-card p-4 space-y-3">
            <p
              className="text-sm font-semibold"
              style={{ fontFamily: 'Syne, sans-serif' }}
            >
              {MONTHS[currentMonth]} Stats
            </p>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total</span>
                {isLoading ? (
                  <Skeleton className="h-4 w-8" />
                ) : (
                  <span className="font-semibold">{stats.total}</span>
                )}
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Completed</span>
                {isLoading ? (
                  <Skeleton className="h-4 w-8" />
                ) : (
                  <Badge className="border-0 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-xs">
                    {stats.completed}
                  </Badge>
                )}
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Remaining</span>
                {isLoading ? (
                  <Skeleton className="h-4 w-8" />
                ) : (
                  <Badge className="border-0 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 text-xs">
                    {stats.remaining}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Upcoming This Month */}
          <div className="flex flex-1 flex-col rounded-xl border bg-card overflow-hidden">
            <div className="p-4 pb-2">
              <p
                className="text-sm font-semibold"
                style={{ fontFamily: 'Syne, sans-serif' }}
              >
                Upcoming This Month
              </p>
            </div>
            <Separator />
            <ScrollArea className="flex-1">
              <div className="flex flex-col gap-1 p-3">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="rounded-lg p-3 space-y-1.5">
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-3 w-32" />
                    </div>
                  ))
                ) : upcomingThisMonth.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    No upcoming interviews this month.
                  </p>
                ) : (
                  upcomingThisMonth.map((li) => {
                    const proc = getProcessForInterview(li)
                    const name = proc?.candidate_name ?? 'Unknown'
                    const job = proc?.job_title ?? '—'
                    const status = li.status as InterviewStatus

                    return (
                      <button
                        key={li.id}
                        onClick={() => openEvent(li)}
                        className="w-full rounded-lg p-2.5 text-left transition-colors hover:bg-muted"
                      >
                        <p className="text-xs font-semibold text-foreground truncate">{name}</p>
                        <p className="text-[10px] text-muted-foreground truncate">{job}</p>
                        {li.scheduled_at && (
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {formatTimeOnly(li.scheduled_at)}{' '}
                            · {new Date(li.scheduled_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                          </p>
                        )}
                        <Badge
                          className={`mt-1.5 border-0 text-[9px] px-1.5 py-0 ${STATUS_BADGE_COLORS[status]}`}
                        >
                          {STATUS_LABELS[status]}
                        </Badge>
                      </button>
                    )
                  })
                )}
              </div>
            </ScrollArea>
          </div>
        </motion.div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Detail Sheet                                                         */}
      {/* ------------------------------------------------------------------ */}
      <DetailSheet
        open={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        interview={selectedEvent}
        process={selectedProcess}
        isConnected={isConnected}
      />
    </div>
  )
}
