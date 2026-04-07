'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useHiringMetrics, useHiringMetricsSnapshots } from '@/hooks'
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SectionSpinner } from '@/components/ui/spinner'
import { Clock, TrendingUp, CheckCircle2, Target } from 'lucide-react'

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.07 } },
}
const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
}

function KpiCard({
  label, value, sub, icon: Icon, color, bg, loading,
}: { label: string; value: string; sub?: string; icon: React.ElementType; color: string; bg: string; loading?: boolean }) {
  return (
    <motion.div variants={item}>
      <Card className="border-border/60">
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
              {loading ? <div className="h-8 w-24 rounded bg-muted animate-pulse" /> : <p className="text-3xl font-bold">{value}</p>}
              {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
            </div>
            <div className={`p-2.5 rounded-xl ${bg}`}><Icon className={`w-5 h-5 ${color}`} /></div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

export default function BoardHiringMetricsPage() {
  const [months, setMonths] = useState(6)
  const { data, isLoading } = useHiringMetrics(months)

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Hiring Metrics</h1>
          <p className="text-sm text-muted-foreground mt-1">Time-to-hire, acceptance rates, and pipeline conversion</p>
        </div>
        <Select value={String(months)} onValueChange={(v) => setMonths(Number(v))}>
          <SelectTrigger className="w-36 self-start sm:self-auto">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="3">Last 3 months</SelectItem>
            <SelectItem value="6">Last 6 months</SelectItem>
            <SelectItem value="12">Last 12 months</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Avg. Time to Hire" value={`${data?.avg_time_to_hire_days ?? 0}d`} sub="Days from apply to offer" icon={Clock} color="text-amber-600" bg="bg-amber-50" loading={isLoading} />
        <KpiCard label="Offer Acceptance" value={`${(data?.offer_acceptance_rate ?? 0).toFixed(1)}%`} sub="Accepted vs issued" icon={CheckCircle2} color="text-emerald-600" bg="bg-emerald-50" loading={isLoading} />
        <KpiCard label="Total Hired" value={String(data?.total_hired ?? 0)} sub={`Last ${months} months`} icon={Target} color="text-blue-600" bg="bg-blue-50" loading={isLoading} />
        <KpiCard label="Pipeline Rate" value={data ? `${((data.total_hired / Math.max(1, data.total_hired * 5)) * 100).toFixed(0)}%` : '—'} sub="Applicants → hired" icon={TrendingUp} color="text-violet-600" bg="bg-violet-50" loading={isLoading} />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Monthly Hires</CardTitle>
            <CardDescription>Hired per month over the period</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? <SectionSpinner message="Loading chart…" /> : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={data?.by_month ?? []} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="hired" name="Hired" fill="var(--primary)" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Avg. Days to Hire</CardTitle>
            <CardDescription>Trend over time</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? <SectionSpinner message="Loading chart…" /> : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={data?.by_month ?? []} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="avg_days" name="Avg Days" stroke="var(--primary)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pipeline conversion */}
      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Pipeline Conversion by Stage</CardTitle>
          <CardDescription>Percentage of candidates advancing through each stage</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? <SectionSpinner message="Loading…" /> : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart
                layout="vertical"
                data={(data as any)?.pipeline_conversion ?? []}
                margin={{ top: 0, right: 16, left: 60, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" unit="%" tick={{ fontSize: 11 }} domain={[0, 100]} />
                <YAxis dataKey="stage" type="category" tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => `${v.toFixed(1)}%`} />
                <Bar dataKey="rate" name="Conversion Rate" fill="var(--primary)" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
