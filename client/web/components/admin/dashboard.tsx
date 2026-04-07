'use client'

import { motion } from 'framer-motion'
import { useAdminStats, useSystemHealth, usePlatformHistory, useAdminUsers, useAdminJobs } from '@/hooks'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/constants'
import {
  RefreshCw,
  Users,
  Briefcase,
  ClipboardList,
  TrendingUp,
  Activity,
  Cpu,
  HardDrive,
  Zap,
} from 'lucide-react'
import type { AdminStats } from '@/services/analytics.service'
import type { AuthUser } from '@/types/auth.types'
import type { JobPost } from '@/types/jobs.types'

// ─── Animation Variants ───────────────────────────────────────────────────────

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' as const } },
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function roleBadgeVariant(role: string): 'default' | 'secondary' | 'outline' | 'destructive' {
  switch (role) {
    case 'admin':
    case 'super_admin':
      return 'destructive'
    case 'recruiter':
      return 'default'
    case 'interviewer':
      return 'secondary'
    default:
      return 'outline'
  }
}

function jobStatusColor(isActive?:boolean, isPublished?:boolean): string {
  if (isPublished && isActive) return 'bg-emerald-100 text-emerald-700 border-emerald-200'
  if (isPublished && !isActive) return 'bg-amber-100 text-amber-700 border-amber-200'
  return 'bg-slate-100 text-slate-600 border-slate-200'
}

function jobStatusLabel(isActive?:boolean, isPublished?:boolean): string {
  if (isPublished && isActive) return 'Active'
  if (isPublished && !isActive) return 'Paused'
  return 'Draft'
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

interface StatCardProps {
  title: string
  value: number | string
  icon: React.ElementType
  iconColor: string
  bgColor: string
  trend?: { value: number; positive: boolean }
  loading?: boolean
}

function StatCard({ title, value, icon: Icon, iconColor, bgColor, trend, loading }: StatCardProps) {
  if (loading) {
    return (
      <Card className="overflow-hidden">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-16" />
            </div>
            <Skeleton className="h-12 w-12 rounded-xl" />
          </div>
          <Skeleton className="mt-3 h-4 w-24" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-foreground">
              {typeof value === 'number' ? value.toLocaleString() : value}
            </p>
          </div>
          <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${bgColor}`}>
            <Icon className={`h-6 w-6 ${iconColor}`} />
          </div>
        </div>
        {trend && (
          <div className="mt-3 flex items-center gap-1.5">
            <TrendingUp
              className={`h-3.5 w-3.5 ${trend.positive ? 'text-emerald-500' : 'rotate-180 text-red-500'}`}
            />
            <span
              className={`text-xs font-medium ${trend.positive ? 'text-emerald-600' : 'text-red-600'}`}
            >
              {trend.positive ? '+' : ''}
              {trend.value}% vs last month
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Health Metric Card ───────────────────────────────────────────────────────

function cpuColor(pct: number): string {
  if (pct < 60) return 'text-emerald-600'
  if (pct < 80) return 'text-amber-500'
  return 'text-red-600'
}

function cpuBg(pct: number): string {
  if (pct < 60) return 'bg-emerald-50 border-emerald-100'
  if (pct < 80) return 'bg-amber-50 border-amber-100'
  return 'bg-red-50 border-red-100'
}

interface HealthCardProps {
  title: string
  value: string
  icon: React.ElementType
  colorClass: string
  bgClass: string
  loading?: boolean
}

function HealthCard({ title, value, icon: Icon, colorClass, bgClass, loading }: HealthCardProps) {
  if (loading) {
    return (
      <Card className="overflow-hidden">
        <CardContent className="flex items-center gap-4 p-5">
          <Skeleton className="h-10 w-10 rounded-lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-5 w-16" />
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={`overflow-hidden border ${bgClass}`}>
      <CardContent className="flex items-center gap-4 p-5">
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${bgClass}`}>
          <Icon className={`h-5 w-5 ${colorClass}`} />
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <p className={`text-xl font-bold ${colorClass}`}>{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Skeleton Rows ────────────────────────────────────────────────────────────

function TableSkeletonRows({ cols, rows = 5 }: { cols: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="border-b last:border-0">
          {Array.from({ length: cols }).map((_, j) => (
            <td key={j} className="px-4 py-3">
              <Skeleton className="h-4 w-full" />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AdminDashboardPage() {
  const queryClient = useQueryClient()

  const statsQuery = useAdminStats()
  const healthQuery = useSystemHealth()
  const platformQuery = usePlatformHistory({ days: 30 })
  const usersQuery = useAdminUsers({ page: 1 })
  const jobsQuery = useAdminJobs({ page: 1 })

  const stats = statsQuery.data as AdminStats | undefined
  const health = healthQuery.data
  const platform = platformQuery.data ?? []
  const users = (usersQuery.data?.results ?? []).slice(0, 5) as AuthUser[]
  const jobs = (jobsQuery.data?.results ?? []).slice(0, 5) as JobPost[]

  const isLoading =
    statsQuery.isLoading ||
    healthQuery.isLoading ||
    platformQuery.isLoading ||
    usersQuery.isLoading ||
    jobsQuery.isLoading

  const isRefreshing =
    statsQuery.isFetching ||
    healthQuery.isFetching ||
    platformQuery.isFetching ||
    usersQuery.isFetching ||
    jobsQuery.isFetching

  function handleRefresh() {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics.all })
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.all })
  }

  // Recharts platform chart data
  const chartData = platform.map((snap) => ({
    date: new Date(snap.snapshot_date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }),
    users: snap.total_candidates + snap.total_recruiters,
    applications: snap.total_applications,
  }))

  // System health derived values — the actual API returns status strings, not pct numbers.
  // We display them as status indicators.
  const healthStatusColor = (status: string | undefined) => {
    if (status === 'ok' || status === 'healthy') return 'text-emerald-600'
    if (status === 'degraded') return 'text-amber-500'
    return 'text-red-600'
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Admin Dashboard</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Platform overview and real-time system health
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="gap-2 self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* ── Stat Cards ─────────────────────────────────────────────────── */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <motion.div variants={itemVariants}>
          <StatCard
            title="Total Users"
            value={stats?.total_users ?? 0}
            icon={Users}
            iconColor="text-blue-600"
            bgColor="bg-blue-50"
            trend={{ value: 8, positive: true }}
            loading={statsQuery.isLoading}
          />
        </motion.div>
        <motion.div variants={itemVariants}>
          <StatCard
            title="Active Jobs"
            value={stats?.active_jobs ?? 0}
            icon={Briefcase}
            iconColor="text-violet-600"
            bgColor="bg-violet-50"
            trend={{ value: 3, positive: true }}
            loading={statsQuery.isLoading}
          />
        </motion.div>
        <motion.div variants={itemVariants}>
          <StatCard
            title="Total Applications"
            value={stats?.total_applications ?? 0}
            icon={ClipboardList}
            iconColor="text-amber-600"
            bgColor="bg-amber-50"
            trend={{ value: 12, positive: true }}
            loading={statsQuery.isLoading}
          />
        </motion.div>
        <motion.div variants={itemVariants}>
          <StatCard
            title="Hired This Month"
            value={stats?.hired_this_month ?? 0}
            icon={TrendingUp}
            iconColor="text-emerald-600"
            bgColor="bg-emerald-50"
            trend={{ value: 5, positive: true }}
            loading={statsQuery.isLoading}
          />
        </motion.div>
      </motion.div>

      {/* ── System Health Row ──────────────────────────────────────────── */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">System Health</h2>
          {health && (
            <Badge
              variant="outline"
              className={`ml-1 text-xs ${healthStatusColor(health.status)}`}
            >
              {health.status}
            </Badge>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <HealthCard
            title="Database"
            value={health?.database ?? '—'}
            icon={HardDrive}
            colorClass={healthStatusColor(health?.database)}
            bgClass={
              health?.database === 'ok'
                ? 'bg-emerald-50 border-emerald-100'
                : health?.database === 'degraded'
                  ? 'bg-amber-50 border-amber-100'
                  : 'bg-red-50 border-red-100'
            }
            loading={healthQuery.isLoading}
          />
          <HealthCard
            title="Redis Cache"
            value={health?.redis ?? '—'}
            icon={Zap}
            colorClass={healthStatusColor(health?.redis)}
            bgClass={
              health?.redis === 'ok'
                ? 'bg-emerald-50 border-emerald-100'
                : health?.redis === 'degraded'
                  ? 'bg-amber-50 border-amber-100'
                  : 'bg-red-50 border-red-100'
            }
            loading={healthQuery.isLoading}
          />
          <HealthCard
            title="Celery Workers"
            value={health?.celery ?? '—'}
            icon={Cpu}
            colorClass={healthStatusColor(health?.celery)}
            bgClass={
              health?.celery === 'ok'
                ? 'bg-emerald-50 border-emerald-100'
                : health?.celery === 'degraded'
                  ? 'bg-amber-50 border-amber-100'
                  : 'bg-red-50 border-red-100'
            }
            loading={healthQuery.isLoading}
          />
          <HealthCard
            title="Supabase"
            value={health?.supabase ?? '—'}
            icon={Activity}
            colorClass={healthStatusColor(health?.supabase)}
            bgClass={
              health?.supabase === 'ok'
                ? 'bg-emerald-50 border-emerald-100'
                : health?.supabase === 'degraded'
                  ? 'bg-amber-50 border-amber-100'
                  : 'bg-red-50 border-red-100'
            }
            loading={healthQuery.isLoading}
          />
        </div>
      </div>

      {/* ── Platform Growth Chart ──────────────────────────────────────── */}
      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
        <CardHeader className="pb-0">
          <CardTitle className="text-base font-semibold">Platform Growth</CardTitle>
          <CardDescription className="text-xs">
            Users and applications over the last 30 days
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {platformQuery.isLoading ? (
            <Skeleton className="h-64 w-full rounded-lg" />
          ) : chartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              No platform history data available.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={chartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradUsers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradApps" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                  tickLine={false}
                  axisLine={false}
                  dy={6}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                  tickLine={false}
                  axisLine={false}
                  dx={-4}
                />
                <Tooltip
                  contentStyle={{
                    background: 'hsl(var(--background))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: 12,
                  }}
                />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                />
                <Area
                  type="monotone"
                  dataKey="users"
                  name="Users"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fill="url(#gradUsers)"
                />
                <Area
                  type="monotone"
                  dataKey="applications"
                  name="Applications"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#gradApps)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* ── Bottom Tables ──────────────────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Users */}
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Recent Users</CardTitle>
              <Badge variant="secondary" className="text-xs">
                {usersQuery.data?.count ?? 0} total
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                      User
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                      Role
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                      Status
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                      Joined
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {usersQuery.isLoading ? (
                    <TableSkeletonRows cols={4} />
                  ) : users.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-sm text-muted-foreground"
                      >
                        No users found.
                      </td>
                    </tr>
                  ) : (
                    users.map((user) => (
                      <tr
                        key={user.id}
                        className="border-b last:border-0 hover:bg-muted/30 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8 border">
                              <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                                {getInitials(user.full_name || `${user.first_name} ${user.last_name}`)}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium leading-none text-foreground">
                                {user.full_name || `${user.first_name} ${user.last_name}`}
                              </p>
                              <p className="mt-0.5 text-xs text-muted-foreground">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={roleBadgeVariant(user.role)} className="capitalize text-xs">
                            {user.role.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium ${user.is_active ? 'text-emerald-600' : 'text-slate-400'}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${user.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`}
                            />
                            {user.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {formatDate(user.created_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Recent Jobs */}
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Recent Jobs</CardTitle>
              <Badge variant="secondary" className="text-xs">
                {jobsQuery.data?.count ?? 0} total
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                      Job
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                      Status
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                      Apps
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                      Posted
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {jobsQuery.isLoading ? (
                    <TableSkeletonRows cols={4} />
                  ) : jobs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-sm text-muted-foreground"
                      >
                        No jobs found.
                      </td>
                    </tr>
                  ) : (
                    jobs.map((job) => (
                      <tr
                        key={job.id}
                        className="border-b last:border-0 hover:bg-muted/30 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <p className="font-medium leading-none text-foreground">{job.title}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{job.company_name}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${jobStatusColor(job.is_active, job.is_published)}`}
                          >
                            {jobStatusLabel(job.is_active, job.is_published)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-foreground">
                            {job.applications_count}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {formatDate(job.created_at ?? "")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
