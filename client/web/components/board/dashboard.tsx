'use client'

import { motion } from 'framer-motion'
import {
  useAdminStats,
  useHiringMetrics,
  useWorkforceInsights,
  useRecruitmentFunnel,
} from '@/hooks'
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { SectionSpinner } from '@/components/ui/spinner'
import {
  Users, Briefcase, TrendingUp, UserCheck,
  Target, Clock, CheckCircle2, BarChart3,
} from 'lucide-react'

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.07 } },
}
const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
}

interface StatCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: React.ElementType
  color: string
  bg: string
  loading?: boolean
}

function StatCard({ title, value, subtitle, icon: Icon, color, bg, loading }: StatCardProps) {
  return (
    <motion.div variants={item}>
      <Card className="overflow-hidden border-border/60">
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{title}</p>
              {loading ? (
                <div className="h-8 w-20 rounded bg-muted animate-pulse" />
              ) : (
                <p className="text-3xl font-bold text-foreground">{value}</p>
              )}
              {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
            </div>
            <div className={`p-2.5 rounded-xl ${bg}`}>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

export default function BoardDashboardPage() {
  const { data: stats, isLoading: statsLoading } = useAdminStats()
  const { data: hiring, isLoading: hiringLoading } = useHiringMetrics(6)
  const { data: workforce, isLoading: workforceLoading } = useWorkforceInsights()
  const { data: funnel, isLoading: funnelLoading } = useRecruitmentFunnel()

  const isLoading = statsLoading || hiringLoading

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Board Overview</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Executive summary of recruitment performance and workforce health
        </p>
      </div>

      {/* KPI Cards */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <StatCard
          title="Total Employees"
          value={workforceLoading ? '—' : (workforce?.total_employees ?? 0).toLocaleString()}
          icon={Users}
          color="text-blue-600"
          bg="bg-blue-50"
          loading={workforceLoading}
        />
        <StatCard
          title="Active Jobs"
          value={isLoading ? '—' : (stats?.active_jobs ?? 0)}
          subtitle="Open positions"
          icon={Briefcase}
          color="text-emerald-600"
          bg="bg-emerald-50"
          loading={statsLoading}
        />
        <StatCard
          title="Hired This Month"
          value={isLoading ? '—' : (stats?.hired_this_month ?? 0)}
          subtitle="New hires"
          icon={UserCheck}
          color="text-violet-600"
          bg="bg-violet-50"
          loading={statsLoading}
        />
        <StatCard
          title="Avg. Time to Hire"
          value={hiringLoading ? '—' : `${hiring?.avg_time_to_hire_days ?? 0}d`}
          subtitle="Days from apply to offer"
          icon={Clock}
          color="text-amber-600"
          bg="bg-amber-50"
          loading={hiringLoading}
        />
      </motion.div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly hires trend */}
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Monthly Hires vs Target</CardTitle>
            <CardDescription>Last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            {hiringLoading ? (
              <SectionSpinner message="Loading chart…" />
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={hiring?.by_month ?? []} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="hired" name="Hired" fill="var(--primary)" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Pipeline funnel */}
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Recruitment Pipeline</CardTitle>
            <CardDescription>Applicants by stage</CardDescription>
          </CardHeader>
          <CardContent>
            {funnelLoading ? (
              <SectionSpinner message="Loading funnel…" />
            ) : (
              <div className="space-y-2 pt-1">
                {Object.entries(funnel?.by_stage ?? {}).map(([stage, count]) => {
                  const total = funnel?.total ?? 1
                  const pct = Math.round((count / total) * 100)
                  return (
                    <div key={stage} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="capitalize text-muted-foreground">{stage.replace(/_/g, ' ')}</span>
                        <span className="font-semibold text-foreground">{count}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary/80 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Offer acceptance + headcount growth */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Offer Acceptance Rate</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-6">
            {hiringLoading ? (
              <div className="h-20 w-20 rounded-full bg-muted animate-pulse" />
            ) : (
              <>
                <div className="relative flex items-center justify-center h-24 w-24">
                  <svg className="absolute inset-0 -rotate-90" viewBox="0 0 80 80">
                    <circle cx="40" cy="40" r="34" fill="none" stroke="var(--muted)" strokeWidth="8" />
                    <circle
                      cx="40" cy="40" r="34" fill="none"
                      stroke="var(--primary)" strokeWidth="8"
                      strokeDasharray={`${2 * Math.PI * 34 * (hiring?.offer_acceptance_rate ?? 0) / 100} ${2 * Math.PI * 34}`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="text-xl font-bold">{(hiring?.offer_acceptance_rate ?? 0).toFixed(0)}%</span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">Offers accepted</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Headcount by Department</CardTitle>
          </CardHeader>
          <CardContent>
            {workforceLoading ? (
              <SectionSpinner message="Loading…" />
            ) : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart
                  layout="vertical"
                  data={Object.entries(workforce?.by_department ?? {}).slice(0, 6).map(([department, count]) => ({ department, count }))}
                  margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="department" type="category" tick={{ fontSize: 10 }} width={90} />
                  <Tooltip />
                  <Bar dataKey="count" name="Headcount" fill="var(--primary)" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
