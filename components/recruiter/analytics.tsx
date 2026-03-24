'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  TrendingUp, Target, Clock, BarChart3, RefreshCw,
  CheckCircle, Users, ArrowUpRight,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, Cell, Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { StatCard } from '@/components/shared/stat-card'
import { StageDot } from '@/components/shared/stage-badge'
import { useRecruiterDashboard, useHiringMetrics, useRecruitmentFunnel, useApplications } from '@/hooks'

// ── Color palette ──────────────────────────────────────────────────────────────
const BRAND_GRADIENT = ['#6366f1', '#8b5cf6', '#a78bfa']
const STAGE_COLORS: Record<string, string> = {
  applied:     '#94a3b8',
  screening:   '#60a5fa',
  background:  '#a78bfa',
  assessment:  '#f59e0b',
  video_intro: '#fb923c',
  interview:   '#34d399',
  offer:       '#10b981',
  hired:       '#059669',
  rejected:    '#f87171',
}

const PIPELINE_STAGES = [
  'applied', 'screening', 'background', 'assessment',
  'video_intro', 'interview', 'offer', 'hired', 'rejected',
]

// ── Custom Area Tooltip ────────────────────────────────────────────────────────
function AreaTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-background border rounded-lg shadow-md px-3 py-2 text-xs space-y-1">
      <p className="font-medium text-foreground">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
          <span className="text-muted-foreground capitalize">{p.name}:</span>
          <span className="font-medium">{p.value}</span>
        </div>
      ))}
    </div>
  )
}

// ── Funnel Bar ─────────────────────────────────────────────────────────────────
function FunnelBar({ stage, count, max }: { stage: string; count: number; max: number }) {
  const pct   = max > 0 ? Math.round((count / max) * 100) : 0
  const color = STAGE_COLORS[stage] ?? '#94a3b8'
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-muted-foreground w-20 shrink-0 capitalize text-right">
        {stage.replace('_', ' ')}
      </span>
      <div className="flex-1 bg-muted rounded-full h-5 relative overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: color }} />
        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-medium text-foreground">
          {count}
        </span>
      </div>
      <span className="text-xs text-muted-foreground w-8 text-right">{pct}%</span>
    </div>
  )
}

const FUNNEL_ORDER = ['applied', 'screening', 'background', 'assessment', 'video_intro', 'interview', 'offer', 'hired']

// ── Main Analytics Page ────────────────────────────────────────────────────────
export default function RecruiterAnalyticsPage() {
  const [stageFilter, setStageFilter] = useState('all')

  const { data: dashboard,  isLoading: dashLoading    } = useRecruiterDashboard()
  const { data: metrics,    isLoading: metricsLoading  } = useHiringMetrics(6)
  const { data: funnel,     isLoading: funnelLoading   } = useRecruitmentFunnel()
  const { data: allAppsData, isLoading: appsLoading    } = useApplications({ page_size: 500 } as any)

  const allApps       = (allAppsData as any)?.results ?? []
  const byStage       = dashboard?.by_stage ?? {}
  const funnelByStage = (funnel as any)?.by_stage ?? byStage
  const funnelMax     = Math.max(...FUNNEL_ORDER.map(s => funnelByStage[s] ?? 0), 1)

  const monthlyData      = metrics?.by_month ?? []
  const conversionData   = (metrics as any)?.pipeline_conversion ?? []
  const timeToHireTrend  = (metrics as any)?.time_to_hire_trend ?? []

  // Stage counts from real application data for the interactive grid
  const stageCounts = PIPELINE_STAGES.reduce((acc, s) => ({
    ...acc, [s]: allApps.filter((a: any) => a.stage === s).length,
  }), {} as Record<string, number>)

  const summaryStats = [
    {
      label: 'Avg Time to Hire', value: String(Math.round(metrics?.avg_time_to_hire_days ?? 0)),
      suffix: ' days', change: 'From application to offer', trend: 'neutral' as const,
      icon: Clock, colorClass: 'text-blue-600', bgClass: 'bg-blue-50 dark:bg-blue-950',
    },
    {
      label: 'Offer Acceptance', value: String(Math.round((metrics?.offer_acceptance_rate ?? 0) * 100)),
      suffix: '%', change: 'Candidates accepting offers', trend: 'up' as const,
      icon: CheckCircle, colorClass: 'text-emerald-600', bgClass: 'bg-emerald-50 dark:bg-emerald-950',
    },
    {
      label: 'Interview → Offer', value: String(Math.round(((metrics as any)?.interview_to_offer_rate ?? 0) * 100)),
      suffix: '%', change: 'Conversion rate', trend: 'up' as const,
      icon: Target, colorClass: 'text-violet-600', bgClass: 'bg-violet-50 dark:bg-violet-950',
    },
    {
      label: 'Total Applicants', value: String(dashboard?.total_applicants ?? 0),
      change: 'All time across all jobs', trend: 'up' as const,
      icon: Users, colorClass: 'text-amber-600', bgClass: 'bg-amber-50 dark:bg-amber-950',
    },
  ]

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Analytics</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Hiring performance metrics and pipeline insights
          {(dashLoading || metricsLoading) && <RefreshCw className="w-3 h-3 inline ml-1.5 animate-spin" />}
        </p>
      </motion.div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
            <StatCard {...s} loading={dashLoading || metricsLoading} />
          </motion.div>
        ))}
      </div>

      {/* Row 1: Monthly Hires + Interactive Stage Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Monthly Hires Area Chart — 2/3 width */}
        <motion.div className="lg:col-span-2" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />Monthly Hires vs Target
              </CardTitle>
              <CardDescription>Last 6 months hiring performance</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {metricsLoading ? (
                <Skeleton className="h-52 w-full rounded-lg" />
              ) : monthlyData.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-sm text-muted-foreground">No data available</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={monthlyData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="hiredGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0}   />
                      </linearGradient>
                      <linearGradient id="targetGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#10b981" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}    />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip content={<AreaTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    <Area type="monotone" dataKey="hired"  stroke="#6366f1" fill="url(#hiredGradient)"  strokeWidth={2} dot={{ r: 3 }} />
                    <Area type="monotone" dataKey="target" stroke="#10b981" fill="url(#targetGradient)" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Stage Distribution — interactive clickable grid (1/3 width) */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
          <Card className="h-full">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />Pipeline Snapshot
              </CardTitle>
              <CardDescription>Candidates at each stage</CardDescription>
            </CardHeader>
            <CardContent>
              {appsLoading ? (
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => setStageFilter('all')}
                    className={`p-2 rounded-xl border text-center transition-all ${stageFilter === 'all' ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground/30'}`}
                  >
                    <p className="text-lg font-bold leading-tight" style={{ fontFamily: 'Syne, sans-serif' }}>{allApps.length}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">All</p>
                  </button>
                  {PIPELINE_STAGES.filter(s => s !== 'rejected').map(stage => (
                    <button
                      key={stage}
                      onClick={() => setStageFilter(stageFilter === stage ? 'all' : stage)}
                      className={`p-2 rounded-xl border text-center transition-all ${stageFilter === stage ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground/30'}`}
                    >
                      <div className="flex items-center justify-center gap-1 mb-0.5">
                        <StageDot stage={stage} />
                        <p className="text-lg font-bold leading-tight" style={{ fontFamily: 'Syne, sans-serif' }}>
                          {stageCounts[stage] ?? 0}
                        </p>
                      </div>
                      <p className="text-[10px] text-muted-foreground capitalize leading-tight">{stage.replace('_', ' ')}</p>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Row 2: Recruitment Funnel + Time to Hire Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Recruitment Funnel — horizontal bars with conversion % */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />Recruitment Funnel
              </CardTitle>
              <CardDescription>Drop-off at each pipeline stage</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {funnelLoading || dashLoading ? (
                <div className="space-y-2">{[1,2,3,4,5].map(i => <Skeleton key={i} className="h-6 w-full" />)}</div>
              ) : (
                FUNNEL_ORDER.map(stage => (
                  <FunnelBar key={stage} stage={stage} count={funnelByStage[stage] ?? 0} max={funnelMax} />
                ))
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Time to Hire Trend */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary" />Time to Hire Trend
              </CardTitle>
              <CardDescription>Average days from application to offer</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {metricsLoading ? (
                <Skeleton className="h-52 w-full rounded-lg" />
              ) : timeToHireTrend.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-sm text-muted-foreground">No data available</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={timeToHireTrend} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} unit="d" />
                    <Tooltip formatter={(v: number) => [`${v} days`, 'Time to Hire']} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                    <Bar dataKey="days" radius={[4, 4, 0, 0]}>
                      {timeToHireTrend.map((_: any, i: number) => (
                        <Cell key={i} fill={BRAND_GRADIENT[i % BRAND_GRADIENT.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Stage Conversion Rates Table */}
      {conversionData.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ArrowUpRight className="w-4 h-4 text-primary" />Stage Conversion Rates
              </CardTitle>
              <CardDescription>How candidates move through each stage</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="py-2 text-left text-xs font-medium text-muted-foreground">Stage</th>
                      <th className="py-2 text-right text-xs font-medium text-muted-foreground">Candidates</th>
                      <th className="py-2 text-right text-xs font-medium text-muted-foreground">Conversion</th>
                      <th className="py-2 pl-4 text-left text-xs font-medium text-muted-foreground hidden sm:table-cell">Progress</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conversionData.map((row: any) => (
                      <tr key={row.stage} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-2.5 capitalize font-medium">{row.stage?.replace('_', ' ')}</td>
                        <td className="py-2.5 text-right text-muted-foreground">{row.count}</td>
                        <td className="py-2.5 text-right">
                          <Badge variant="outline" className="text-xs">{Math.round((row.rate ?? 0) * 100)}%</Badge>
                        </td>
                        <td className="py-2.5 pl-4 hidden sm:table-cell">
                          <div className="w-32 bg-muted rounded-full h-1.5">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round((row.rate ?? 0) * 100)}%` }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </main>
  )
}
