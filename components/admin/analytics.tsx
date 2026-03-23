'use client'

import {
  useAdminStats,
  useSystemHealth,
  useSystemHealthHistory,
  usePlatformHistory,
  useHiringMetrics,
} from '@/hooks'
import {
  AreaChart,
  BarChart,
  Bar,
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
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Users,
  Briefcase,
  ClipboardList,
  TrendingUp,
  Cpu,
  HardDrive,
  Activity,
  Zap,
  Clock,
  AlertTriangle,
  CheckCircle2,
  UserCheck,
} from 'lucide-react'
import type { AdminStats, SystemHealthHistoryEntry, PlatformSnapshot, HiringMetricsReport } from '@/services/analytics.service'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTimestamp(ts: string): string {
  return new Date(ts).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusColor(status: string): string {
  if (status === 'ok' || status === 'healthy') return 'text-emerald-600'
  if (status === 'degraded') return 'text-amber-500'
  return 'text-red-600'
}

function statusBg(status: string): string {
  if (status === 'ok' || status === 'healthy') return 'bg-emerald-50 border-emerald-100'
  if (status === 'degraded') return 'bg-amber-50 border-amber-100'
  return 'bg-red-50 border-red-100'
}

function statusIcon(status: string) {
  if (status === 'ok' || status === 'healthy') return CheckCircle2
  if (status === 'degraded') return AlertTriangle
  return AlertTriangle
}

// ─── Shared Components ────────────────────────────────────────────────────────

interface MetricCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: React.ElementType
  iconColor: string
  iconBg: string
  loading?: boolean
}

function MetricCard({ title, value, subtitle, icon: Icon, iconColor, iconBg, loading }: MetricCardProps) {
  if (loading) {
    return (
      <Card className="overflow-hidden">
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <Skeleton className="h-12 w-12 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-7 w-20" />
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
      <CardContent className="p-6">
        <div className="flex items-center gap-4">
          <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${iconBg}`}>
            <Icon className={`h-6 w-6 ${iconColor}`} />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold text-foreground">
              {typeof value === 'number' ? value.toLocaleString() : value}
            </p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

interface HealthServiceCardProps {
  name: string
  status: string
  loading?: boolean
}

function HealthServiceCard({ name, status, loading }: HealthServiceCardProps) {
  if (loading) {
    return (
      <Card className="overflow-hidden">
        <CardContent className="flex items-center gap-3 p-4">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <div className="space-y-1">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-12" />
          </div>
        </CardContent>
      </Card>
    )
  }

  const Icon = statusIcon(status)

  return (
    <Card className={`overflow-hidden border ${statusBg(status)}`}>
      <CardContent className="flex items-center gap-3 p-4">
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${statusBg(status)}`}>
          <Icon className={`h-4 w-4 ${statusColor(status)}`} />
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">{name}</p>
          <p className={`text-sm font-bold capitalize ${statusColor(status)}`}>{status}</p>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────

function OverviewTab() {
  const statsQuery = useAdminStats()
  const platformQuery = usePlatformHistory({ days: 30 })

  const stats = statsQuery.data as AdminStats | undefined
  const platform = (platformQuery.data ?? []) as PlatformSnapshot[]

  const chartData = platform.map((snap) => ({
    date: new Date(snap.snapshot_date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }),
    users: snap.total_candidates + snap.total_recruiters,
    jobs: snap.total_jobs,
    applications: snap.total_applications,
  }))

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Users"
          value={stats?.total_users ?? 0}
          icon={Users}
          iconColor="text-blue-600"
          iconBg="bg-blue-50"
          loading={statsQuery.isLoading}
        />
        <MetricCard
          title="Active Jobs"
          value={stats?.active_jobs ?? 0}
          icon={Briefcase}
          iconColor="text-violet-600"
          iconBg="bg-violet-50"
          loading={statsQuery.isLoading}
        />
        <MetricCard
          title="Total Applications"
          value={stats?.total_applications ?? 0}
          icon={ClipboardList}
          iconColor="text-amber-600"
          iconBg="bg-amber-50"
          loading={statsQuery.isLoading}
        />
        <MetricCard
          title="Hired This Month"
          value={stats?.hired_this_month ?? 0}
          icon={TrendingUp}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-50"
          loading={statsQuery.isLoading}
        />
      </div>

      {/* Platform Area Chart */}
      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Platform Growth — Last 30 Days</CardTitle>
          <CardDescription className="text-xs">
            Cumulative users, job postings, and applications
          </CardDescription>
        </CardHeader>
        <CardContent>
          {platformQuery.isLoading ? (
            <Skeleton className="h-72 w-full rounded-lg" />
          ) : chartData.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">
              No platform history data available.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={288}>
              <AreaChart data={chartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="aGradUsers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="aGradJobs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="aGradApps" x1="0" y1="0" x2="0" y2="1">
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
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                <Area
                  type="monotone"
                  dataKey="users"
                  name="Users"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fill="url(#aGradUsers)"
                />
                <Area
                  type="monotone"
                  dataKey="jobs"
                  name="Jobs"
                  stroke="#8b5cf6"
                  strokeWidth={2}
                  fill="url(#aGradJobs)"
                />
                <Area
                  type="monotone"
                  dataKey="applications"
                  name="Applications"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#aGradApps)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ─── System Health Tab ────────────────────────────────────────────────────────

function SystemHealthTab() {
  const healthQuery = useSystemHealth()
  const historyQuery = useSystemHealthHistory({ limit: 20 })

  const health = healthQuery.data
  const history = (historyQuery.data ?? []) as SystemHealthHistoryEntry[]

  // Build chart data from history. Since the API returns status strings we map them
  // to numeric representation for charting.
  const statusToNum = (s: string) => (s === 'ok' ? 1 : s === 'degraded' ? 0.5 : 0)

  const historyChartData = [...history].reverse().map((entry) => ({
    time: formatTimestamp(entry.created_at),
    database: statusToNum(entry.database),
    redis: statusToNum(entry.redis),
    celery: statusToNum(entry.celery),
    supabase: statusToNum(entry.supabase),
  }))

  return (
    <div className="space-y-6">
      {/* Service Status Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <HealthServiceCard name="Database" status={health?.database ?? '—'} loading={healthQuery.isLoading} />
        <HealthServiceCard name="Redis Cache" status={health?.redis ?? '—'} loading={healthQuery.isLoading} />
        <HealthServiceCard name="Celery Workers" status={health?.celery ?? '—'} loading={healthQuery.isLoading} />
        <HealthServiceCard name="Supabase" status={health?.supabase ?? '—'} loading={healthQuery.isLoading} />
      </div>

      {/* History Chart */}
      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Service Health History</CardTitle>
          <CardDescription className="text-xs">
            1.0 = ok, 0.5 = degraded, 0 = down — last 20 snapshots
          </CardDescription>
        </CardHeader>
        <CardContent>
          {historyQuery.isLoading ? (
            <Skeleton className="h-64 w-full rounded-lg" />
          ) : historyChartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              No health history data available.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={256}>
              <AreaChart data={historyChartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="hGradDb" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="hGradRedis" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="hGradCelery" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="hGradSupa" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                  tickLine={false}
                  axisLine={false}
                  dy={6}
                  interval="preserveStartEnd"
                />
                <YAxis
                  domain={[0, 1]}
                  ticks={[0, 0.5, 1]}
                  tickFormatter={(v) => (v === 1 ? 'OK' : v === 0.5 ? 'Deg' : 'Down')}
                  tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                  tickLine={false}
                  axisLine={false}
                  dx={-4}
                />
                <Tooltip
                  contentStyle={{
                    background: 'hsl(var(--background))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: 11,
                  }}
                  formatter={(v: number) => [v === 1 ? 'OK' : v === 0.5 ? 'Degraded' : 'Down']}
                />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                <Area type="step" dataKey="database" name="Database" stroke="#6366f1" strokeWidth={1.5} fill="url(#hGradDb)" />
                <Area type="step" dataKey="redis" name="Redis" stroke="#f59e0b" strokeWidth={1.5} fill="url(#hGradRedis)" />
                <Area type="step" dataKey="celery" name="Celery" stroke="#10b981" strokeWidth={1.5} fill="url(#hGradCelery)" />
                <Area type="step" dataKey="supabase" name="Supabase" stroke="#3b82f6" strokeWidth={1.5} fill="url(#hGradSupa)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Recent Health Table */}
      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Recent Health Snapshots</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  {['Timestamp', 'Database', 'Redis', 'Celery', 'Supabase', 'Overall'].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {historyQuery.isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b last:border-0">
                      {Array.from({ length: 6 }).map((_, j) => (
                        <td key={j} className="px-4 py-3">
                          <Skeleton className="h-4 w-full" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                      No health history available.
                    </td>
                  </tr>
                ) : (
                  history.slice(0, 10).map((entry) => (
                    <tr key={entry.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {formatTimestamp(entry.created_at)}
                      </td>
                      {(['database', 'redis', 'celery', 'supabase'] as const).map((svc) => (
                        <td key={svc} className="px-4 py-3">
                          <span className={`text-xs font-medium capitalize ${statusColor(entry[svc])}`}>
                            {entry[svc]}
                          </span>
                        </td>
                      ))}
                      <td className="px-4 py-3">
                        <Badge
                          variant="outline"
                          className={`text-xs capitalize ${statusColor(entry.status)}`}
                        >
                          {entry.status}
                        </Badge>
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
  )
}

// ─── Hiring Metrics Tab ───────────────────────────────────────────────────────

function HiringMetricsTab() {
  const metricsQuery = useHiringMetrics(6)
  const metrics = metricsQuery.data as HiringMetricsReport | undefined

  const barData = (metrics?.by_month ?? []).map((m) => ({
    month: m.month,
    hired: m.hired,
    avg_days: m.avg_days,
  }))

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Hired"
          value={metrics?.total_hired ?? 0}
          subtitle="Last 6 months"
          icon={UserCheck}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-50"
          loading={metricsQuery.isLoading}
        />
        <MetricCard
          title="Avg. Time to Hire"
          value={metrics ? `${metrics.avg_time_to_hire_days.toFixed(1)} days` : '—'}
          subtitle="Calendar days"
          icon={Clock}
          iconColor="text-blue-600"
          iconBg="bg-blue-50"
          loading={metricsQuery.isLoading}
        />
        <MetricCard
          title="Offer Acceptance Rate"
          value={metrics ? `${(metrics.offer_acceptance_rate * 100).toFixed(1)}%` : '—'}
          subtitle="Accepted / Offered"
          icon={TrendingUp}
          iconColor="text-violet-600"
          iconBg="bg-violet-50"
          loading={metricsQuery.isLoading}
        />
        <MetricCard
          title="Period"
          value={metrics ? `${metrics.period_months} months` : '—'}
          subtitle="Analysis window"
          icon={Activity}
          iconColor="text-amber-600"
          iconBg="bg-amber-50"
          loading={metricsQuery.isLoading}
        />
      </div>

      {/* Monthly Hires Bar Chart */}
      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Monthly Hires</CardTitle>
          <CardDescription className="text-xs">Number of hires per month over the last 6 months</CardDescription>
        </CardHeader>
        <CardContent>
          {metricsQuery.isLoading ? (
            <Skeleton className="h-64 w-full rounded-lg" />
          ) : barData.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              No monthly hiring data available.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={256}>
              <BarChart data={barData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} vertical={false} />
                <XAxis
                  dataKey="month"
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
                  cursor={{ fill: 'hsl(var(--muted))', opacity: 0.4 }}
                />
                <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                <Bar dataKey="hired" name="Hired" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={48} />
                <Bar dataKey="avg_days" name="Avg Days to Hire" fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Monthly Table */}
      {barData.length > 0 && (
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Monthly Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Month</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Hires</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Avg Days to Hire</th>
                  </tr>
                </thead>
                <tbody>
                  {barData.map((row) => (
                    <tr key={row.month} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium text-foreground">{row.month}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-emerald-500" />
                          {row.hired}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{row.avg_days.toFixed(1)} days</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AdminAnalyticsPage() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Platform Analytics</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Comprehensive insights across users, system health, and hiring performance
        </p>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="mb-2 h-10 rounded-lg bg-muted p-1">
          <TabsTrigger value="overview" className="rounded-md px-4 text-sm font-medium">
            Overview
          </TabsTrigger>
          <TabsTrigger value="system-health" className="rounded-md px-4 text-sm font-medium">
            System Health
          </TabsTrigger>
          <TabsTrigger value="hiring-metrics" className="rounded-md px-4 text-sm font-medium">
            Hiring Metrics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-0">
          <OverviewTab />
        </TabsContent>

        <TabsContent value="system-health" className="mt-0">
          <SystemHealthTab />
        </TabsContent>

        <TabsContent value="hiring-metrics" className="mt-0">
          <HiringMetricsTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
