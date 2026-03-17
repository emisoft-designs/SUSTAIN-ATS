'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { format } from 'date-fns'
import { toast } from 'sonner'
import {
  Users,
  Briefcase,
  UserCheck,
  FileText,
  Clock,
  TrendingUp,
  TrendingDown,
  Building2,
  DollarSign,
  Award,
  BarChart3,
  Globe,
} from 'lucide-react'
import {
  AreaChart,
  BarChart,
  PieChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  Area,
  Bar,
  Pie,
  Cell,
} from 'recharts'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  useAdminStats,
  useHiringMetrics,
  useWorkforceInsights,
  useFinancialImpact,
  useDiversityMetrics,
  useRecruiterPerformance,
} from '@/hooks'

// ── Animation variants ─────────────────────────────────────────────────────────
const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
}
const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

// ── Chart color palette ────────────────────────────────────────────────────────
const COLORS = ['#6366f1', '#8b5cf6', '#a78bfa', '#ec4899', '#f59e0b', '#10b981']

// ── Period filter options ──────────────────────────────────────────────────────
const PERIOD_OPTIONS = [
  { value: '3', label: '3 Months' },
  { value: '6', label: '6 Months' },
  { value: '12', label: '12 Months' },
]

// ── Types ──────────────────────────────────────────────────────────────────────
interface KpiCardProps {
  title: string
  value: string | number
  subtitle: string
  icon: React.ElementType
  iconColor: string
  iconBg: string
  trend: 'up' | 'down' | 'neutral'
  trendLabel: string
  loading?: boolean
  index: number
}

// ── KPI Stat Card ──────────────────────────────────────────────────────────────
function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor,
  iconBg,
  trend,
  trendLabel,
  loading,
  index,
}: KpiCardProps) {
  return (
    <motion.div variants={itemVariants} custom={index}>
      <Card className="relative overflow-hidden border border-border/60 bg-card/80 backdrop-blur-sm hover:shadow-lg hover:border-primary/20 transition-all duration-300">
        <CardContent className="pt-5 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                {title}
              </p>
              {loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-8 w-24" />
                  <Skeleton className="h-3 w-32" />
                </div>
              ) : (
                <>
                  <p
                    className="text-3xl font-bold tracking-tight text-foreground"
                    style={{ fontFamily: 'Syne, sans-serif' }}
                  >
                    {value}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    {trend === 'up' && (
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    )}
                    {trend === 'down' && (
                      <TrendingDown className="w-3.5 h-3.5 text-red-500 shrink-0" />
                    )}
                    <span className="text-xs text-muted-foreground">{trendLabel}</span>
                  </div>
                </>
              )}
            </div>
            <div className={`p-2.5 rounded-xl shrink-0 ${iconBg}`}>
              <Icon className={`w-5 h-5 ${iconColor}`} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground/70 mt-3 truncate">{subtitle}</p>
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ── Chart skeleton ─────────────────────────────────────────────────────────────
function ChartSkeleton({ height = 260 }: { height?: number }) {
  return (
    <div className="w-full space-y-3" style={{ height }}>
      <div className="flex items-end gap-2 h-full px-2 pb-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton
            key={i}
            className="flex-1 rounded-t"
            style={{ height: `${30 + Math.random() * 60}%` }}
          />
        ))}
      </div>
    </div>
  )
}

// ── Recruiter performance table ────────────────────────────────────────────────
function RecruiterRow({
  rank,
  recruiter,
  total_hires,
  avg_time_to_hire_days,
  offer_acceptance_rate,
  active_jobs,
}: {
  rank: number
  recruiter: { id: string; full_name: string }
  total_hires: number
  avg_time_to_hire_days: number
  offer_acceptance_rate: number
  active_jobs: number
}) {
  const initials = recruiter.full_name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const medalColors = ['text-amber-500', 'text-slate-400', 'text-amber-700']

  return (
    <div className="flex items-center gap-3 py-3 border-b last:border-0">
      <div
        className={`text-sm font-bold w-5 text-center shrink-0 ${medalColors[rank - 1] ?? 'text-muted-foreground'}`}
      >
        {rank}
      </div>
      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
        <span className="text-xs font-semibold text-primary">{initials}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{recruiter.full_name}</p>
        <p className="text-xs text-muted-foreground">{active_jobs} active jobs</p>
      </div>
      <div className="text-right shrink-0 space-y-0.5">
        <p className="text-sm font-semibold">{total_hires} hired</p>
        <p className="text-xs text-muted-foreground">
          {Math.round(avg_time_to_hire_days)}d · {Math.round(offer_acceptance_rate * 100)}% accept
        </p>
      </div>
    </div>
  )
}

// ── Custom recharts tooltip ────────────────────────────────────────────────────
function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-medium mb-1.5 text-foreground">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="flex items-center gap-1.5" style={{ color: entry.color }}>
          <span
            className="inline-block w-2 h-2 rounded-full shrink-0"
            style={{ background: entry.color }}
          />
          <span className="text-muted-foreground">{entry.name}:</span>{' '}
          <span className="font-medium text-foreground">{entry.value}</span>
        </p>
      ))}
    </div>
  )
}

// ── Pie chart custom label ─────────────────────────────────────────────────────
function PieLabel({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  percent,
  name,
}: {
  cx: number
  cy: number
  midAngle: number
  innerRadius: number
  outerRadius: number
  percent: number
  name: string
}) {
  const RADIAN = Math.PI / 180
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5
  const x = cx + radius * Math.cos(-midAngle * RADIAN)
  const y = cy + radius * Math.sin(-midAngle * RADIAN)

  if (percent < 0.05) return null

  return (
    <text
      x={x}
      y={y}
      fill="white"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={10}
      fontWeight={600}
    >
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  )
}

// ── Main Dashboard ─────────────────────────────────────────────────────────────
export default function BoardDashboardPage() {
  const [chartPeriod, setChartPeriod] = useState<string>('12')

  const months = parseInt(chartPeriod, 10)

  const { data: adminStats, isLoading: statsLoading, error: statsError } = useAdminStats()
  const {
    data: hiringMetrics,
    isLoading: hiringLoading,
    error: hiringError,
  } = useHiringMetrics(months)
  const {
    data: workforceInsights,
    isLoading: workforceLoading,
    error: workforceError,
  } = useWorkforceInsights()
  const {
    data: financialImpact,
    isLoading: financialLoading,
    error: financialError,
  } = useFinancialImpact(months)
  const {
    data: diversityMetrics,
    isLoading: diversityLoading,
    error: diversityError,
  } = useDiversityMetrics()
  const {
    data: recruiterPerformance,
    isLoading: recruiterLoading,
    error: recruiterError,
  } = useRecruiterPerformance()

  // Surface errors via toast
  React.useEffect(() => {
    if (statsError) toast.error('Failed to load admin stats')
  }, [statsError])
  React.useEffect(() => {
    if (hiringError) toast.error('Failed to load hiring metrics')
  }, [hiringError])
  React.useEffect(() => {
    if (workforceError) toast.error('Failed to load workforce insights')
  }, [workforceError])
  React.useEffect(() => {
    if (financialError) toast.error('Failed to load financial impact data')
  }, [financialError])
  React.useEffect(() => {
    if (diversityError) toast.error('Failed to load diversity metrics')
  }, [diversityError])
  React.useEffect(() => {
    if (recruiterError) toast.error('Failed to load recruiter performance')
  }, [recruiterError])

  // ── Derived data ───────────────────────────────────────────────────────────

  // Department pie data (top 5 + others)
  const departmentPieData = React.useMemo(() => {
    const raw = workforceInsights?.by_department ?? {}
    const sorted = Object.entries(raw).sort(([, a], [, b]) => b - a)
    if (sorted.length <= 5) {
      return sorted.map(([name, value]) => ({ name, value }))
    }
    const top5 = sorted.slice(0, 5)
    const othersTotal = sorted.slice(5).reduce((sum, [, v]) => sum + v, 0)
    return [...top5.map(([name, value]) => ({ name, value })), { name: 'Others', value: othersTotal }]
  }, [workforceInsights])

  // Hiring trend chart data
  const hiringChartData = React.useMemo(
    () =>
      (hiringMetrics?.by_month ?? []).map((m) => ({
        month: m.month,
        Hired: m.hired,
        'Avg Days': Math.round(m.avg_days),
      })),
    [hiringMetrics]
  )

  // Financial chart data
  const financialChartData = React.useMemo(
    () =>
      (financialImpact?.by_month ?? []).map((m) => ({
        month: m.month,
        Cost: m.cost,
        Hires: m.hires,
      })),
    [financialImpact]
  )

  // Top 3 recruiters
  const topRecruiters = React.useMemo(
    () => (Array.isArray(recruiterPerformance) ? recruiterPerformance.slice(0, 3) : []),
    [recruiterPerformance]
  )

  // Diversity representation index (0–1)
  const repIndex = diversityMetrics?.representation_index ?? 0
  const repPct = Math.round(repIndex * 100)

  // ROI formatted
  const roiPct = financialImpact?.roi_percentage ?? 0
  const costPerHire = financialImpact?.cost_per_hire ?? 0

  // KPI cards config
  const kpiCards: Omit<KpiCardProps, 'loading' | 'index'>[] = [
    {
      title: 'Total Employees',
      value: (workforceInsights?.total_employees ?? adminStats?.total_users ?? 0).toLocaleString(),
      subtitle: 'Across all departments',
      icon: Users,
      iconColor: 'text-indigo-600',
      iconBg: 'bg-indigo-50 dark:bg-indigo-950',
      trend: 'up',
      trendLabel: 'Workforce strength',
    },
    {
      title: 'Active Jobs',
      value: (adminStats?.active_jobs ?? 0).toLocaleString(),
      subtitle: 'Open positions across org',
      icon: Briefcase,
      iconColor: 'text-violet-600',
      iconBg: 'bg-violet-50 dark:bg-violet-950',
      trend: 'neutral',
      trendLabel: 'Current openings',
    },
    {
      title: 'Hired This Month',
      value: (adminStats?.hired_this_month ?? 0).toLocaleString(),
      subtitle: 'Successful placements',
      icon: UserCheck,
      iconColor: 'text-emerald-600',
      iconBg: 'bg-emerald-50 dark:bg-emerald-950',
      trend: 'up',
      trendLabel: 'Monthly hiring activity',
    },
    {
      title: 'Total Applications',
      value: (adminStats?.total_applications ?? 0).toLocaleString(),
      subtitle: 'Across all active roles',
      icon: FileText,
      iconColor: 'text-sky-600',
      iconBg: 'bg-sky-50 dark:bg-sky-950',
      trend: 'up',
      trendLabel: 'Pipeline volume',
    },
    {
      title: 'Avg Time to Hire',
      value: `${Math.round(hiringMetrics?.avg_time_to_hire_days ?? 0)}d`,
      subtitle: 'Days from application to offer',
      icon: Clock,
      iconColor: 'text-amber-600',
      iconBg: 'bg-amber-50 dark:bg-amber-950',
      trend: 'down',
      trendLabel: 'Recruitment velocity',
    },
    {
      title: 'ROI',
      value: `${Math.round(roiPct)}%`,
      subtitle: `Cost/hire: $${Math.round(costPerHire).toLocaleString()}`,
      icon: TrendingUp,
      iconColor: 'text-rose-600',
      iconBg: 'bg-rose-50 dark:bg-rose-950',
      trend: 'up',
      trendLabel: 'Recruitment ROI',
    },
  ]

  return (
    <TooltipProvider>
      <main className="flex flex-col gap-6 p-4 md:p-6 max-w-screen-2xl mx-auto w-full">

        {/* ── Header ─────────────────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 p-6 md:p-8 text-white">
            {/* Decorative circles */}
            <div className="pointer-events-none absolute -top-16 -right-16 w-72 h-72 rounded-full bg-indigo-500/10 blur-3xl" />
            <div className="pointer-events-none absolute bottom-0 left-1/3 w-48 h-48 rounded-full bg-violet-500/10 blur-2xl" />

            <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Building2 className="w-5 h-5 text-indigo-300" />
                  <span className="text-sm font-medium text-indigo-200 uppercase tracking-widest">
                    Board Dashboard
                  </span>
                </div>
                <h1
                  className="text-2xl md:text-3xl font-bold text-white"
                  style={{ fontFamily: 'Syne, sans-serif' }}
                >
                  Executive Overview
                </h1>
                <p className="text-sm text-indigo-200 mt-1">
                  {format(new Date(), 'EEEE, MMMM do yyyy')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Badge className="bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs">
                  <Globe className="w-3 h-3 mr-1" />
                  Live Data
                </Badge>
                {adminStats?.pending_verifications ? (
                  <Badge className="bg-amber-500/20 text-amber-200 border-amber-400/30 text-xs">
                    {adminStats.pending_verifications} Pending Verifications
                  </Badge>
                ) : null}
              </div>
            </div>
          </div>
        </motion.div>

        {/* ── KPI Cards ──────────────────────────────────────────────────────── */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4"
        >
          {kpiCards.map((card, i) => (
            <KpiCard
              key={card.title}
              {...card}
              loading={statsLoading || hiringLoading || workforceLoading || financialLoading}
              index={i}
            />
          ))}
        </motion.div>

        {/* ── Charts Row 1: Hiring + Financial ───────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-foreground">Trends & Impact</h2>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Period:</span>
              <Select value={chartPeriod} onValueChange={setChartPeriod}>
                <SelectTrigger className="h-7 text-xs w-[110px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERIOD_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Hiring Trend */}
            <Card className="border-border/60">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-semibold">Hiring Trend</CardTitle>
                    <CardDescription className="text-xs">
                      Monthly hires & avg days to hire
                    </CardDescription>
                  </div>
                  <BarChart3 className="w-4 h-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent>
                {hiringLoading ? (
                  <ChartSkeleton height={260} />
                ) : hiringChartData.length === 0 ? (
                  <div className="h-[260px] flex items-center justify-center text-sm text-muted-foreground">
                    No hiring data available for this period.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={hiringChartData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                      <defs>
                        <linearGradient id="gradHired" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={COLORS[0]} stopOpacity={0.25} />
                          <stop offset="95%" stopColor={COLORS[0]} stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gradDays" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={COLORS[1]} stopOpacity={0.2} />
                          <stop offset="95%" stopColor={COLORS[1]} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Legend
                        wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                        iconType="circle"
                        iconSize={8}
                      />
                      <Area
                        type="monotone"
                        dataKey="Hired"
                        stroke={COLORS[0]}
                        strokeWidth={2}
                        fill="url(#gradHired)"
                        dot={{ r: 2, fill: COLORS[0] }}
                        activeDot={{ r: 4 }}
                      />
                      <Area
                        type="monotone"
                        dataKey="Avg Days"
                        stroke={COLORS[1]}
                        strokeWidth={2}
                        fill="url(#gradDays)"
                        dot={{ r: 2, fill: COLORS[1] }}
                        activeDot={{ r: 4 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Financial Impact */}
            <Card className="border-border/60">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-semibold">Financial Impact</CardTitle>
                    <CardDescription className="text-xs">
                      Recruitment cost vs. hires per month
                    </CardDescription>
                  </div>
                  <DollarSign className="w-4 h-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent>
                {financialLoading ? (
                  <ChartSkeleton height={260} />
                ) : financialChartData.length === 0 ? (
                  <div className="h-[260px] flex items-center justify-center text-sm text-muted-foreground">
                    No financial data available for this period.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={financialChartData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                      <defs>
                        <linearGradient id="gradCost" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={COLORS[3]} stopOpacity={0.25} />
                          <stop offset="95%" stopColor={COLORS[3]} stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gradFinHires" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={COLORS[5]} stopOpacity={0.2} />
                          <stop offset="95%" stopColor={COLORS[5]} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Legend
                        wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                        iconType="circle"
                        iconSize={8}
                      />
                      <Area
                        type="monotone"
                        dataKey="Cost"
                        stroke={COLORS[3]}
                        strokeWidth={2}
                        fill="url(#gradCost)"
                        dot={{ r: 2, fill: COLORS[3] }}
                        activeDot={{ r: 4 }}
                      />
                      <Area
                        type="monotone"
                        dataKey="Hires"
                        stroke={COLORS[5]}
                        strokeWidth={2}
                        fill="url(#gradFinHires)"
                        dot={{ r: 2, fill: COLORS[5] }}
                        activeDot={{ r: 4 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </motion.div>

        {/* ── Bottom Row: Workforce + Recruiters + Diversity ─────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, duration: 0.5 }}
          className="grid grid-cols-1 lg:grid-cols-3 gap-4"
        >
          {/* Workforce Breakdown */}
          <Card className="border-border/60 lg:col-span-1">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Workforce by Department</CardTitle>
              <CardDescription className="text-xs">
                Distribution across top departments
              </CardDescription>
            </CardHeader>
            <CardContent>
              {workforceLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-[180px] w-[180px] rounded-full mx-auto" />
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-4 w-full" />
                    ))}
                  </div>
                </div>
              ) : departmentPieData.length === 0 ? (
                <div className="h-[240px] flex items-center justify-center text-sm text-muted-foreground">
                  No workforce data available.
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={departmentPieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={88}
                        paddingAngle={2}
                        dataKey="value"
                        labelLine={false}
                        label={(props: any) => <PieLabel {...props} />}
                      >
                        {departmentPieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        formatter={(value: number, name: string) => [value, name]}
                        contentStyle={{
                          fontSize: 11,
                          borderRadius: 8,
                          border: '1px solid hsl(var(--border))',
                          background: 'hsl(var(--popover))',
                          color: 'hsl(var(--popover-foreground))',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="mt-2 space-y-1.5">
                    {departmentPieData.map((entry, i) => (
                      <div key={entry.name} className="flex items-center gap-2 text-xs">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ background: COLORS[i % COLORS.length] }}
                        />
                        <span className="flex-1 text-muted-foreground truncate">{entry.name}</span>
                        <span className="font-medium tabular-nums">{entry.value}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Top Recruiters */}
          <Card className="border-border/60 lg:col-span-1">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-semibold">Top Recruiters</CardTitle>
                  <CardDescription className="text-xs">
                    Performance leaders this period
                  </CardDescription>
                </div>
                <Award className="w-4 h-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              {recruiterLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                      <Skeleton className="h-8 w-16" />
                    </div>
                  ))}
                </div>
              ) : topRecruiters.length === 0 ? (
                <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground">
                  No recruiter data available.
                </div>
              ) : (
                <div>
                  {topRecruiters.map((rec, i) => (
                    <RecruiterRow key={rec.recruiter.id} rank={i + 1} {...rec} />
                  ))}
                </div>
              )}

              {!recruiterLoading && topRecruiters.length > 0 && (
                <>
                  <Separator className="my-3" />
                  <div className="grid grid-cols-2 gap-3">
                    <div className="text-center p-2.5 rounded-lg bg-muted/40">
                      <p className="text-xs text-muted-foreground mb-1">Total Hires</p>
                      <p className="text-lg font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                        {hiringMetrics?.total_hired ?? 0}
                      </p>
                    </div>
                    <div className="text-center p-2.5 rounded-lg bg-muted/40">
                      <p className="text-xs text-muted-foreground mb-1">Accept Rate</p>
                      <p className="text-lg font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                        {Math.round((hiringMetrics?.offer_acceptance_rate ?? 0) * 100)}%
                      </p>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Diversity Representation */}
          <Card className="border-border/60 lg:col-span-1">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Diversity & Inclusion</CardTitle>
              <CardDescription className="text-xs">
                Workforce representation index
              </CardDescription>
            </CardHeader>
            <CardContent>
              {diversityLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-32 w-32 rounded-full mx-auto" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ) : (
                <>
                  {/* Large circular indicator */}
                  <div className="flex flex-col items-center py-3">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="relative w-32 h-32 cursor-default">
                            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                              <circle
                                cx="60"
                                cy="60"
                                r="50"
                                fill="none"
                                stroke="hsl(var(--muted))"
                                strokeWidth="10"
                              />
                              <circle
                                cx="60"
                                cy="60"
                                r="50"
                                fill="none"
                                stroke={
                                  repPct >= 75
                                    ? '#10b981'
                                    : repPct >= 50
                                    ? '#6366f1'
                                    : '#f59e0b'
                                }
                                strokeWidth="10"
                                strokeLinecap="round"
                                strokeDasharray={`${(repPct / 100) * 314.16} 314.16`}
                                style={{ transition: 'stroke-dasharray 1s ease' }}
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                              <span
                                className="text-2xl font-bold"
                                style={{ fontFamily: 'Syne, sans-serif' }}
                              >
                                {repPct}%
                              </span>
                              <span className="text-[10px] text-muted-foreground">Index</span>
                            </div>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Representation Index: {repPct}% (scale 0–100)</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>

                    <div className="mt-2 text-center">
                      <Badge
                        className={
                          repPct >= 75
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : repPct >= 50
                            ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                            : 'bg-amber-100 text-amber-800 border-amber-200'
                        }
                        variant="outline"
                      >
                        {repPct >= 75 ? 'Strong' : repPct >= 50 ? 'Developing' : 'Needs Attention'}
                      </Badge>
                      <p className="text-xs text-muted-foreground mt-2">
                        Based on pipeline diversity data
                      </p>
                    </div>
                  </div>

                  {/* Pipeline diversity breakdown */}
                  {diversityMetrics?.pipeline_diversity &&
                    Object.keys(diversityMetrics.pipeline_diversity).length > 0 && (
                      <>
                        <Separator className="my-3" />
                        <ScrollArea className="h-[100px]">
                          <div className="space-y-2 pr-2">
                            {Object.entries(diversityMetrics.pipeline_diversity)
                              .slice(0, 4)
                              .map(([category, breakdown]) => {
                                const total = Object.values(breakdown).reduce(
                                  (s, v) => s + (v as number),
                                  0
                                )
                                return (
                                  <div key={category}>
                                    <div className="flex justify-between text-xs mb-1">
                                      <span className="text-muted-foreground capitalize">
                                        {category.replace(/_/g, ' ')}
                                      </span>
                                      <span className="font-medium">{total}</span>
                                    </div>
                                    <div className="flex h-1.5 rounded-full overflow-hidden bg-muted">
                                      {Object.entries(breakdown).map(([, v], ci) => {
                                        const pct = total > 0 ? ((v as number) / total) * 100 : 0
                                        return (
                                          <div
                                            key={ci}
                                            style={{
                                              width: `${pct}%`,
                                              background: COLORS[ci % COLORS.length],
                                            }}
                                          />
                                        )
                                      })}
                                    </div>
                                  </div>
                                )
                              })}
                          </div>
                        </ScrollArea>
                      </>
                    )}
                </>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* ── Workforce Tabs: Level + Location ───────────────────────────────── */}
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.5 }}
          >
            <Card className="border-border/60">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Workforce Composition</CardTitle>
                <CardDescription className="text-xs">
                  Breakdown by seniority level and location
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="level">
                  <TabsList className="mb-4">
                    <TabsTrigger value="level" className="text-xs">By Level</TabsTrigger>
                    <TabsTrigger value="location" className="text-xs">By Location</TabsTrigger>
                  </TabsList>

                  <TabsContent value="level">
                    {workforceLoading ? (
                      <ChartSkeleton height={200} />
                    ) : (
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart
                          data={Object.entries(workforceInsights?.by_level ?? {}).map(
                            ([name, value]) => ({ name, value })
                          )}
                          margin={{ top: 4, right: 4, bottom: 4, left: -20 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="hsl(var(--border))"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <RechartsTooltip
                            contentStyle={{
                              fontSize: 11,
                              borderRadius: 8,
                              border: '1px solid hsl(var(--border))',
                              background: 'hsl(var(--popover))',
                              color: 'hsl(var(--popover-foreground))',
                            }}
                          />
                          <Bar dataKey="value" name="Employees" radius={[4, 4, 0, 0]}>
                            {Object.keys(workforceInsights?.by_level ?? {}).map((_, i) => (
                              <Cell key={`cell-level-${i}`} fill={COLORS[i % COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </TabsContent>

                  <TabsContent value="location">
                    {workforceLoading ? (
                      <ChartSkeleton height={200} />
                    ) : (
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart
                          data={Object.entries(workforceInsights?.by_location ?? {})
                            .sort(([, a], [, b]) => b - a)
                            .slice(0, 8)
                            .map(([name, value]) => ({ name, value }))}
                          margin={{ top: 4, right: 4, bottom: 4, left: -20 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="hsl(var(--border))"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <RechartsTooltip
                            contentStyle={{
                              fontSize: 11,
                              borderRadius: 8,
                              border: '1px solid hsl(var(--border))',
                              background: 'hsl(var(--popover))',
                              color: 'hsl(var(--popover-foreground))',
                            }}
                          />
                          <Bar dataKey="value" name="Employees" radius={[4, 4, 0, 0]}>
                            {Object.keys(workforceInsights?.by_location ?? {})
                              .slice(0, 8)
                              .map((_, i) => (
                                <Cell key={`cell-loc-${i}`} fill={COLORS[i % COLORS.length]} />
                              ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </motion.div>
        </AnimatePresence>

      </main>
    </TooltipProvider>
  )
}
