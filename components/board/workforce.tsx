"use client"

import { useState, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useWorkforceInsights } from "@/hooks"
import {
    PieChart,
    Pie,
    Cell,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Legend,
    RadarChart,
    PolarGrid,
    PolarAngleAxis,
    Radar,
} from "recharts"
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import {
    Users,
    Building2,
    MapPin,
    ArrowUpDown,
    Star,
    TrendingUp,
    BarChart3,
    Award,
    Layers,
    ChevronUp,
    ChevronDown,
} from "lucide-react"

// ─── Constants ────────────────────────────────────────────────────────────────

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

// ─── Animation Variants ───────────────────────────────────────────────────────

const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
}

const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

// ─── Level metadata ───────────────────────────────────────────────────────────

interface LevelMeta {
    icon: React.ElementType
    color: string
    bg: string
    label: string
}

const LEVEL_META: Record<string, LevelMeta> = {
    junior:    { icon: Star,      color: "text-sky-600",     bg: "bg-sky-50",     label: "Junior" },
    mid:       { icon: TrendingUp, color: "text-blue-600",    bg: "bg-blue-50",    label: "Mid-Level" },
    senior:    { icon: Award,     color: "text-violet-600",  bg: "bg-violet-50",  label: "Senior" },
    lead:      { icon: Layers,    color: "text-purple-600",  bg: "bg-purple-50",  label: "Lead" },
    director:  { icon: BarChart3, color: "text-pink-600",    bg: "bg-pink-50",    label: "Director" },
    vp:        { icon: Building2, color: "text-rose-600",    bg: "bg-rose-50",    label: "VP" },
}

function getLevelMeta(key: string): LevelMeta {
    const lower = key.toLowerCase()
    return (
        LEVEL_META[lower] ?? {
            icon: Users,
            color: "text-slate-600",
            bg: "bg-slate-50",
            label: key,
        }
    )
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function recordToSortedArray(
    record: Record<string, number>,
    limit?: number,
): { name: string; count: number }[] {
    const arr = Object.entries(record)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
    return limit ? arr.slice(0, limit) : arr
}

function groupOthers(
    sorted: { name: string; count: number }[],
    limit: number,
): { name: string; count: number }[] {
    if (sorted.length <= limit) return sorted
    const top = sorted.slice(0, limit)
    const othersTotal = sorted.slice(limit).reduce((s, x) => s + x.count, 0)
    return [...top, { name: "Others", count: othersTotal }]
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

function ChartTooltip({ active, payload, label }: any) {
    if (!active || !payload?.length) return null
    return (
        <div className="rounded-lg border bg-background px-3 py-2 shadow-md text-xs space-y-1">
            {label && <p className="font-medium text-foreground">{label}</p>}
            {payload.map((p: any) => (
                <div key={p.name ?? p.dataKey} className="flex items-center gap-2">
                    <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: p.color ?? p.fill }}
                    />
                    <span className="text-muted-foreground">{p.name ?? p.dataKey}:</span>
                    <span className="font-semibold text-foreground">
                        {(p.value as number).toLocaleString()}
                    </span>
                </div>
            ))}
        </div>
    )
}

// ─── Pie Tooltip ──────────────────────────────────────────────────────────────

function PieTooltip({ active, payload }: any) {
    if (!active || !payload?.length) return null
    const item = payload[0]
    return (
        <div className="rounded-lg border bg-background px-3 py-2 shadow-md text-xs space-y-0.5">
            <p className="font-medium text-foreground">{item.name}</p>
            <p className="text-muted-foreground">
                {(item.value as number).toLocaleString()} employees
            </p>
            <p className="font-semibold" style={{ color: item.payload.fill }}>
                {item.payload.pct}%
            </p>
        </div>
    )
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

interface KpiCardProps {
    title: string
    value: string | number
    subtitle?: string
    icon: React.ElementType
    iconColor: string
    iconBg: string
    loading?: boolean
}

function KpiCard({
    title,
    value,
    subtitle,
    icon: Icon,
    iconColor,
    iconBg,
    loading,
}: KpiCardProps) {
    if (loading) {
        return (
            <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
                <CardContent className="p-6">
                    <div className="flex items-center gap-4">
                        <Skeleton className="h-12 w-12 rounded-xl" />
                        <div className="space-y-2">
                            <Skeleton className="h-4 w-28" />
                            <Skeleton className="h-7 w-20" />
                            <Skeleton className="h-3 w-24" />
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
                    <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconBg}`}
                    >
                        <Icon className={`h-6 w-6 ${iconColor}`} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-sm font-medium text-muted-foreground">{title}</p>
                        <p className="text-2xl font-bold tracking-tight text-foreground">
                            {typeof value === "number" ? value.toLocaleString() : value}
                        </p>
                        {subtitle && (
                            <p className="text-xs text-muted-foreground">{subtitle}</p>
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}

// ─── Department Donut Chart ────────────────────────────────────────────────────

function DepartmentDonut({
    data,
    loading,
    total,
}: {
    data: { name: string; count: number }[]
    loading: boolean
    total: number
}) {
    const pieData = data.map((d, i) => ({
        ...d,
        fill: COLORS[i % COLORS.length],
        pct: total > 0 ? Math.round((d.count / total) * 100) : 0,
    }))

    return (
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
            <CardHeader className="pb-0">
                <CardTitle className="text-base font-semibold">By Department</CardTitle>
                <CardDescription className="text-xs">
                    Headcount distribution across top departments
                </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
                {loading ? (
                    <Skeleton className="h-64 w-full rounded-lg" />
                ) : pieData.length === 0 ? (
                    <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                        No department data available.
                    </div>
                ) : (
                    <div className="flex flex-col gap-4">
                        <ResponsiveContainer width="100%" height={220}>
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={95}
                                    paddingAngle={2}
                                    dataKey="count"
                                    nameKey="name"
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell
                                            key={`cell-dept-${index}`}
                                            fill={entry.fill}
                                            stroke="transparent"
                                        />
                                    ))}
                                </Pie>
                                <Tooltip content={<PieTooltip />} />
                            </PieChart>
                        </ResponsiveContainer>
                        {/* Legend */}
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                            {pieData.map((d) => (
                                <div key={d.name} className="flex items-center gap-1.5 min-w-0">
                                    <span
                                        className="h-2 w-2 shrink-0 rounded-full"
                                        style={{ backgroundColor: d.fill }}
                                    />
                                    <span className="truncate text-xs text-muted-foreground">
                                        {d.name}
                                    </span>
                                    <span className="ml-auto shrink-0 text-xs font-medium text-foreground">
                                        {d.pct}%
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}

// ─── Level Bar Chart ─────────────────────────────────────────────────────────

function LevelBarChart({
    data,
    loading,
}: {
    data: { name: string; count: number }[]
    loading: boolean
}) {
    return (
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
            <CardHeader className="pb-0">
                <CardTitle className="text-base font-semibold">By Seniority Level</CardTitle>
                <CardDescription className="text-xs">
                    Workforce breakdown by seniority classification
                </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
                {loading ? (
                    <Skeleton className="h-64 w-full rounded-lg" />
                ) : data.length === 0 ? (
                    <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                        No level data available.
                    </div>
                ) : (
                    <ResponsiveContainer width="100%" height={256}>
                        <BarChart
                            data={data}
                            margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                        >
                            <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="hsl(var(--border))"
                                strokeOpacity={0.5}
                                vertical={false}
                            />
                            <XAxis
                                dataKey="name"
                                tick={{
                                    fontSize: 11,
                                    fill: "hsl(var(--muted-foreground))",
                                }}
                                tickLine={false}
                                axisLine={false}
                                dy={6}
                            />
                            <YAxis
                                tick={{
                                    fontSize: 11,
                                    fill: "hsl(var(--muted-foreground))",
                                }}
                                tickLine={false}
                                axisLine={false}
                                dx={-4}
                                allowDecimals={false}
                            />
                            <Tooltip
                                content={<ChartTooltip />}
                                cursor={{
                                    fill: "hsl(var(--muted))",
                                    opacity: 0.4,
                                }}
                            />
                            <Bar
                                dataKey="count"
                                name="Employees"
                                radius={[4, 4, 0, 0]}
                                maxBarSize={52}
                            >
                                {data.map((_, i) => (
                                    <Cell
                                        key={`cell-level-${i}`}
                                        fill={COLORS[i % COLORS.length]}
                                    />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                )}
            </CardContent>
        </Card>
    )
}

// ─── Location Horizontal Bar ──────────────────────────────────────────────────

function LocationBarChart({
    data,
    loading,
}: {
    data: { name: string; count: number }[]
    loading: boolean
}) {
    return (
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
            <CardHeader className="pb-0">
                <CardTitle className="text-base font-semibold">By Location</CardTitle>
                <CardDescription className="text-xs">
                    Top 8 office locations by headcount
                </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
                {loading ? (
                    <Skeleton className="h-64 w-full rounded-lg" />
                ) : data.length === 0 ? (
                    <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                        No location data available.
                    </div>
                ) : (
                    <ResponsiveContainer width="100%" height={256}>
                        <BarChart
                            data={data}
                            layout="vertical"
                            margin={{ top: 4, right: 24, left: 8, bottom: 0 }}
                        >
                            <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="hsl(var(--border))"
                                strokeOpacity={0.5}
                                horizontal={false}
                            />
                            <XAxis
                                type="number"
                                tick={{
                                    fontSize: 11,
                                    fill: "hsl(var(--muted-foreground))",
                                }}
                                tickLine={false}
                                axisLine={false}
                                allowDecimals={false}
                            />
                            <YAxis
                                dataKey="name"
                                type="category"
                                tick={{
                                    fontSize: 11,
                                    fill: "hsl(var(--muted-foreground))",
                                }}
                                tickLine={false}
                                axisLine={false}
                                width={90}
                            />
                            <Tooltip
                                content={<ChartTooltip />}
                                cursor={{
                                    fill: "hsl(var(--muted))",
                                    opacity: 0.4,
                                }}
                            />
                            <Bar
                                dataKey="count"
                                name="Employees"
                                radius={[0, 4, 4, 0]}
                                maxBarSize={24}
                            >
                                {data.map((_, i) => (
                                    <Cell
                                        key={`cell-loc-${i}`}
                                        fill={COLORS[i % COLORS.length]}
                                    />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                )}
            </CardContent>
        </Card>
    )
}

// ─── Department Radar Chart ───────────────────────────────────────────────────

function DepartmentRadar({
    data,
    loading,
}: {
    data: { name: string; count: number }[]
    loading: boolean
}) {
    const radarData = data.map((d) => ({ subject: d.name, count: d.count }))

    return (
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
            <CardHeader className="pb-0">
                <CardTitle className="text-base font-semibold">
                    Department Distribution
                </CardTitle>
                <CardDescription className="text-xs">
                    Radar view of headcount spread across departments
                </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
                {loading ? (
                    <Skeleton className="h-64 w-full rounded-lg" />
                ) : radarData.length === 0 ? (
                    <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                        Insufficient data for radar chart.
                    </div>
                ) : (
                    <ResponsiveContainer width="100%" height={256}>
                        <RadarChart data={radarData}>
                            <PolarGrid stroke="hsl(var(--border))" />
                            <PolarAngleAxis
                                dataKey="subject"
                                tick={{
                                    fontSize: 10,
                                    fill: "hsl(var(--muted-foreground))",
                                }}
                            />
                            <Radar
                                name="Employees"
                                dataKey="count"
                                stroke="#6366f1"
                                fill="#6366f1"
                                fillOpacity={0.2}
                                strokeWidth={2}
                            />
                            <Tooltip content={<ChartTooltip />} />
                        </RadarChart>
                    </ResponsiveContainer>
                )}
            </CardContent>
        </Card>
    )
}

// ─── Sortable Department Table ─────────────────────────────────────────────────

type SortDir = "asc" | "desc"

function DepartmentTable({
    data,
    total,
    loading,
}: {
    data: { name: string; count: number }[]
    total: number
    loading: boolean
}) {
    const [sortDir, setSortDir] = useState<SortDir>("desc")

    const sorted = useMemo(
        () =>
            [...data].sort((a, b) =>
                sortDir === "desc" ? b.count - a.count : a.count - b.count,
            ),
        [data, sortDir],
    )

    const maxCount = sorted[0]?.count ?? 1

    return (
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="text-base font-semibold">
                            Headcount by Department
                        </CardTitle>
                        <CardDescription className="text-xs mt-0.5">
                            Sortable table with progress visualization
                        </CardDescription>
                    </div>
                    <button
                        onClick={() =>
                            setSortDir((d) => (d === "desc" ? "asc" : "desc"))
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                        <ArrowUpDown className="h-3 w-3" />
                        {sortDir === "desc" ? (
                            <>
                                <ChevronDown className="h-3 w-3" /> Desc
                            </>
                        ) : (
                            <>
                                <ChevronUp className="h-3 w-3" /> Asc
                            </>
                        )}
                    </button>
                </div>
            </CardHeader>
            <CardContent className="p-0">
                <ScrollArea className="max-h-96">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-muted/40 hover:bg-muted/40">
                                <TableHead className="w-8 text-xs">#</TableHead>
                                <TableHead className="text-xs">Department</TableHead>
                                <TableHead className="text-xs text-right w-20">
                                    Headcount
                                </TableHead>
                                <TableHead className="text-xs text-right w-16">
                                    Share
                                </TableHead>
                                <TableHead className="text-xs w-48">Distribution</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading
                                ? Array.from({ length: 6 }).map((_, i) => (
                                      <TableRow key={i}>
                                          <TableCell>
                                              <Skeleton className="h-4 w-4" />
                                          </TableCell>
                                          <TableCell>
                                              <Skeleton className="h-4 w-32" />
                                          </TableCell>
                                          <TableCell>
                                              <Skeleton className="h-4 w-12" />
                                          </TableCell>
                                          <TableCell>
                                              <Skeleton className="h-4 w-10" />
                                          </TableCell>
                                          <TableCell>
                                              <Skeleton className="h-4 w-full" />
                                          </TableCell>
                                      </TableRow>
                                  ))
                                : sorted.map((dept, idx) => {
                                      const pct =
                                          total > 0
                                              ? Math.round((dept.count / total) * 100)
                                              : 0
                                      const barWidth =
                                          maxCount > 0
                                              ? Math.round(
                                                    (dept.count / maxCount) * 100,
                                                )
                                              : 0
                                      const color =
                                          COLORS[idx % COLORS.length]

                                      return (
                                          <TableRow
                                              key={dept.name}
                                              className="hover:bg-muted/30 transition-colors"
                                          >
                                              <TableCell className="text-xs text-muted-foreground font-mono">
                                                  {idx + 1}
                                              </TableCell>
                                              <TableCell className="font-medium text-sm">
                                                  {dept.name}
                                              </TableCell>
                                              <TableCell className="text-right text-sm font-semibold">
                                                  {dept.count.toLocaleString()}
                                              </TableCell>
                                              <TableCell className="text-right">
                                                  <Badge
                                                      variant="outline"
                                                      className="text-[10px] px-1.5 py-0"
                                                      style={{
                                                          color,
                                                          borderColor: `${color}55`,
                                                      }}
                                                  >
                                                      {pct}%
                                                  </Badge>
                                              </TableCell>
                                              <TableCell>
                                                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                      <div
                                                          className="h-full rounded-full transition-all duration-500"
                                                          style={{
                                                              width: `${barWidth}%`,
                                                              backgroundColor: color,
                                                          }}
                                                      />
                                                  </div>
                                              </TableCell>
                                          </TableRow>
                                      )
                                  })}
                        </TableBody>
                    </Table>
                </ScrollArea>
            </CardContent>
        </Card>
    )
}

// ─── Headcount by Level Cards ─────────────────────────────────────────────────

function HeadcountByLevel({
    data,
    total,
    loading,
}: {
    data: { name: string; count: number }[]
    total: number
    loading: boolean
}) {
    return (
        <div className="space-y-3">
            <div>
                <h2 className="text-lg font-semibold text-foreground">
                    Headcount by Level
                </h2>
                <p className="text-sm text-muted-foreground">
                    Seniority breakdown across the organization
                </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {loading
                    ? Array.from({ length: 6 }).map((_, i) => (
                          <Card
                              key={i}
                              className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50"
                          >
                              <CardContent className="p-4 space-y-2">
                                  <Skeleton className="h-8 w-8 rounded-lg" />
                                  <Skeleton className="h-4 w-16" />
                                  <Skeleton className="h-7 w-10" />
                                  <Skeleton className="h-3 w-12" />
                              </CardContent>
                          </Card>
                      ))
                    : data.map((lvl, idx) => {
                          const meta = getLevelMeta(lvl.name)
                          const LvlIcon = meta.icon
                          const pct =
                              total > 0
                                  ? Math.round((lvl.count / total) * 100)
                                  : 0

                          return (
                              <motion.div
                                  key={lvl.name}
                                  variants={itemVariants}
                              >
                                  <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50 h-full">
                                      <CardContent className="p-4 space-y-2">
                                          <div
                                              className={`flex h-8 w-8 items-center justify-center rounded-lg ${meta.bg}`}
                                          >
                                              <LvlIcon
                                                  className={`h-4 w-4 ${meta.color}`}
                                              />
                                          </div>
                                          <p className="text-xs font-medium text-muted-foreground">
                                              {meta.label}
                                          </p>
                                          <p className="text-2xl font-bold tracking-tight text-foreground">
                                              {lvl.count.toLocaleString()}
                                          </p>
                                          <Badge
                                              variant="outline"
                                              className="text-[10px] px-1.5 py-0"
                                              style={{
                                                  color: COLORS[idx % COLORS.length],
                                                  borderColor: `${COLORS[idx % COLORS.length]}55`,
                                              }}
                                          >
                                              {pct}% of workforce
                                          </Badge>
                                      </CardContent>
                                  </Card>
                              </motion.div>
                          )
                      })}
            </div>
        </div>
    )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BoardWorkforcePage() {
    const { data: insights, isLoading } = useWorkforceInsights()

    const totalEmployees = (insights as any)?.total_employees ?? 0
    const byDepartmentRaw: Record<string, number> =
        (insights as any)?.by_department ?? {}
    const byLevelRaw: Record<string, number> =
        (insights as any)?.by_level ?? {}
    const byLocationRaw: Record<string, number> =
        (insights as any)?.by_location ?? {}

    const departmentsSorted = recordToSortedArray(byDepartmentRaw)
    const levelsSorted = recordToSortedArray(byLevelRaw)
    const locationsSorted = recordToSortedArray(byLocationRaw, 8)

    // Pie: top 6 departments, group rest as "Others"
    const departmentsForPie = groupOthers(departmentsSorted, 6)
    const departmentCount = departmentsSorted.length
    const locationCount = locationsSorted.length

    const showRadar = departmentCount >= 3
    // Feed radar up to 8 departments for readability
    const radarData = departmentsSorted.slice(0, 8)

    return (
        <div className="flex flex-col gap-8 p-6 md:p-8">
            {/* ── Header ─────────────────────────────────────────────────────── */}
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                    Workforce Overview
                </h1>
                <p className="mt-0.5 text-sm text-muted-foreground">
                    Board-level view of organizational headcount, departments, and locations
                </p>
            </div>

            {/* ── KPI Cards ──────────────────────────────────────────────────── */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="grid gap-4 sm:grid-cols-3"
            >
                <motion.div variants={itemVariants}>
                    <KpiCard
                        title="Total Employees"
                        value={totalEmployees}
                        subtitle="Active headcount"
                        icon={Users}
                        iconColor="text-indigo-600"
                        iconBg="bg-indigo-50"
                        loading={isLoading}
                    />
                </motion.div>
                <motion.div variants={itemVariants}>
                    <KpiCard
                        title="Departments"
                        value={departmentCount}
                        subtitle="Active business units"
                        icon={Building2}
                        iconColor="text-violet-600"
                        iconBg="bg-violet-50"
                        loading={isLoading}
                    />
                </motion.div>
                <motion.div variants={itemVariants}>
                    <KpiCard
                        title="Locations"
                        value={locationCount}
                        subtitle="Office locations"
                        icon={MapPin}
                        iconColor="text-emerald-600"
                        iconBg="bg-emerald-50"
                        loading={isLoading}
                    />
                </motion.div>
            </motion.div>

            {/* ── Primary Chart Grid ─────────────────────────────────────────── */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="grid gap-6 lg:grid-cols-2"
            >
                <motion.div variants={itemVariants}>
                    <DepartmentDonut
                        data={departmentsForPie}
                        loading={isLoading}
                        total={totalEmployees}
                    />
                </motion.div>
                <motion.div variants={itemVariants}>
                    <LevelBarChart data={levelsSorted} loading={isLoading} />
                </motion.div>
            </motion.div>

            {/* ── Secondary Chart Row ────────────────────────────────────────── */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="grid gap-6 lg:grid-cols-2"
            >
                <motion.div variants={itemVariants}>
                    <LocationBarChart data={locationsSorted} loading={isLoading} />
                </motion.div>
                <motion.div variants={itemVariants}>
                    <AnimatePresence>
                        {(isLoading || showRadar) && (
                            <DepartmentRadar data={radarData} loading={isLoading} />
                        )}
                    </AnimatePresence>
                    {!isLoading && !showRadar && (
                        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50 h-full">
                            <CardContent className="flex h-full items-center justify-center py-16">
                                <div className="text-center space-y-1">
                                    <BarChart3 className="mx-auto h-8 w-8 text-muted-foreground/40" />
                                    <p className="text-sm text-muted-foreground">
                                        Radar chart requires 3+ departments.
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </motion.div>
            </motion.div>

            <Separator />

            {/* ── Department Table ───────────────────────────────────────────── */}
            <motion.div variants={itemVariants} initial="hidden" animate="visible">
                <DepartmentTable
                    data={departmentsSorted}
                    total={totalEmployees}
                    loading={isLoading}
                />
            </motion.div>

            <Separator />

            {/* ── Headcount by Level ─────────────────────────────────────────── */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
            >
                <HeadcountByLevel
                    data={levelsSorted}
                    total={totalEmployees}
                    loading={isLoading}
                />
            </motion.div>
        </div>
    )
}
