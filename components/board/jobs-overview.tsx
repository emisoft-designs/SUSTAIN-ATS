'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useFunnelAnalytics, useAdminStats, useRecruitmentFunnel } from '@/hooks'
import { useAdminJobs } from '@/hooks'
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { SectionSpinner, TableSkeleton } from '@/components/ui/spinner'
import { Briefcase, Search, CheckCircle2, Clock, Users } from 'lucide-react'

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } } }

const PIE_COLORS = ['#6366f1', '#8b5cf6', '#a78bfa', '#22c55e', '#f59e0b', '#ef4444']

function statusBadge(status: string) {
  if (status === 'active' || status === 'open') return <Badge className="bg-emerald-100 text-emerald-700 border-0">Active</Badge>
  if (status === 'closed') return <Badge className="bg-muted text-muted-foreground border-0">Closed</Badge>
  if (status === 'draft') return <Badge className="bg-amber-100 text-amber-700 border-0">Draft</Badge>
  return <Badge variant="outline">{status}</Badge>
}

export default function BoardJobsOverviewPage() {
  const [search, setSearch] = useState('')
  const { data: statsData, isLoading: statsLoading } = useAdminStats()
  const { data: funnelData, isLoading: funnelLoading } = useRecruitmentFunnel()
  const { data: jobsData, isLoading: jobsLoading } = useAdminJobs({ search: search || undefined })

  const jobs = (jobsData as any)?.results ?? []

  // Build status breakdown for pie chart
  const statusCounts: Record<string, number> = {}
  jobs.forEach((j: any) => {
    statusCounts[j.status] = (statusCounts[j.status] ?? 0) + 1
  })
  const pieData = Object.entries(statusCounts).map(([name, value]) => ({ name, value }))

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold">Jobs Overview</h1>
        <p className="text-sm text-muted-foreground mt-1">All active job posts, funnel health, and hiring status</p>
      </div>

      <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Jobs', value: statsLoading ? '—' : (statsData?.active_jobs ?? 0), icon: Briefcase, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Total Applications', value: statsLoading ? '—' : (statsData?.total_applications ?? 0).toLocaleString(), icon: Users, color: 'text-violet-600', bg: 'bg-violet-50' },
          { label: 'Hired This Month', value: statsLoading ? '—' : (statsData?.hired_this_month ?? 0), icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Pending Verif.', value: statsLoading ? '—' : (statsData?.pending_verifications ?? 0), icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <motion.div key={label} variants={item}>
            <Card className="border-border/60">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
                    {statsLoading ? <div className="h-8 w-20 rounded bg-muted animate-pulse" /> : <p className="text-3xl font-bold">{value}</p>}
                  </div>
                  <div className={`p-2.5 rounded-xl ${bg}`}><Icon className={`w-5 h-5 ${color}`} /></div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Funnel */}
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Recruitment Funnel</CardTitle>
            <CardDescription>Applicants at each pipeline stage</CardDescription>
          </CardHeader>
          <CardContent>
            {funnelLoading ? <SectionSpinner message="Loading funnel…" /> : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  layout="vertical"
                  data={Object.entries(funnelData?.by_stage ?? {}).map(([stage, count]) => ({ stage, count }))}
                  margin={{ top: 0, right: 16, left: 60, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="stage" type="category" tick={{ fontSize: 10 }} tickFormatter={(s) => s.replace(/_/g, ' ')} />
                  <Tooltip />
                  <Bar dataKey="count" name="Applicants" fill="var(--primary)" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Status pie */}
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Jobs by Status</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-center">
            {jobsLoading ? <SectionSpinner message="Loading…" /> : (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={({ name, value }) => `${name} (${value})`} labelLine={false}>
                    {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Jobs table */}
      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="text-sm font-semibold">All Job Posts</CardTitle>
              <CardDescription>Browse and search across all job listings</CardDescription>
            </div>
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Search jobs…"
                className="pl-8 h-8 text-sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="text-left px-4 py-2.5 font-medium">Job Title</th>
                  <th className="text-left px-4 py-2.5 font-medium">Department</th>
                  <th className="text-left px-4 py-2.5 font-medium">Location</th>
                  <th className="text-center px-4 py-2.5 font-medium">Applications</th>
                  <th className="text-left px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {jobsLoading ? (
                  <TableSkeleton rows={6} widths={['w-40', 'w-24', 'w-24', 'w-16', 'w-16']} />
                ) : jobs.length === 0 ? (
                  <tr><td colSpan={5} className="py-10 text-center text-sm text-muted-foreground">No jobs found.</td></tr>
                ) : (
                  jobs.map((job: any) => (
                    <tr key={job.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium">{job.title}</td>
                      <td className="px-4 py-3 text-muted-foreground">{job.department ?? '—'}</td>
                      <td className="px-4 py-3 text-muted-foreground">{job.location ?? '—'}</td>
                      <td className="px-4 py-3 text-center">{job.application_count ?? 0}</td>
                      <td className="px-4 py-3">{statusBadge(job.status)}</td>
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
