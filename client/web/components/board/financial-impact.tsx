'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useFinancialImpact, useFinancialPeriods, useCreateFinancialPeriod } from '@/hooks'
import {
  BarChart, Bar, LineChart, Line, ComposedChart,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { SectionSpinner } from '@/components/ui/spinner'
import { DollarSign, TrendingUp, Target, BarChart3, Plus } from 'lucide-react'
import { toast } from 'sonner'

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } } }

function fmt(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`
  return `$${n.toFixed(0)}`
}

export default function BoardFinancialImpactPage() {
  const [months, setMonths] = useState(6)
  const { data, isLoading } = useFinancialImpact(months)
  const { data: periods, isLoading: periodsLoading } = useFinancialPeriods()

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Financial Impact</h1>
          <p className="text-sm text-muted-foreground mt-1">Recruitment cost, ROI, and budget utilisation</p>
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
        {[
          { label: 'Total Cost', value: isLoading ? '—' : fmt(data?.total_recruitment_cost ?? 0), icon: DollarSign, color: 'text-red-600', bg: 'bg-red-50' },
          { label: 'Cost per Hire', value: isLoading ? '—' : fmt(data?.cost_per_hire ?? 0), icon: Target, color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: 'ROI', value: isLoading ? '—' : `${(data?.roi_percentage ?? 0).toFixed(1)}%`, icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Total Hires', value: isLoading ? '—' : String((data?.by_month ?? []).reduce((s, m) => s + m.hires, 0)), icon: BarChart3, color: 'text-blue-600', bg: 'bg-blue-50' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <motion.div key={label} variants={item}>
            <Card className="border-border/60">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
                    {isLoading ? <div className="h-8 w-24 rounded bg-muted animate-pulse" /> : <p className="text-3xl font-bold">{value}</p>}
                  </div>
                  <div className={`p-2.5 rounded-xl ${bg}`}><Icon className={`w-5 h-5 ${color}`} /></div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Monthly Spend vs Budget</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <SectionSpinner message="Loading chart…" /> : (
              <ResponsiveContainer width="100%" height={240}>
                <ComposedChart data={data?.by_month ?? []} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: number) => fmt(v)} />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="cost" name="Actual Spend" fill="var(--primary)" radius={[3, 3, 0, 0]} />
                  <Line type="monotone" dataKey="hires" name="Hires" stroke="#f59e0b" strokeWidth={2} yAxisId={0} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Cost by Sourcing Channel</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <SectionSpinner message="Loading chart…" /> : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  layout="vertical"
                  data={[] as { channel: string; cost: number; hires: number }[]}
                  margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`} tick={{ fontSize: 10 }} />
                  <YAxis dataKey="channel" type="category" tick={{ fontSize: 10 }} width={80} />
                  <Tooltip formatter={(v: number) => fmt(v)} />
                  <Bar dataKey="cost" name="Cost" fill="#f59e0b" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Financial periods table */}
      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Financial Periods</CardTitle>
          <CardDescription>Planned spend and headcount targets per period</CardDescription>
        </CardHeader>
        <CardContent>
          {periodsLoading ? <SectionSpinner message="Loading periods…" /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-xs text-muted-foreground">
                    <th className="text-left py-2 pr-4 font-medium">Period</th>
                    <th className="text-right py-2 pr-4 font-medium">Total Spend</th>
                    <th className="text-right py-2 pr-4 font-medium">Headcount Target</th>
                    <th className="text-left py-2 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {((periods as any)?.results ?? periods ?? []).map((p: any) => (
                    <tr key={p.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="py-2.5 pr-4 font-medium">{p.period}</td>
                      <td className="py-2.5 pr-4 text-right">{fmt(p.total_spend)}</td>
                      <td className="py-2.5 pr-4 text-right">{p.headcount_target ?? '—'}</td>
                      <td className="py-2.5 text-muted-foreground">{p.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!((periods as any)?.results ?? periods ?? []).length && (
                <p className="py-8 text-center text-sm text-muted-foreground">No financial periods recorded yet.</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
