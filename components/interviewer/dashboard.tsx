'use client'

import { motion } from 'framer-motion'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import {
  Clock,
  Play,
  CheckCircle2,
  XCircle,
  RefreshCw,
  TrendingUp,
  Users,
  CalendarCheck,
  Star,
  ExternalLink,
  Loader2,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useInterviewProcesses } from '@/hooks'
import { useLiveInterviews } from '@/hooks'
import { useAuth } from '@/hooks'
import type { InterviewProcess, LiveInterview, InterviewStatus } from '@/types/interview.types'

const STATUS_CONFIG: Record<InterviewStatus, { label: string; color: string; bg: string; icon: any }> = {
  scheduled:   { label: 'Scheduled',   color: 'text-blue-600',    bg: 'bg-blue-50 dark:bg-blue-950',     icon: Clock },
  in_progress: { label: 'In Progress', color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-950',   icon: Play },
  completed:   { label: 'Completed',   color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950', icon: CheckCircle2 },
  cancelled:   { label: 'Cancelled',   color: 'text-red-600',     bg: 'bg-red-50 dark:bg-red-950',       icon: XCircle },
  rescheduled: { label: 'Rescheduled', color: 'text-violet-600',  bg: 'bg-violet-50 dark:bg-violet-950', icon: RefreshCw },
}

const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function getWeekLabel(date: Date): string {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffWeeks = Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000))
  if (diffWeeks === 0) return 'This week'
  if (diffWeeks === 1) return 'Last week'
  return `${diffWeeks}w ago`
}

function buildWeeklyData(processes: InterviewProcess[]) {
  const now = new Date()
  const weeks: Record<string, { week: string; interviews: number; completed: number }> = {}

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i * 7)
    const label = i === 0 ? 'This week' : i === 1 ? 'Last week' : `${i}w ago`
    weeks[i] = { week: label, interviews: 0, completed: 0 }
  }

  processes.forEach((p) => {
    const created = new Date(p.created_at)
    const diffMs = now.getTime() - created.getTime()
    const diffWeeks = Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000))
    if (diffWeeks >= 0 && diffWeeks <= 5) {
      weeks[diffWeeks].interviews += 1
      if (p.status === 'completed') weeks[diffWeeks].completed += 1
    }
  })

  return Object.values(weeks).reverse()
}

function buildStatusDistribution(processes: InterviewProcess[]) {
  const counts: Record<InterviewStatus, number> = {
    scheduled: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
    rescheduled: 0,
  }
  processes.forEach((p) => {
    if (p.status && counts[p.status as InterviewStatus] !== undefined) {
      counts[p.status as InterviewStatus] += 1
    }
  })
  return Object.entries(counts)
    .filter(([, v]) => v > 0)
    .map(([key, value]) => ({
      name: STATUS_CONFIG[key as InterviewStatus]?.label ?? key,
      value,
    }))
}

function StatCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-6">
        <Skeleton className="h-4 w-24 mb-3" />
        <Skeleton className="h-8 w-16 mb-2" />
        <Skeleton className="h-3 w-32" />
      </CardContent>
    </Card>
  )
}

function UpcomingRowSkeleton() {
  return (
    <div className="flex items-center gap-4 py-3">
      <Skeleton className="h-10 w-10 rounded-full" />
      <div className="flex-1 space-y-1.5">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="h-6 w-20 rounded-full" />
      <Skeleton className="h-8 w-16 rounded-md" />
    </div>
  )
}

export default function InterviewerDashboard() {
  const { user } = useAuth()
  const firstName = user?.first_name ?? user?.full_name?.split(' ')[0] ?? 'there'

  const { data: processData, isLoading: processesLoading } = useInterviewProcesses()
  const { data: scheduledData, isLoading: scheduledLoading } = useLiveInterviews({ status: 'scheduled' })
  const { data: allLiveData, isLoading: allLiveLoading } = useLiveInterviews()

  const processes: InterviewProcess[] = ((processData as any)?.results ?? processData ?? []) as InterviewProcess[]
  const scheduledInterviews: LiveInterview[] = ((scheduledData as any)?.results ?? scheduledData ?? []) as LiveInterview[]
  const allLiveInterviews: LiveInterview[] = ((allLiveData as any)?.results ?? allLiveData ?? []) as LiveInterview[]

  const isLoading = processesLoading || scheduledLoading || allLiveLoading

  // Stat computations
  const totalInterviews = processes.length
  const completedProcesses = processes.filter((p) => p.status === 'completed')
  const completedCount = completedProcesses.length
  const upcomingCount = scheduledInterviews.length

  const scoresArr = allLiveInterviews
    .map((li) => li.final_score)
    .filter((s): s is number => typeof s === 'number')
  const avgScore =
    scoresArr.length > 0
      ? (scoresArr.reduce((a, b) => a + b, 0) / scoresArr.length).toFixed(1)
      : '—'

  // Chart data
  const weeklyData = buildWeeklyData(processes)
  const statusDist = buildStatusDistribution(processes)

  // Upcoming list: next 5 scheduled, sorted by scheduled_at
  const upcomingList = [...scheduledInterviews]
    .sort((a, b) => {
      const da = a.scheduled_at ? new Date(a.scheduled_at).getTime() : Infinity
      const db = b.scheduled_at ? new Date(b.scheduled_at).getTime() : Infinity
      return da - db
    })
    .slice(0, 5)

  // Quick stats
  const now = new Date()
  const weekStart = new Date(now)
  weekStart.setDate(now.getDate() - now.getDay())
  weekStart.setHours(0, 0, 0, 0)
  const thisWeekCount = processes.filter((p) => new Date(p.created_at) >= weekStart).length

  const completedLive = allLiveInterviews.filter((li) => li.status === 'completed')
  const passCount = completedLive.filter((li) => typeof li.final_score === 'number' && li.final_score > 6).length
  const passRate =
    completedLive.length > 0 ? Math.round((passCount / completedLive.length) * 100) : 0

  const pendingScoring = completedLive.filter(
    (li) => li.human_score === null || li.human_score === undefined
  ).length

  // Find process context for a live interview
  const findProcess = (liveId: string) =>
    processes.find(
      (p) => p.live_interview?.id === liveId || (p.live_interview as any) === liveId
    )

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1
          className="text-3xl font-bold tracking-tight text-foreground"
          style={{ fontFamily: 'Syne, sans-serif' }}
        >
          Interview Dashboard
        </h1>
        <p className="mt-1 text-muted-foreground">
          Good to see you, <span className="font-medium text-foreground">{firstName}</span>! You
          have{' '}
          <span className="font-semibold text-foreground">
            {isLoading ? '…' : totalInterviews}
          </span>{' '}
          total interviews and{' '}
          <span className="font-semibold text-blue-600">
            {isLoading ? '…' : upcomingCount}
          </span>{' '}
          upcoming.
        </p>
      </motion.div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
            >
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-muted-foreground">Total Interviews</p>
                    <div className="rounded-lg bg-blue-50 dark:bg-blue-950 p-2">
                      <Users className="h-4 w-4 text-blue-600" />
                    </div>
                  </div>
                  <p className="mt-3 text-3xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                    {totalInterviews}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">All time</p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-muted-foreground">Completed</p>
                    <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950 p-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    </div>
                  </div>
                  <p className="mt-3 text-3xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                    {completedCount}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {totalInterviews > 0
                      ? `${Math.round((completedCount / totalInterviews) * 100)}% completion rate`
                      : 'No data yet'}
                  </p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-muted-foreground">Scheduled (Upcoming)</p>
                    <div className="rounded-lg bg-amber-50 dark:bg-amber-950 p-2">
                      <CalendarCheck className="h-4 w-4 text-amber-600" />
                    </div>
                  </div>
                  <p className="mt-3 text-3xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                    {upcomingCount}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">Awaiting session</p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-muted-foreground">Avg Score</p>
                    <div className="rounded-lg bg-violet-50 dark:bg-violet-950 p-2">
                      <Star className="h-4 w-4 text-violet-600" />
                    </div>
                  </div>
                  <p className="mt-3 text-3xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                    {avgScore}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">Based on final scores</p>
                </CardContent>
              </Card>
            </motion.div>
          </>
        )}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Area Chart – Weekly Activity */}
        <motion.div
          className="lg:col-span-2"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle
                className="flex items-center gap-2 text-base"
                style={{ fontFamily: 'Syne, sans-serif' }}
              >
                <TrendingUp className="h-4 w-4 text-blue-600" />
                Weekly Interview Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-56 w-full rounded-lg" />
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={weeklyData} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                    <defs>
                      <linearGradient id="gradInterviews" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradCompleted" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="week" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        border: '1px solid #e5e7eb',
                        fontSize: 12,
                      }}
                    />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="interviews"
                      name="Total"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fill="url(#gradInterviews)"
                      dot={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="completed"
                      name="Completed"
                      stroke="#10b981"
                      strokeWidth={2}
                      fill="url(#gradCompleted)"
                      dot={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Pie Chart – Status Distribution */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle
                className="text-base"
                style={{ fontFamily: 'Syne, sans-serif' }}
              >
                Status Distribution
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-center">
              {isLoading ? (
                <Skeleton className="h-56 w-full rounded-lg" />
              ) : statusDist.length === 0 ? (
                <p className="py-10 text-sm text-muted-foreground">No data yet</p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={statusDist}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {statusDist.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        border: '1px solid #e5e7eb',
                        fontSize: 12,
                      }}
                    />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Quick Stats Row */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-xl bg-blue-50 dark:bg-blue-950 p-3">
              <CalendarCheck className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">This Week</p>
              <p className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : thisWeekCount}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950 p-3">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pass Rate</p>
              <p className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : `${passRate}%`}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950 p-3">
              <Star className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pending Scoring</p>
              <p className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : pendingScoring}
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Upcoming Interviews */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <Card>
          <CardHeader>
            <CardTitle style={{ fontFamily: 'Syne, sans-serif' }}>
              Upcoming Interviews
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => <UpcomingRowSkeleton key={i} />)
            ) : upcomingList.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No upcoming interviews scheduled.
              </p>
            ) : (
              upcomingList.map((li) => {
                const proc = findProcess(li.id)
                const candidateName = proc?.candidate_name ?? 'Unknown Candidate'
                const jobTitle = proc?.job_title ?? '—'
                const avatarUrl = proc?.candidate_avatar
                const initials = getInitials(candidateName)
                const scheduledAt = li.scheduled_at ? new Date(li.scheduled_at) : null
                const status = li.status as InterviewStatus
                const cfg = STATUS_CONFIG[status]
                const StatusIcon = cfg?.icon ?? Clock

                return (
                  <div key={li.id} className="flex items-center gap-4 py-3">
                    <Avatar className="h-10 w-10">
                      {avatarUrl && <AvatarImage src={avatarUrl} alt={candidateName} />}
                      <AvatarFallback className="text-xs font-semibold bg-blue-100 text-blue-700">
                        {initials}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {candidateName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{jobTitle}</p>
                    </div>

                    <div className="hidden sm:block text-xs text-muted-foreground whitespace-nowrap">
                      {scheduledAt
                        ? scheduledAt.toLocaleString(undefined, {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })
                        : 'Not scheduled'}
                    </div>

                    {cfg && (
                      <Badge
                        className={`hidden sm:flex items-center gap-1 ${cfg.bg} ${cfg.color} border-0 text-xs font-medium`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {cfg.label}
                      </Badge>
                    )}

                    {li.meeting_link ? (
                      <Button
                        size="sm"
                        className="gradient-brand text-white shrink-0"
                        onClick={() => window.open(li.meeting_link!, '_blank')}
                      >
                        <ExternalLink className="mr-1 h-3.5 w-3.5" />
                        Join
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" disabled className="shrink-0 text-xs">
                        No link yet
                      </Button>
                    )}
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
