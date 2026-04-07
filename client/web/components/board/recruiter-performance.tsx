'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useRecruiterPerformance } from '@/hooks'
import {
  BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { SectionSpinner, TableSkeleton } from '@/components/ui/spinner'
import { Star, Clock, CheckCircle2, Briefcase } from 'lucide-react'

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } } }

function initials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
}

const CURRENT_YEAR = new Date().getFullYear()
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default function BoardRecruiterPerformancePage() {
  const [year, setYear] = useState(CURRENT_YEAR)
  const [month, setMonth] = useState<number | undefined>(undefined)
  const { data, isLoading } = useRecruiterPerformance(year, month)

  const entries = (data as any)?.results ?? data ?? []

  // Chart data: top 8 by hires
  const chartData = [...entries]
    .sort((a: any, b: any) => b.total_hires - a.total_hires)
    .slice(0, 8)
    .map((e: any) => ({
      name: e.recruiter.full_name.split(' ')[0],
      hires: e.total_hires,
      'Avg Days': Math.round(e.avg_time_to_hire_days),
    }))

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Recruiter Performance</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Individual recruiter metrics: hires, time-to-hire, and acceptance rates
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2].map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={month ? String(month) : 'all'} onValueChange={(v) => setMonth(v === 'all' ? undefined : Number(v))}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All months</SelectItem>
              {MONTHS.map((m, i) => (
                <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Chart */}
      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Hires by Recruiter (Top 8)</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? <SectionSpinner message="Loading chart…" /> : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="hires" name="Total Hires" fill="var(--primary)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Avg Days" name="Avg Days to Hire" fill="#f59e0b" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Leaderboard table */}
      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Recruiter Leaderboard</CardTitle>
          <CardDescription>Ranked by total hires for the selected period</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="text-left px-4 py-2.5 font-medium">#</th>
                  <th className="text-left px-4 py-2.5 font-medium">Recruiter</th>
                  <th className="text-right px-4 py-2.5 font-medium">Total Hires</th>
                  <th className="text-right px-4 py-2.5 font-medium">Avg Days</th>
                  <th className="text-right px-4 py-2.5 font-medium">Acceptance %</th>
                  <th className="text-right px-4 py-2.5 font-medium">Active Jobs</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <TableSkeleton rows={5} widths={['w-6', 'w-36', 'w-16', 'w-16', 'w-20', 'w-16']} />
                ) : entries.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-sm text-muted-foreground">No data for this period.</td></tr>
                ) : (
                  [...entries]
                    .sort((a: any, b: any) => b.total_hires - a.total_hires)
                    .map((e: any, idx: number) => (
                      <tr key={e.recruiter.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 text-muted-foreground">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-7 w-7">
                              <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                                {initials(e.recruiter.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium">{e.recruiter.full_name}</span>
                            {idx === 0 && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">{e.total_hires}</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">{Math.round(e.avg_time_to_hire_days)}d</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">{(e.offer_acceptance_rate * 100).toFixed(1)}%</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">{e.active_jobs}</td>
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
