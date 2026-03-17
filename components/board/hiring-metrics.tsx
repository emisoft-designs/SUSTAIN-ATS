"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
    useHiringMetrics,
    useRecruitmentFunnel,
} from "@/hooks"
import {
    AreaChart,
    Area,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Legend,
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
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
    UserCheck,
    Clock,
    TrendingUp,
    Calendar,
    AlertTriangle,
    CheckCircle2,
    BarChart3,
    Filter,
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

// Funnel stages get progressively narrower to simulate a visual funnel.
const FUNNEL_WIDTHS = [100, 88, 77, 66, 56, 46, 37, 30]

// ─── Animation Variants ───────────────────────────────────────────────────────

const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
}

const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

// ─── Period Options ───────────────────────────────────────────────────────────

type Period = 3 | 6 | 12

const PERIOD_OPTIONS: { label: string; value: Period }[] = [
    { label: "3 months", value: 3 },
    { label: "6 months", value: 6 },
    { label: "12 months", value: 12 },
]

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

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

function ChartTooltip({ active, payload, label }: any) {
    if (!active || !payload?.length) return null
    return (
        <div className="rounded-lg border bg-background px-3 py-2 shadow-md text-xs space-y-1">
            <p className="font-medium text-foreground">{label}</p>
            {payload.map((p: any) => (
                <div key={p.name} className="flex items-center gap-2">
                    <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: p.color }}
                    />
                    <span className="text-muted-foreground">{p.name}:</span>
                    <span className="font-semibold text-foreground">{p.value}</span>
                </div>
            ))}
        </div>
    )
}

// ─── Recruitment Funnel Visualization ─────────────────────────────────────────

interface FunnelStage {
    stage: string
    count: number
    conversion_rate: number
}

function RecruitmentFunnelSection({ loading }: { loading: boolean }) {
    const { data: funnelData, isLoading: funnelLoading } = useRecruitmentFunnel()

    const stages: FunnelStage[] = (funnelData as any)?.stages ?? []
    const isLoadingState = loading || funnelLoading

    return (
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
            <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                    <CardTitle className="text-base font-semibold">Recruitment Funnel</CardTitle>
                </div>
                <CardDescription className="text-xs">
                    Applicant flow through each hiring stage
                </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
                {isLoadingState ? (
                    <div className="space-y-3">
                        {Array.from({ length: 5 }).map((_, i) => (
                            <div key={i} className="flex items-center gap-3">
                                <Skeleton className="h-4 w-20 shrink-0" />
                                <Skeleton
                                    className="h-9 rounded-md"
                                    style={{ width: `${FUNNEL_WIDTHS[i] ?? 40}%` }}
                                />
                                <Skeleton className="h-4 w-12 shrink-0" />
                            </div>
                        ))}
                    </div>
                ) : stages.length === 0 ? (
                    <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                        No funnel data available.
                    </div>
                ) : (
                    <div className="space-y-2">
                        {stages.map((stage, idx) => {
                            const width = FUNNEL_WIDTHS[idx] ?? Math.max(20, 100 - idx * 10)
                            const color = COLORS[idx % COLORS.length]
                            const pct = Math.round((stage.conversion_rate ?? 0) * 100)

                            return (
                                <motion.div
                                    key={stage.stage}
                                    variants={itemVariants}
                                    className="flex flex-col items-center gap-0.5"
                                >
                                    <div className="w-full flex items-center gap-3">
                                        <span className="w-24 shrink-0 text-right text-xs font-medium text-muted-foreground capitalize">
                                            {stage.stage.replace(/_/g, " ")}
                                        </span>
                                        <div className="flex-1 flex items-center">
                                            <div
                                                className="relative flex items-center justify-center rounded-md py-2 transition-all duration-700"
                                                style={{
                                                    width: `${width}%`,
                                                    backgroundColor: `${color}22`,
                                                    borderLeft: `3px solid ${color}`,
                                                }}
                                            >
                                                <span
                                                    className="text-xs font-bold"
                                                    style={{ color }}
                                                >
                                                    {stage.count.toLocaleString()}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="w-16 shrink-0 text-right">
                                            <Badge
                                                variant="outline"
                                                className="text-[10px] font-medium px-1.5 py-0"
                                                style={{ color, borderColor: `${color}55` }}
                                            >
                                                {pct}%
                                            </Badge>
                                        </div>
                                    </div>
                                    {idx < stages.length - 1 && (
                                        <div className="w-full flex justify-center">
                                            <div className="h-3 w-px bg-border" />
                                        </div>
                                    )}
                                </motion.div>
                            )
                        })}
                    </div>
                )}
            </CardContent>
        </Card>
    )
}

// ─── Key Insights Panel ───────────────────────────────────────────────────────

interface InsightsProps {
    offerAcceptanceRate: number
    avgTimeToHire: number
    totalHired: number
    periodMonths: number
    loading: boolean
}

function KeyInsightsPanel({
    offerAcceptanceRate,
    avgTimeToHire,
    totalHired,
    periodMonths,
    loading,
}: InsightsProps) {
    const acceptancePct = Math.round(offerAcceptanceRate * 100)
    const avgDays = Math.round(avgTimeToHire)

    function acceptanceStatus() {
        if (acceptancePct > 80) return { label: "Excellent", color: "text-emerald-600", bg: "bg-emerald-50", icon: CheckCircle2 }
        if (acceptancePct > 60) return { label: "Moderate", color: "text-amber-600", bg: "bg-amber-50", icon: AlertTriangle }
        return { label: "Needs Attention", color: "text-red-600", bg: "bg-red-50", icon: AlertTriangle }
    }

    function timeStatus() {
        if (avgDays < 14) return { label: "Fast", color: "text-emerald-600", bg: "bg-emerald-50", icon: CheckCircle2 }
        if (avgDays < 30) return { label: "Average", color: "text-amber-600", bg: "bg-amber-50", icon: AlertTriangle }
        return { label: "Slow", color: "text-red-600", bg: "bg-red-50", icon: AlertTriangle }
    }

    const acc = acceptanceStatus()
    const time = timeStatus()

    return (
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50 h-full">
            <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Key Insights</CardTitle>
                <CardDescription className="text-xs">
                    Performance indicators for the selected period
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-2">
                {loading ? (
                    <>
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="space-y-1.5">
                                <Skeleton className="h-4 w-32" />
                                <Skeleton className="h-10 w-full rounded-lg" />
                            </div>
                        ))}
                    </>
                ) : (
                    <>
                        {/* Offer Acceptance */}
                        <div className="space-y-1.5">
                            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                Offer Acceptance Rate
                            </p>
                            <div
                                className={`flex items-center justify-between rounded-lg px-3 py-2.5 ${acc.bg}`}
                            >
                                <div className="flex items-center gap-2">
                                    <acc.icon className={`h-4 w-4 ${acc.color}`} />
                                    <span className={`text-sm font-semibold ${acc.color}`}>
                                        {acc.label}
                                    </span>
                                </div>
                                <span className={`text-lg font-bold ${acc.color}`}>
                                    {acceptancePct}%
                                </span>
                            </div>
                        </div>

                        <Separator />

                        {/* Time to Hire */}
                        <div className="space-y-1.5">
                            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                Avg. Time to Hire
                            </p>
                            <div
                                className={`flex items-center justify-between rounded-lg px-3 py-2.5 ${time.bg}`}
                            >
                                <div className="flex items-center gap-2">
                                    <time.icon className={`h-4 w-4 ${time.color}`} />
                                    <span className={`text-sm font-semibold ${time.color}`}>
                                        {time.label}
                                    </span>
                                </div>
                                <span className={`text-lg font-bold ${time.color}`}>
                                    {avgDays}d
                                </span>
                            </div>
                        </div>

                        <Separator />

                        {/* Summary Stats */}
                        <div className="space-y-2">
                            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                Period Summary
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                                <div className="rounded-lg bg-muted/50 px-3 py-2 text-center">
                                    <p className="text-xs text-muted-foreground">Total Hired</p>
                                    <p className="text-xl font-bold text-foreground">
                                        {totalHired.toLocaleString()}
                                    </p>
                                </div>
                                <div className="rounded-lg bg-muted/50 px-3 py-2 text-center">
                                    <p className="text-xs text-muted-foreground">Months</p>
                                    <p className="text-xl font-bold text-foreground">
                                        {periodMonths}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Benchmark reference */}
                        <div className="rounded-lg border border-dashed border-border px-3 py-2.5 space-y-1.5">
                            <p className="text-xs font-medium text-muted-foreground">Benchmarks</p>
                            <div className="flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">Acceptance Rate</span>
                                <div className="flex gap-1.5">
                                    <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-200 px-1.5 py-0">
                                        &gt;80% Good
                                    </Badge>
                                    <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-200 px-1.5 py-0">
                                        &gt;60% OK
                                    </Badge>
                                </div>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">Time to Hire</span>
                                <div className="flex gap-1.5">
                                    <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-200 px-1.5 py-0">
                                        &lt;14d Fast
                                    </Badge>
                                    <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-200 px-1.5 py-0">
                                        &lt;30d Avg
                                    </Badge>
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BoardHiringMetricsPage() {
    const [period, setPeriod] = useState<Period>(6)

    const { data: metrics, isLoading } = useHiringMetrics(period)

    const totalHired = metrics?.total_hired ?? 0
    const avgDays = metrics?.avg_time_to_hire_days ?? 0
    const acceptanceRate = metrics?.offer_acceptance_rate ?? 0
    const periodMonths = metrics?.period_months ?? period
    const byMonth = metrics?.by_month ?? []

    const areaChartData = byMonth.map((m) => ({
        month: m.month,
        hired: m.hired,
    }))

    const barChartData = byMonth.map((m) => ({
        month: m.month,
        avg_days: Number((m.avg_days ?? 0).toFixed(1)),
    }))

    return (
        <div className="flex flex-col gap-8 p-6 md:p-8">
            {/* ── Header ─────────────────────────────────────────────────────── */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        Hiring Metrics
                    </h1>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                        Board-level hiring performance and recruitment funnel insights
                    </p>
                </div>

                {/* Period Selector */}
                <div className="flex items-center gap-1.5 rounded-lg border bg-muted/40 p-1 shrink-0">
                    <Filter className="ml-2 h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    {PERIOD_OPTIONS.map((opt) => (
                        <Button
                            key={opt.value}
                            variant={period === opt.value ? "default" : "ghost"}
                            size="sm"
                            className="h-7 px-3 text-xs"
                            onClick={() => setPeriod(opt.value)}
                        >
                            {opt.label}
                        </Button>
                    ))}
                </div>
            </div>

            {/* ── KPI Cards ──────────────────────────────────────────────────── */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
                <motion.div variants={itemVariants}>
                    <KpiCard
                        title="Total Hired"
                        value={totalHired}
                        subtitle={`Last ${period} months`}
                        icon={UserCheck}
                        iconColor="text-emerald-600"
                        iconBg="bg-emerald-50"
                        loading={isLoading}
                    />
                </motion.div>
                <motion.div variants={itemVariants}>
                    <KpiCard
                        title="Avg. Time to Hire"
                        value={isLoading ? "—" : `${avgDays.toFixed(1)} days`}
                        subtitle="Application to offer"
                        icon={Clock}
                        iconColor="text-blue-600"
                        iconBg="bg-blue-50"
                        loading={isLoading}
                    />
                </motion.div>
                <motion.div variants={itemVariants}>
                    <KpiCard
                        title="Offer Acceptance Rate"
                        value={isLoading ? "—" : `${(acceptanceRate * 100).toFixed(1)}%`}
                        subtitle="Accepted / Total offers"
                        icon={TrendingUp}
                        iconColor="text-violet-600"
                        iconBg="bg-violet-50"
                        loading={isLoading}
                    />
                </motion.div>
                <motion.div variants={itemVariants}>
                    <KpiCard
                        title="Active Period"
                        value={isLoading ? "—" : `${periodMonths} months`}
                        subtitle="Analysis window"
                        icon={Calendar}
                        iconColor="text-amber-600"
                        iconBg="bg-amber-50"
                        loading={isLoading}
                    />
                </motion.div>
            </motion.div>

            {/* ── Charts + Insights Row ───────────────────────────────────────── */}
            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                <div className="space-y-6">
                    {/* Area Chart: Monthly Hires Trend */}
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={`area-${period}`}
                            variants={itemVariants}
                            initial="hidden"
                            animate="visible"
                        >
                            <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
                                <CardHeader className="pb-0">
                                    <CardTitle className="text-base font-semibold">
                                        Monthly Hires Trend
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Number of employees hired per month over the last {period} months
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="pt-4">
                                    {isLoading ? (
                                        <Skeleton className="h-64 w-full rounded-lg" />
                                    ) : areaChartData.length === 0 ? (
                                        <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                                            No monthly hiring data available.
                                        </div>
                                    ) : (
                                        <ResponsiveContainer width="100%" height={256}>
                                            <AreaChart
                                                data={areaChartData}
                                                margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                                            >
                                                <defs>
                                                    <linearGradient
                                                        id="hmGradHired"
                                                        x1="0"
                                                        y1="0"
                                                        x2="0"
                                                        y2="1"
                                                    >
                                                        <stop
                                                            offset="5%"
                                                            stopColor="#6366f1"
                                                            stopOpacity={0.3}
                                                        />
                                                        <stop
                                                            offset="95%"
                                                            stopColor="#6366f1"
                                                            stopOpacity={0.02}
                                                        />
                                                    </linearGradient>
                                                </defs>
                                                <CartesianGrid
                                                    strokeDasharray="3 3"
                                                    stroke="hsl(var(--border))"
                                                    strokeOpacity={0.5}
                                                    vertical={false}
                                                />
                                                <XAxis
                                                    dataKey="month"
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
                                                <Tooltip content={<ChartTooltip />} />
                                                <Area
                                                    type="monotone"
                                                    dataKey="hired"
                                                    name="Hires"
                                                    stroke="#6366f1"
                                                    strokeWidth={2.5}
                                                    fill="url(#hmGradHired)"
                                                    dot={{
                                                        fill: "#6366f1",
                                                        strokeWidth: 0,
                                                        r: 3,
                                                    }}
                                                    activeDot={{ r: 5, strokeWidth: 0 }}
                                                />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    )}
                                </CardContent>
                            </Card>
                        </motion.div>
                    </AnimatePresence>

                    {/* Bar Chart: Avg Days to Hire per Month */}
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={`bar-${period}`}
                            variants={itemVariants}
                            initial="hidden"
                            animate="visible"
                        >
                            <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
                                <CardHeader className="pb-0">
                                    <CardTitle className="text-base font-semibold">
                                        Avg. Days to Hire by Month
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Average calendar days from application to hire per month
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="pt-4">
                                    {isLoading ? (
                                        <Skeleton className="h-56 w-full rounded-lg" />
                                    ) : barChartData.length === 0 ? (
                                        <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
                                            No data available.
                                        </div>
                                    ) : (
                                        <ResponsiveContainer width="100%" height={224}>
                                            <BarChart
                                                data={barChartData}
                                                margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                                            >
                                                <CartesianGrid
                                                    strokeDasharray="3 3"
                                                    stroke="hsl(var(--border))"
                                                    strokeOpacity={0.5}
                                                    vertical={false}
                                                />
                                                <XAxis
                                                    dataKey="month"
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
                                                    unit="d"
                                                />
                                                <Tooltip
                                                    content={<ChartTooltip />}
                                                    cursor={{
                                                        fill: "hsl(var(--muted))",
                                                        opacity: 0.4,
                                                    }}
                                                />
                                                <Legend
                                                    iconType="square"
                                                    iconSize={10}
                                                    wrapperStyle={{
                                                        fontSize: 12,
                                                        paddingTop: 8,
                                                    }}
                                                />
                                                <Bar
                                                    dataKey="avg_days"
                                                    name="Avg Days to Hire"
                                                    fill="#8b5cf6"
                                                    radius={[4, 4, 0, 0]}
                                                    maxBarSize={52}
                                                />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    )}
                                </CardContent>
                            </Card>
                        </motion.div>
                    </AnimatePresence>

                    {/* Recruitment Funnel */}
                    <motion.div variants={itemVariants} initial="hidden" animate="visible">
                        <RecruitmentFunnelSection loading={isLoading} />
                    </motion.div>
                </div>

                {/* Key Insights Panel */}
                <motion.div variants={itemVariants} initial="hidden" animate="visible">
                    <KeyInsightsPanel
                        offerAcceptanceRate={acceptanceRate}
                        avgTimeToHire={avgDays}
                        totalHired={totalHired}
                        periodMonths={periodMonths}
                        loading={isLoading}
                    />
                </motion.div>
            </div>
        </div>
    )
}
