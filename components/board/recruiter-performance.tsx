"use client"

import { useState, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts"
import {
  Star,
  Trophy,
  TrendingUp,
  TrendingDown,
  Clock,
  Briefcase,
  Users,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useRecruiterPerformance } from "@/hooks"
import type { RecruiterPerformanceEntry } from "@/services/analytics.service"

// ─── Animation variants ───────────────────────────────────────────────────────

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

// ─── Colors ───────────────────────────────────────────────────────────────────

const COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#a78bfa",
  "#ec4899",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#ef4444",
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function acceptanceRateColor(rate: number): string {
  if (rate > 80) return "text-emerald-600 bg-emerald-50 border-emerald-200"
  if (rate > 60) return "text-amber-600 bg-amber-50 border-amber-200"
  return "text-red-600 bg-red-50 border-red-200"
}

type SortKey = "rank" | "total_hires" | "avg_time_to_hire_days" | "offer_acceptance_rate" | "active_jobs"
type SortDir = "asc" | "desc"

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <Skeleton className="h-8 w-56" />
      <div className="flex gap-3">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-xl" />
    </div>
  )
}

// ─── Champion Card ────────────────────────────────────────────────────────────

function ChampionCard({ entry }: { entry: RecruiterPerformanceEntry }) {
  return (
    <motion.div variants={itemVariants}>
      <Card className="relative overflow-hidden border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 dark:from-amber-950/30 dark:via-yellow-950/20 dark:to-orange-950/30">
        <div className="absolute right-0 top-0 h-32 w-32 rounded-bl-full bg-amber-200/30 dark:bg-amber-700/20" />
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Avatar className="h-14 w-14 border-2 border-amber-400 shadow-md">
                  <AvatarFallback className="bg-amber-500 text-lg font-bold text-white">
                    {getInitials(entry.recruiter.full_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 shadow-sm">
                  <Trophy className="h-3 w-3 text-white" />
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-amber-600">
                  Top Performer
                </p>
                <CardTitle className="text-lg font-bold text-gray-900 dark:text-gray-100">
                  {entry.recruiter.full_name}
                </CardTitle>
              </div>
            </div>
            <Badge className="gap-1 border-amber-400 bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
              <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
              #1 Champion
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Total Hires", value: entry.total_hires, suffix: "" },
              { label: "Avg Days to Hire", value: entry.avg_time_to_hire_days.toFixed(1), suffix: "d" },
              { label: "Acceptance Rate", value: entry.offer_acceptance_rate.toFixed(1), suffix: "%" },
              { label: "Active Jobs", value: entry.active_jobs, suffix: "" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-lg bg-white/60 p-3 text-center dark:bg-black/20">
                <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                  {stat.value}
                  <span className="text-sm font-normal text-gray-500">{stat.suffix}</span>
                </p>
                <p className="mt-0.5 text-xs text-gray-500">{stat.label}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ─── Leaderboard Row ──────────────────────────────────────────────────────────

function LeaderboardRow({
  entry,
  rank,
  maxHires,
  maxJobs,
}: {
  entry: RecruiterPerformanceEntry
  rank: number
  maxHires: number
  maxJobs: number
}) {
  const rankColor =
    rank === 1
      ? "bg-amber-500"
      : rank === 2
        ? "bg-slate-400"
        : rank === 3
          ? "bg-orange-400"
          : "bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300"

  return (
    <motion.div
      variants={itemVariants}
      className="flex items-center gap-4 rounded-xl border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
    >
      {/* Rank */}
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${rankColor} ${rank <= 3 ? "text-white" : ""}`}
      >
        {rank}
      </div>

      {/* Avatar */}
      <Avatar className="h-10 w-10 shrink-0 border" style={{ borderColor: COLORS[(rank - 1) % COLORS.length] }}>
        <AvatarFallback
          className="text-sm font-semibold text-white"
          style={{ backgroundColor: COLORS[(rank - 1) % COLORS.length] }}
        >
          {getInitials(entry.recruiter.full_name)}
        </AvatarFallback>
      </Avatar>

      {/* Name + bars */}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-gray-900 dark:text-gray-100">{entry.recruiter.full_name}</p>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Hires</span>
              <span className="font-medium text-foreground">{entry.total_hires}</span>
            </div>
            <Progress value={maxHires > 0 ? (entry.total_hires / maxHires) * 100 : 0} className="h-1.5" />
          </div>
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Speed</span>
              <span className="font-medium text-foreground">{entry.avg_time_to_hire_days.toFixed(0)}d</span>
            </div>
            {/* Lower is better — invert for visual */}
            <Progress
              value={Math.max(0, 100 - (entry.avg_time_to_hire_days / 90) * 100)}
              className="h-1.5 [&>div]:bg-emerald-500"
            />
          </div>
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Acceptance</span>
              <span className="font-medium text-foreground">{entry.offer_acceptance_rate.toFixed(0)}%</span>
            </div>
            <Progress value={entry.offer_acceptance_rate} className="h-1.5 [&>div]:bg-indigo-500" />
          </div>
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Active Jobs</span>
              <span className="font-medium text-foreground">{entry.active_jobs}</span>
            </div>
            <Progress value={maxJobs > 0 ? (entry.active_jobs / maxJobs) * 100 : 0} className="h-1.5 [&>div]:bg-violet-500" />
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ─── KPI Cards ────────────────────────────────────────────────────────────────

function KpiCards({ data }: { data: RecruiterPerformanceEntry[] }) {
  const totalHires = data.reduce((s, e) => s + e.total_hires, 0)
  const bestAcceptance = Math.max(...data.map((e) => e.offer_acceptance_rate))
  const fastestHire = Math.min(...data.map((e) => e.avg_time_to_hire_days))
  const mostActiveJobs = Math.max(...data.map((e) => e.active_jobs))

  const kpis = [
    {
      label: "Total Hires",
      value: totalHires,
      suffix: "",
      icon: Users,
      color: "text-indigo-600",
      bg: "bg-indigo-50 dark:bg-indigo-950/30",
    },
    {
      label: "Best Acceptance Rate",
      value: bestAcceptance.toFixed(1),
      suffix: "%",
      icon: TrendingUp,
      color: "text-emerald-600",
      bg: "bg-emerald-50 dark:bg-emerald-950/30",
    },
    {
      label: "Fastest Hire",
      value: fastestHire.toFixed(1),
      suffix: " days",
      icon: Clock,
      color: "text-amber-600",
      bg: "bg-amber-50 dark:bg-amber-950/30",
    },
    {
      label: "Most Active Jobs",
      value: mostActiveJobs,
      suffix: "",
      icon: Briefcase,
      color: "text-violet-600",
      bg: "bg-violet-50 dark:bg-violet-950/30",
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map((kpi) => {
        const Icon = kpi.icon
        return (
          <motion.div key={kpi.label} variants={itemVariants}>
            <Card className={`border-0 shadow-sm ${kpi.bg}`}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {kpi.label}
                    </p>
                    <p className={`mt-1 text-3xl font-bold ${kpi.color}`}>
                      {kpi.value}
                      <span className="text-lg font-semibold">{kpi.suffix}</span>
                    </p>
                  </div>
                  <div className={`rounded-lg p-2 ${kpi.bg}`}>
                    <Icon className={`h-5 w-5 ${kpi.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )
      })}
    </div>
  )
}

// ─── Radar Chart ──────────────────────────────────────────────────────────────

function RecruiterRadar({ data }: { data: RecruiterPerformanceEntry[] }) {
  const top5 = data.slice(0, 5)

  if (top5.length === 0) return null

  // Normalize each metric 0–100 relative to max in dataset
  const maxHires = Math.max(...top5.map((e) => e.total_hires)) || 1
  const maxRate = 100
  const maxJobs = Math.max(...top5.map((e) => e.active_jobs)) || 1

  const radarData = [
    {
      metric: "Total Hires",
      ...Object.fromEntries(
        top5.map((e) => [e.recruiter.full_name, Math.round((e.total_hires / maxHires) * 100)])
      ),
    },
    {
      metric: "Acceptance Rate",
      ...Object.fromEntries(
        top5.map((e) => [e.recruiter.full_name, Math.round((e.offer_acceptance_rate / maxRate) * 100)])
      ),
    },
    {
      metric: "Active Jobs",
      ...Object.fromEntries(
        top5.map((e) => [e.recruiter.full_name, Math.round((e.active_jobs / maxJobs) * 100)])
      ),
    },
  ]

  return (
    <motion.div variants={itemVariants}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top 5 Recruiters — Radar Comparison</CardTitle>
          <CardDescription>Normalized scores across key performance metrics (0–100)</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={320}>
            <RadarChart data={radarData}>
              <PolarGrid strokeDasharray="3 3" />
              <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12 }} />
              {top5.map((entry, i) => (
                <Radar
                  key={entry.recruiter.id}
                  name={entry.recruiter.full_name}
                  dataKey={entry.recruiter.full_name}
                  stroke={COLORS[i % COLORS.length]}
                  fill={COLORS[i % COLORS.length]}
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
              ))}
              <Tooltip
                contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                formatter={(value: number) => [`${value}`, ""]}
              />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "12px" }} />
            </RadarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ─── Sortable Table ───────────────────────────────────────────────────────────

function SortIcon({ column, sortKey, sortDir }: { column: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (column !== sortKey) return <ChevronsUpDown className="ml-1 inline h-3 w-3 text-muted-foreground" />
  return sortDir === "asc"
    ? <ChevronUp className="ml-1 inline h-3 w-3 text-indigo-500" />
    : <ChevronDown className="ml-1 inline h-3 w-3 text-indigo-500" />
}

function PerformanceTable({ data }: { data: RecruiterPerformanceEntry[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("rank")
  const [sortDir, setSortDir] = useState<SortDir>("asc")

  const maxHires = Math.max(...data.map((e) => e.total_hires)) || 1
  const maxJobs = Math.max(...data.map((e) => e.active_jobs)) || 1

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"))
    } else {
      setSortKey(key)
      setSortDir(key === "avg_time_to_hire_days" ? "asc" : "desc")
    }
  }

  const sorted = useMemo(() => {
    const ranked = data.map((e, i) => ({ ...e, rank: i + 1 }))
    if (sortKey === "rank") return sortDir === "asc" ? ranked : [...ranked].reverse()
    return [...ranked].sort((a, b) => {
      const aVal = (a as any)[sortKey] ?? a.rank
      const bVal = (b as any)[sortKey] ?? b.rank
      return sortDir === "asc" ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number)
    })
  }, [data, sortKey, sortDir])

  const thClass = "cursor-pointer select-none whitespace-nowrap hover:text-foreground transition-colors"

  return (
    <motion.div variants={itemVariants}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Performance Table</CardTitle>
          <CardDescription>Click column headers to sort</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className={thClass} onClick={() => handleSort("rank")}>
                    Rank <SortIcon column="rank" sortKey={sortKey} sortDir={sortDir} />
                  </TableHead>
                  <TableHead>Recruiter</TableHead>
                  <TableHead className={thClass} onClick={() => handleSort("total_hires")}>
                    Total Hires <SortIcon column="total_hires" sortKey={sortKey} sortDir={sortDir} />
                  </TableHead>
                  <TableHead className={thClass} onClick={() => handleSort("avg_time_to_hire_days")}>
                    Avg Days <SortIcon column="avg_time_to_hire_days" sortKey={sortKey} sortDir={sortDir} />
                  </TableHead>
                  <TableHead className={thClass} onClick={() => handleSort("offer_acceptance_rate")}>
                    Acceptance % <SortIcon column="offer_acceptance_rate" sortKey={sortKey} sortDir={sortDir} />
                  </TableHead>
                  <TableHead className={thClass} onClick={() => handleSort("active_jobs")}>
                    Active Jobs <SortIcon column="active_jobs" sortKey={sortKey} sortDir={sortDir} />
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((entry) => (
                  <TableRow key={entry.recruiter.id}>
                    <TableCell>
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                          entry.rank === 1
                            ? "bg-amber-500 text-white"
                            : entry.rank === 2
                              ? "bg-slate-400 text-white"
                              : entry.rank === 3
                                ? "bg-orange-400 text-white"
                                : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {entry.rank}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7">
                          <AvatarFallback
                            className="text-xs text-white"
                            style={{ backgroundColor: COLORS[(entry.rank - 1) % COLORS.length] }}
                          >
                            {getInitials(entry.recruiter.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{entry.recruiter.full_name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <span className="font-semibold">{entry.total_hires}</span>
                        <Progress
                          value={(entry.total_hires / maxHires) * 100}
                          className="h-1 w-20 [&>div]:bg-indigo-500"
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <span className="font-semibold">{entry.avg_time_to_hire_days.toFixed(1)}d</span>
                        <Progress
                          value={Math.max(0, 100 - (entry.avg_time_to_hire_days / 90) * 100)}
                          className="h-1 w-20 [&>div]:bg-emerald-500"
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`font-semibold ${acceptanceRateColor(entry.offer_acceptance_rate)}`}
                      >
                        {entry.offer_acceptance_rate.toFixed(1)}%
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <span className="font-semibold">{entry.active_jobs}</span>
                        <Progress
                          value={(entry.active_jobs / maxJobs) * 100}
                          className="h-1 w-20 [&>div]:bg-violet-500"
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ─── Performance Insights ─────────────────────────────────────────────────────

function PerformanceInsights({ data }: { data: RecruiterPerformanceEntry[] }) {
  if (data.length === 0) return null

  // Best acceptance rate recruiter
  const topAcceptance = [...data].sort((a, b) => b.offer_acceptance_rate - a.offer_acceptance_rate)[0]
  // Fastest hirer
  const fastest = [...data].sort((a, b) => a.avg_time_to_hire_days - b.avg_time_to_hire_days)[0]
  // Most hires
  const mostHires = [...data].sort((a, b) => b.total_hires - a.total_hires)[0]
  // Needs attention: lowest acceptance rate with at least some hires
  const needsAttention = [...data]
    .filter((e) => e.total_hires > 0)
    .sort((a, b) => a.offer_acceptance_rate - b.offer_acceptance_rate)[0]

  const insights = [
    {
      icon: TrendingUp,
      iconColor: "text-emerald-600",
      bg: "bg-emerald-50 dark:bg-emerald-950/20",
      label: "Best Acceptance Rate",
      name: topAcceptance.recruiter.full_name,
      detail: `${topAcceptance.offer_acceptance_rate.toFixed(1)}% offer acceptance`,
    },
    {
      icon: Clock,
      iconColor: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-950/20",
      label: "Fastest Time to Hire",
      name: fastest.recruiter.full_name,
      detail: `${fastest.avg_time_to_hire_days.toFixed(1)} days average`,
    },
    {
      icon: Trophy,
      iconColor: "text-amber-600",
      bg: "bg-amber-50 dark:bg-amber-950/20",
      label: "Most Hires This Period",
      name: mostHires.recruiter.full_name,
      detail: `${mostHires.total_hires} successful hires`,
    },
    ...(needsAttention && needsAttention.recruiter.id !== topAcceptance.recruiter.id
      ? [
          {
            icon: TrendingDown,
            iconColor: "text-red-500",
            bg: "bg-red-50 dark:bg-red-950/20",
            label: "Needs Attention",
            name: needsAttention.recruiter.full_name,
            detail: `${needsAttention.offer_acceptance_rate.toFixed(1)}% acceptance rate`,
          },
        ]
      : []),
  ]

  return (
    <motion.div variants={itemVariants}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Performance Insights</CardTitle>
          <CardDescription>AI-assisted highlights based on current period data</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {insights.map((ins) => {
              const Icon = ins.icon
              return (
                <div key={ins.label} className={`flex items-start gap-3 rounded-lg p-3 ${ins.bg}`}>
                  <div className="mt-0.5 rounded-md bg-white/60 p-1.5 dark:bg-black/20">
                    <Icon className={`h-4 w-4 ${ins.iconColor}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">{ins.label}</p>
                    <p className="truncate font-semibold text-foreground">{ins.name}</p>
                    <p className="text-xs text-muted-foreground">{ins.detail}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BoardRecruiterPerformancePage() {
  const [year, setYear] = useState<number | undefined>(undefined)
  const [month, setMonth] = useState<number | undefined>(undefined)

  const { data, isLoading, isError } = useRecruiterPerformance(year, month)

  const entries: RecruiterPerformanceEntry[] = Array.isArray(data) ? data : []

  const maxHires = Math.max(...entries.map((e) => e.total_hires), 1)
  const maxJobs = Math.max(...entries.map((e) => e.active_jobs), 1)

  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 2020 + 1 }, (_, i) => 2020 + i)
  const months = [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" },
  ]

  if (isLoading) return <PageSkeleton />

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 p-12 text-center">
        <p className="text-lg font-semibold text-destructive">Failed to load recruiter performance data.</p>
        <p className="text-sm text-muted-foreground">Please try refreshing the page.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Recruiter Performance</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Leaderboard and metrics across your recruiting team
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={year?.toString() ?? "all"}
            onValueChange={(v) => setYear(v === "all" ? undefined : Number(v))}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="All Years" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {years.map((y) => (
                <SelectItem key={y} value={y.toString()}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={month?.toString() ?? "all"}
            onValueChange={(v) => setMonth(v === "all" ? undefined : Number(v))}
            disabled={!year}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="All Months" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Months</SelectItem>
              {months.map((m) => (
                <SelectItem key={m.value} value={m.value.toString()}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {(year || month) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setYear(undefined)
                setMonth(undefined)
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </motion.div>

      <Separator />

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-16 text-center">
          <Users className="h-10 w-10 text-muted-foreground/40" />
          <p className="font-semibold text-muted-foreground">No performance data found</p>
          <p className="text-sm text-muted-foreground/70">Try adjusting the year or month filter.</p>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${year}-${month}`}
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="flex flex-col gap-6"
          >
            {/* KPI Aggregate Cards */}
            <KpiCards data={entries} />

            <Tabs defaultValue="leaderboard">
              <TabsList className="mb-4">
                <TabsTrigger value="leaderboard">Leaderboard</TabsTrigger>
                <TabsTrigger value="table">Table View</TabsTrigger>
                <TabsTrigger value="radar">Radar Chart</TabsTrigger>
              </TabsList>

              {/* Leaderboard Tab */}
              <TabsContent value="leaderboard" className="space-y-4">
                {/* Champion card */}
                {entries[0] && <ChampionCard entry={entries[0]} />}

                {/* Rest of leaderboard */}
                {entries.length > 1 && (
                  <motion.div variants={containerVariants} className="flex flex-col gap-3">
                    {entries.slice(1).map((entry, i) => (
                      <LeaderboardRow
                        key={entry.recruiter.id}
                        entry={entry}
                        rank={i + 2}
                        maxHires={maxHires}
                        maxJobs={maxJobs}
                      />
                    ))}
                  </motion.div>
                )}
              </TabsContent>

              {/* Table Tab */}
              <TabsContent value="table">
                <PerformanceTable data={entries} />
              </TabsContent>

              {/* Radar Tab */}
              <TabsContent value="radar">
                <RecruiterRadar data={entries} />
              </TabsContent>
            </Tabs>

            {/* Insights panel */}
            <PerformanceInsights data={entries} />
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  )
}
