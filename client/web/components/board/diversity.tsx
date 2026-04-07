'use client'

import { motion } from 'framer-motion'
import { useDiversityMetrics } from '@/hooks'
import {
  BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { SectionSpinner } from '@/components/ui/spinner'
import { Globe, Users, TrendingUp, BarChart3 } from 'lucide-react'

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } } }

const STAGE_COLORS = ['#6366f1', '#8b5cf6', '#a78bfa', '#c4b5fd', '#ddd6fe']

export default function BoardDiversityPage() {
  const { data, isLoading } = useDiversityMetrics()

  // DiversityReport has pipeline_diversity: Record<stage, Record<category, count>>
  // Convert to array for stacked bar chart
  const pipelineData = Object.entries(data?.pipeline_diversity ?? {}).map(([stage, counts]) => ({
    stage: stage.replace(/_/g, ' '),
    ...counts,
  }))

  const categories = pipelineData[0]
    ? Object.keys(pipelineData[0]).filter((k) => k !== 'stage')
    : []

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold">Diversity & Inclusion</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Pipeline diversity, sourcing channels, and application trends
        </p>
      </div>

      {/* Representation index */}
      <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div variants={item}>
          <Card className="border-border/60 md:col-span-1">
            <CardContent className="p-5 flex flex-col items-center justify-center gap-3 min-h-[140px]">
              <div className="relative flex items-center justify-center h-24 w-24">
                <svg className="absolute inset-0 -rotate-90" viewBox="0 0 80 80">
                  <circle cx="40" cy="40" r="34" fill="none" stroke="var(--muted)" strokeWidth="8" />
                  <circle
                    cx="40" cy="40" r="34" fill="none"
                    stroke="#6366f1" strokeWidth="8"
                    strokeDasharray={`${2 * Math.PI * 34 * Math.min((data?.representation_index ?? 0), 1)} ${2 * Math.PI * 34}`}
                    strokeLinecap="round"
                  />
                </svg>
                {isLoading
                  ? <div className="h-6 w-12 rounded bg-muted animate-pulse" />
                  : <span className="text-xl font-bold">{((data?.representation_index ?? 0) * 100).toFixed(0)}%</span>
                }
              </div>
              <p className="text-xs text-muted-foreground text-center">Representation Index</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={item} className="md:col-span-2">
          <Card className="border-border/60 h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Sourcing Channels</CardTitle>
              <CardDescription>Number of candidates by acquisition channel</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? <SectionSpinner message="Loading…" /> : (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart
                    layout="vertical"
                    data={[] as { channel: string; count: number }[]}
                    margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="channel" type="category" tick={{ fontSize: 10 }} width={80} />
                    <Tooltip />
                    <Bar dataKey="count" name="Candidates" fill="#6366f1" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      {/* Pipeline diversity stacked bar */}
      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Pipeline Diversity by Stage</CardTitle>
          <CardDescription>Candidate demographic breakdown at each recruitment stage</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? <SectionSpinner message="Loading chart…" /> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={pipelineData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="stage" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                {categories.map((cat, i) => (
                  <Bar
                    key={cat}
                    dataKey={cat}
                    name={cat}
                    stackId="a"
                    fill={STAGE_COLORS[i % STAGE_COLORS.length]}
                    radius={i === categories.length - 1 ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Application trends */}
      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Application Trends</CardTitle>
          <CardDescription>Total applications vs diverse applicants over time</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? <SectionSpinner message="Loading chart…" /> : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={[] as { month: string; total: number; diverse: number }[]} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="total" name="Total Applications" stroke="var(--primary)" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="diverse" name="Diverse Applicants" stroke="#6366f1" strokeWidth={2} strokeDasharray="4 2" dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
