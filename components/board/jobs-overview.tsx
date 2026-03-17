"use client"

import * as React from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
    AreaChart,
    Area,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
} from "recharts"
import {
    Briefcase,
    Users,
    UserCheck,
    TrendingUp,
    Clock,
    BarChart2,
    AlertCircle,
    ChevronRight,
    Activity,
    Target,
    Layers,
    RefreshCw,
    Filter,
} from "lucide-react"
import { toast } from "sonner"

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
import { Input } from "@/components/ui/input"

import {
    useAdminStats,
    useHiringMetrics,
    useFunnelAnalytics,
} from "@/hooks"

// ─────────────────────────────────────────────────────────────────────────────
// Animation variants
// ─────────────────────────────────────────────────────────────────────────────

const containerVariants = {
    hidden:  { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
}

const itemVariants = {
    hidden:  { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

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

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function getConversionColor(rate: number): string {
    if (rate > 50) return "text-emerald-600 dark:text-emerald-400"
    if (rate > 25) return "text-amber-600 dark:text-amber-400"
    return "text-rose-600 dark:text-rose-400"
}

function getConversionBadgeVariant(rate: number): "default" | "secondary" | "destructive" | "outline" {
    if (rate > 50) return "default"
    if (rate > 25) return "secondary"
    return "destructive"
}

function getConversionLabel(rate: number): string {
    if (rate > 50) return "Healthy"
    if (rate > 25) return "Moderate"
    return "Low"
}

// ─────────────────────────────────────────────────────────────────────────────
// Skeleton loaders
// ─────────────────────────────────────────────────────────────────────────────

function KpiCardSkeleton() {
    return (
        <Card>
            <CardHeader>
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-8 w-20 mt-2" />
            </CardHeader>
            <CardContent>
                <Skeleton className="h-3 w-40" />
            </CardContent>
        </Card>
    )
}

function ChartSkeleton({ height = 280 }: { height?: number }) {
    return (
        <div className="w-full animate-pulse rounded-lg bg-muted" style={{ height }} />
    )
}

function FunnelSkeleton() {
    return (
        <div className="flex flex-col items-center gap-2 py-4">
            {[90, 75, 60, 45, 30].map((w, i) => (
                <Skeleton key={i} className="rounded" style={{ width: `${w}%`, height: 48 }} />
            ))}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Empty state
// ─────────────────────────────────────────────────────────────────────────────

function EmptyState({
    icon: Icon,
    title,
    description,
}: {
    icon: React.ElementType
    title: string
    description: string
}) {
    return (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="rounded-full bg-muted p-4">
                <Icon className="h-8 w-8 text-muted-foreground" />
            </div>
            <div>
                <p className="font-medium text-foreground">{title}</p>
                <p className="text-sm text-muted-foreground mt-1 max-w-xs">{description}</p>
            </div>
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// KPI Stat Card
// ─────────────────────────────────────────────────────────────────────────────

interface KpiCardProps {
    title: string
    value: string | number
    subtitle: string
    icon: React.ElementType
    color: string
    trend?: string
    trendUp?: boolean
}

function KpiCard({ title, value, subtitle, icon: Icon, color, trend, trendUp }: KpiCardProps) {
    return (
        <motion.div variants={itemVariants}>
            <Card className="relative overflow-hidden">
                <div
                    className="absolute inset-0 opacity-5"
                    style={{ background: `linear-gradient(135deg, ${color} 0%, transparent 60%)` }}
                />
                <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                        <CardDescription className="text-xs font-medium uppercase tracking-wide">
                            {title}
                        </CardDescription>
                        <div
                            className="rounded-lg p-2"
                            style={{ backgroundColor: `${color}20` }}
                        >
                            <Icon className="h-4 w-4" style={{ color }} />
                        </div>
                    </div>
                    <CardTitle className="text-2xl font-bold tabular-nums mt-1">
                        {value}
                    </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                    <div className="flex items-center gap-2">
                        <p className="text-xs text-muted-foreground">{subtitle}</p>
                        {trend && (
                            <Badge
                                variant="outline"
                                className={`text-xs ${trendUp ? "text-emerald-600 border-emerald-200" : "text-rose-600 border-rose-200"}`}
                            >
                                {trend}
                            </Badge>
                        )}
                    </div>
                </CardContent>
            </Card>
        </motion.div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Funnel Visualization
// ─────────────────────────────────────────────────────────────────────────────

interface FunnelStage {
    stage: string
    count: number
    conversion_rate: number | null
}

function FunnelVisualization({ stages }: { stages: FunnelStage[] }) {
    if (!stages || stages.length === 0) {
        return (
            <EmptyState
                icon={Layers}
                title="No funnel data available"
                description="Select a specific job or wait for applications to start flowing through the pipeline."
            />
        )
    }

    const maxCount = Math.max(...stages.map((s) => s.count), 1)

    return (
        <div className="flex flex-col items-center gap-1 w-full py-2">
            {stages.map((stage, index) => {
                const widthPct = Math.max(30, Math.round((stage.count / maxCount) * 100))
                const opacity = 1 - (index * 0.08)
                const bgColor = COLORS[index % COLORS.length]

                return (
                    <React.Fragment key={stage.stage}>
                        <div
                            className="relative flex items-center justify-between px-4 rounded transition-all"
                            style={{
                                width:           `${widthPct}%`,
                                minWidth:        220,
                                height:          52,
                                backgroundColor: bgColor,
                                opacity,
                            }}
                        >
                            <div className="flex items-center gap-2">
                                <span className="text-white text-xs font-semibold uppercase tracking-wide truncate max-w-[120px]">
                                    {stage.stage}
                                </span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                                <span className="text-white text-sm font-bold tabular-nums">
                                    {stage.count.toLocaleString()}
                                </span>
                                <Badge
                                    className="text-xs bg-white/20 text-white border-white/30 hover:bg-white/30"
                                    variant="outline"
                                >
                                    {(stage.conversion_rate ?? 0).toFixed(1)}%
                                </Badge>
                            </div>
                        </div>
                        {index < stages.length - 1 && (
                            <div className="flex justify-center">
                                <ChevronRight
                                    className="rotate-90 text-muted-foreground/40"
                                    size={16}
                                />
                            </div>
                        )}
                    </React.Fragment>
                )
            })}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Insight callout card
// ─────────────────────────────────────────────────────────────────────────────

interface InsightCardProps {
    icon: React.ElementType
    title: string
    value: string
    description: string
    color: string
}

function InsightCard({ icon: Icon, title, value, description, color }: InsightCardProps) {
    return (
        <motion.div variants={itemVariants}>
            <Card className="border-l-4" style={{ borderLeftColor: color }}>
                <CardContent className="pt-4 pb-4">
                    <div className="flex items-start gap-3">
                        <div className="rounded-md p-2 mt-0.5" style={{ backgroundColor: `${color}15` }}>
                            <Icon className="h-4 w-4" style={{ color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                {title}
                            </p>
                            <p className="text-xl font-bold tabular-nums mt-0.5">{value}</p>
                            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                {description}
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </motion.div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Custom tooltip for recharts
// ─────────────────────────────────────────────────────────────────────────────

function CustomTooltip({
    active,
    payload,
    label,
}: {
    active?: boolean
    payload?: Array<{ name: string; value: number; color: string }>
    label?: string
}) {
    if (!active || !payload?.length) return null
    return (
        <div className="rounded-lg border bg-background p-3 shadow-md text-sm">
            <p className="font-medium mb-1 text-foreground">{label}</p>
            {payload.map((entry) => (
                <div key={entry.name} className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                    <span className="text-muted-foreground capitalize">{entry.name}:</span>
                    <span className="font-semibold tabular-nums">{entry.value}</span>
                </div>
            ))}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export default function BoardJobsOverviewPage() {
    const [selectedMonths, setSelectedMonths] = React.useState<string>("6")
    const [activeTab, setActiveTab]           = React.useState("overview")
    const [stageFilter, setStageFilter]       = React.useState("")

    // Data hooks
    const {
        data:      adminStats,
        isLoading: statsLoading,
        isError:   statsError,
        refetch:   refetchStats,
    } = useAdminStats()

    const {
        data:      hiringMetrics,
        isLoading: metricsLoading,
        isError:   metricsError,
        refetch:   refetchMetrics,
    } = useHiringMetrics(Number(selectedMonths))

    const {
        data:      funnelData,
        isLoading: funnelLoading,
        isError:   funnelError,
        refetch:   refetchFunnel,
    } = useFunnelAnalytics()

    // Handle errors with toasts
    React.useEffect(() => {
        if (statsError)   toast.error("Failed to load admin statistics")
        if (metricsError) toast.error("Failed to load hiring metrics")
        if (funnelError)  toast.error("Failed to load funnel analytics")
    }, [statsError, metricsError, funnelError])

    const handleRefresh = React.useCallback(() => {
        refetchStats()
        refetchMetrics()
        refetchFunnel()
        toast.success("Data refreshed successfully")
    }, [refetchStats, refetchMetrics, refetchFunnel])

    // Derived data
    const stages = React.useMemo(
        () => (funnelData?.stages ?? []) as FunnelStage[],
        [funnelData]
    )

    const byMonthData = React.useMemo(
        () => hiringMetrics?.by_month ?? [],
        [hiringMetrics]
    )

    const filteredStages = React.useMemo(() => {
        if (!stageFilter.trim()) return stages
        return stages.filter((s) =>
            s.stage.toLowerCase().includes(stageFilter.toLowerCase())
        )
    }, [stages, stageFilter])

    const pipelineHealthScore = React.useMemo(() => {
        if (!stages.length) return 0
        const avg = stages.reduce((sum, s) => sum + (s.conversion_rate ?? 0), 0) / stages.length
        return Math.round(avg)
    }, [stages])

    const conversionBenchmark = React.useMemo(() => {
        if (!stages.length) return "N/A"
        const last = stages[stages.length - 1]
        return last ? `${(last.conversion_rate ?? 0).toFixed(1)}%` : "N/A"
    }, [stages])

    // ─── KPI values ──────────────────────────────────────────────────────────

    const kpiCards: KpiCardProps[] = [
        {
            title:    "Active Jobs",
            value:    statsLoading ? "—" : (adminStats?.active_jobs ?? 0).toLocaleString(),
            subtitle: "Open positions across all departments",
            icon:     Briefcase,
            color:    COLORS[0],
        },
        {
            title:    "Total Applications",
            value:    statsLoading ? "—" : (adminStats?.total_applications ?? 0).toLocaleString(),
            subtitle: "All-time application submissions",
            icon:     Users,
            color:    COLORS[1],
        },
        {
            title:    "Hired This Month",
            value:    statsLoading ? "—" : (adminStats?.hired_this_month ?? 0).toLocaleString(),
            subtitle: "Successful placements in current month",
            icon:     UserCheck,
            color:    COLORS[5],
            trendUp:  true,
        },
        {
            title:    "Offer Acceptance Rate",
            value:    metricsLoading
                ? "—"
                : `${((hiringMetrics?.offer_acceptance_rate ?? 0) * 100).toFixed(1)}%`,
            subtitle: "Offers extended vs. offers accepted",
            icon:     TrendingUp,
            color:    COLORS[4],
            trendUp:  (hiringMetrics?.offer_acceptance_rate ?? 0) >= 0.7,
        },
        {
            title:    "Avg Time to Hire",
            value:    metricsLoading
                ? "—"
                : `${hiringMetrics?.avg_time_to_hire_days ?? 0}d`,
            subtitle: `Based on last ${selectedMonths} months of data`,
            icon:     Clock,
            color:    COLORS[6],
        },
    ]

    // ─── Insight callouts ────────────────────────────────────────────────────

    const insights: InsightCardProps[] = [
        {
            icon:        Clock,
            title:       "Time to Fill",
            value:       metricsLoading ? "Loading…" : `${hiringMetrics?.avg_time_to_hire_days ?? 0} days`,
            description: "Average calendar days from job posting to accepted offer. Industry benchmark is 36–42 days.",
            color:       COLORS[6],
        },
        {
            icon:        Activity,
            title:       "Pipeline Health",
            value:       funnelLoading ? "Loading…" : `${pipelineHealthScore}%`,
            description: "Average stage conversion rate across your full recruitment funnel.",
            color:       pipelineHealthScore > 50 ? COLORS[5] : pipelineHealthScore > 25 ? COLORS[4] : COLORS[7],
        },
        {
            icon:        Target,
            title:       "Conversion Benchmark",
            value:       funnelLoading ? "Loading…" : conversionBenchmark,
            description: "Final-stage conversion rate — the percentage of initial applicants who receive an offer.",
            color:       COLORS[3],
        },
    ]

    // ─── Render ───────────────────────────────────────────────────────────────

    return (
        <div className="min-h-screen bg-background">
            <div className="container mx-auto max-w-screen-xl px-4 py-8 space-y-8">

                {/* ── Page Header ── */}
                <motion.div
                    initial="hidden"
                    animate="visible"
                    variants={containerVariants}
                    className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between"
                >
                    <motion.div variants={itemVariants}>
                        <div className="flex items-center gap-2 mb-1">
                            <div className="h-8 w-1 rounded-full bg-primary" />
                            <h1 className="text-2xl font-bold tracking-tight">Jobs Overview</h1>
                        </div>
                        <p className="text-sm text-muted-foreground pl-3">
                            Board-level recruitment performance and pipeline analytics
                        </p>
                    </motion.div>

                    <motion.div variants={itemVariants} className="flex items-center gap-2">
                        <Select value={selectedMonths} onValueChange={setSelectedMonths}>
                            <SelectTrigger className="w-36 h-8 text-xs">
                                <SelectValue placeholder="Period" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="3">Last 3 months</SelectItem>
                                <SelectItem value="6">Last 6 months</SelectItem>
                                <SelectItem value="12">Last 12 months</SelectItem>
                                <SelectItem value="24">Last 24 months</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleRefresh}
                            className="h-8 gap-1.5 text-xs"
                        >
                            <RefreshCw className="h-3 w-3" />
                            Refresh
                        </Button>
                    </motion.div>
                </motion.div>

                <Separator />

                {/* ── KPI Cards ── */}
                <motion.div
                    initial="hidden"
                    animate="visible"
                    variants={containerVariants}
                    className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
                >
                    {statsLoading || metricsLoading
                        ? Array.from({ length: 5 }).map((_, i) => <KpiCardSkeleton key={i} />)
                        : kpiCards.map((card) => (
                            <KpiCard key={card.title} {...card} />
                        ))
                    }
                </motion.div>

                {/* ── Main Tabs ── */}
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                    <TabsList className="h-9 text-xs">
                        <TabsTrigger value="overview">Overview</TabsTrigger>
                        <TabsTrigger value="funnel">Recruitment Funnel</TabsTrigger>
                        <TabsTrigger value="metrics">Stage Metrics</TabsTrigger>
                    </TabsList>

                    {/* ────────────────────── TAB: Overview ────────────────────── */}
                    <TabsContent value="overview" className="mt-6 space-y-6">
                        <motion.div
                            initial="hidden"
                            animate="visible"
                            variants={containerVariants}
                            className="grid grid-cols-1 gap-6 lg:grid-cols-2"
                        >
                            {/* ── Hiring Trend Area Chart ── */}
                            <motion.div variants={itemVariants}>
                                <Card>
                                    <CardHeader>
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <CardTitle className="text-base">Hiring Trend</CardTitle>
                                                <CardDescription className="mt-0.5">
                                                    Monthly hires over the selected period
                                                </CardDescription>
                                            </div>
                                            <Badge variant="outline" className="text-xs gap-1">
                                                <TrendingUp className="h-3 w-3" />
                                                {selectedMonths}mo
                                            </Badge>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        {metricsLoading ? (
                                            <ChartSkeleton height={260} />
                                        ) : byMonthData.length === 0 ? (
                                            <EmptyState
                                                icon={BarChart2}
                                                title="No trend data"
                                                description="No monthly hiring data is available for the selected period."
                                            />
                                        ) : (
                                            <ResponsiveContainer width="100%" height={260}>
                                                <AreaChart
                                                    data={byMonthData}
                                                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                                                >
                                                    <defs>
                                                        <linearGradient id="hiringGrad" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="5%"  stopColor={COLORS[0]} stopOpacity={0.3} />
                                                            <stop offset="95%" stopColor={COLORS[0]} stopOpacity={0.02} />
                                                        </linearGradient>
                                                    </defs>
                                                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                                    <XAxis
                                                        dataKey="month"
                                                        tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                    />
                                                    <YAxis
                                                        tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                        allowDecimals={false}
                                                    />
                                                    <Tooltip content={<CustomTooltip />} />
                                                    <Area
                                                        type="monotone"
                                                        dataKey="hired"
                                                        stroke={COLORS[0]}
                                                        strokeWidth={2}
                                                        fill="url(#hiringGrad)"
                                                        dot={{ fill: COLORS[0], r: 3 }}
                                                        activeDot={{ r: 5 }}
                                                        name="Hired"
                                                    />
                                                </AreaChart>
                                            </ResponsiveContainer>
                                        )}
                                    </CardContent>
                                </Card>
                            </motion.div>

                            {/* ── Applications Pipeline Bar Chart ── */}
                            <motion.div variants={itemVariants}>
                                <Card>
                                    <CardHeader>
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <CardTitle className="text-base">Applications Pipeline</CardTitle>
                                                <CardDescription className="mt-0.5">
                                                    Volume of applicants per funnel stage
                                                </CardDescription>
                                            </div>
                                            <Badge variant="outline" className="text-xs">
                                                {stages.length} stages
                                            </Badge>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        {funnelLoading ? (
                                            <ChartSkeleton height={260} />
                                        ) : stages.length === 0 ? (
                                            <EmptyState
                                                icon={Layers}
                                                title="No pipeline data"
                                                description="Pipeline stage data will appear once applications are received."
                                            />
                                        ) : (
                                            <ResponsiveContainer width="100%" height={260}>
                                                <BarChart
                                                    data={stages}
                                                    layout="vertical"
                                                    margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                                                >
                                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                                                    <XAxis
                                                        type="number"
                                                        tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                        allowDecimals={false}
                                                    />
                                                    <YAxis
                                                        type="category"
                                                        dataKey="stage"
                                                        width={90}
                                                        tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                    />
                                                    <Tooltip content={<CustomTooltip />} />
                                                    <Bar dataKey="count" radius={[0, 4, 4, 0]} name="Count">
                                                        {stages.map((_, index) => (
                                                            <Cell
                                                                key={`cell-${index}`}
                                                                fill={COLORS[index % COLORS.length]}
                                                            />
                                                        ))}
                                                    </Bar>
                                                </BarChart>
                                            </ResponsiveContainer>
                                        )}
                                    </CardContent>
                                </Card>
                            </motion.div>
                        </motion.div>

                        {/* ── Insight Cards ── */}
                        <motion.div
                            initial="hidden"
                            animate="visible"
                            variants={containerVariants}
                            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
                        >
                            {insights.map((insight) => (
                                <InsightCard key={insight.title} {...insight} />
                            ))}
                        </motion.div>
                    </TabsContent>

                    {/* ────────────────────── TAB: Funnel ────────────────────── */}
                    <TabsContent value="funnel" className="mt-6">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key="funnel-tab"
                                initial="hidden"
                                animate="visible"
                                exit={{ opacity: 0 }}
                                variants={containerVariants}
                                className="grid grid-cols-1 gap-6 lg:grid-cols-3"
                            >
                                {/* Funnel Visualization */}
                                <motion.div variants={itemVariants} className="lg:col-span-2">
                                    <Card className="h-full">
                                        <CardHeader>
                                            <CardTitle className="text-base">Recruitment Funnel</CardTitle>
                                            <CardDescription>
                                                Visual representation of candidate flow across all stages.
                                                Width reflects relative volume.
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            <ScrollArea className="h-[420px] pr-2">
                                                {funnelLoading ? (
                                                    <FunnelSkeleton />
                                                ) : (
                                                    <FunnelVisualization stages={stages} />
                                                )}
                                            </ScrollArea>
                                        </CardContent>
                                    </Card>
                                </motion.div>

                                {/* Funnel Pie + Summary */}
                                <motion.div variants={itemVariants} className="flex flex-col gap-4">
                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="text-base">Stage Distribution</CardTitle>
                                            <CardDescription>Percentage breakdown by stage</CardDescription>
                                        </CardHeader>
                                        <CardContent className="pb-2">
                                            {funnelLoading ? (
                                                <ChartSkeleton height={200} />
                                            ) : stages.length === 0 ? (
                                                <EmptyState
                                                    icon={AlertCircle}
                                                    title="No stages"
                                                    description="No stage data available yet."
                                                />
                                            ) : (
                                                <ResponsiveContainer width="100%" height={200}>
                                                    <PieChart>
                                                        <Pie
                                                            data={stages}
                                                            dataKey="count"
                                                            nameKey="stage"
                                                            cx="50%"
                                                            cy="50%"
                                                            innerRadius={48}
                                                            outerRadius={80}
                                                            paddingAngle={3}
                                                        >
                                                            {stages.map((_, index) => (
                                                                <Cell
                                                                    key={`pie-cell-${index}`}
                                                                    fill={COLORS[index % COLORS.length]}
                                                                />
                                                            ))}
                                                        </Pie>
                                                        <Tooltip
                                                            formatter={(value: number, name: string) => [
                                                                value.toLocaleString(),
                                                                name,
                                                            ]}
                                                            contentStyle={{
                                                                fontSize:     12,
                                                                borderRadius: 8,
                                                            }}
                                                        />
                                                        <Legend
                                                            formatter={(value) => (
                                                                <span className="text-xs text-muted-foreground">
                                                                    {value}
                                                                </span>
                                                            )}
                                                        />
                                                    </PieChart>
                                                </ResponsiveContainer>
                                            )}
                                        </CardContent>
                                    </Card>

                                    {/* Summary stats */}
                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="text-base">Funnel Summary</CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-3">
                                            {funnelLoading ? (
                                                Array.from({ length: 3 }).map((_, i) => (
                                                    <div key={i} className="space-y-1">
                                                        <Skeleton className="h-3 w-24" />
                                                        <Skeleton className="h-2 w-full" />
                                                    </div>
                                                ))
                                            ) : stages.length === 0 ? (
                                                <p className="text-sm text-muted-foreground text-center py-4">
                                                    No data
                                                </p>
                                            ) : (
                                                stages.slice(0, 5).map((stage, index) => (
                                                    <div key={stage.stage} className="space-y-1">
                                                        <div className="flex justify-between text-xs">
                                                            <span className="text-muted-foreground truncate max-w-[120px]">
                                                                {stage.stage}
                                                            </span>
                                                            <span className="font-medium tabular-nums">
                                                                {stage.count.toLocaleString()}
                                                            </span>
                                                        </div>
                                                        <Progress
                                                            value={stage.conversion_rate}
                                                            className="h-1.5"
                                                            style={
                                                                {
                                                                    "--progress-color": COLORS[index % COLORS.length],
                                                                } as React.CSSProperties
                                                            }
                                                        />
                                                    </div>
                                                ))
                                            )}
                                        </CardContent>
                                    </Card>
                                </motion.div>
                            </motion.div>
                        </AnimatePresence>
                    </TabsContent>

                    {/* ────────────────────── TAB: Stage Metrics ────────────────────── */}
                    <TabsContent value="metrics" className="mt-6">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key="metrics-tab"
                                initial="hidden"
                                animate="visible"
                                exit={{ opacity: 0 }}
                                variants={containerVariants}
                                className="space-y-4"
                            >
                                <motion.div variants={itemVariants}>
                                    <Card>
                                        <CardHeader>
                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                                <div>
                                                    <CardTitle className="text-base">Key Metrics by Stage</CardTitle>
                                                    <CardDescription className="mt-0.5">
                                                        Detailed conversion rates across each recruitment stage.
                                                        Color indicates health: green &gt; 50%, yellow &gt; 25%, red otherwise.
                                                    </CardDescription>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Filter className="h-3.5 w-3.5 text-muted-foreground" />
                                                    <Input
                                                        placeholder="Filter stages…"
                                                        value={stageFilter}
                                                        onChange={(e) => setStageFilter(e.target.value)}
                                                        className="h-8 w-44 text-xs"
                                                    />
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent>
                                            {funnelLoading ? (
                                                <div className="space-y-3">
                                                    {Array.from({ length: 5 }).map((_, i) => (
                                                        <div key={i} className="flex gap-4">
                                                            <Skeleton className="h-5 flex-1" />
                                                            <Skeleton className="h-5 w-24" />
                                                            <Skeleton className="h-5 w-28" />
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : filteredStages.length === 0 ? (
                                                <EmptyState
                                                    icon={AlertCircle}
                                                    title={stageFilter ? "No matching stages" : "No stage data"}
                                                    description={
                                                        stageFilter
                                                            ? `No stages match "${stageFilter}". Try a different search.`
                                                            : "Stage metrics will appear once the recruitment funnel has data."
                                                    }
                                                />
                                            ) : (
                                                <ScrollArea className="max-h-[480px]">
                                                    <Table>
                                                        <TableHeader>
                                                            <TableRow>
                                                                <TableHead className="text-xs">#</TableHead>
                                                                <TableHead className="text-xs">Stage</TableHead>
                                                                <TableHead className="text-xs text-right">Applications</TableHead>
                                                                <TableHead className="text-xs text-right">Conversion Rate</TableHead>
                                                                <TableHead className="text-xs">Health</TableHead>
                                                                <TableHead className="text-xs">Progress</TableHead>
                                                            </TableRow>
                                                        </TableHeader>
                                                        <TableBody>
                                                            {filteredStages.map((stage, index) => (
                                                                <TableRow key={stage.stage} className="group">
                                                                    <TableCell className="text-xs text-muted-foreground w-8">
                                                                        {index + 1}
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        <div className="flex items-center gap-2">
                                                                            <div
                                                                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                                                                style={{
                                                                                    backgroundColor: COLORS[index % COLORS.length],
                                                                                }}
                                                                            />
                                                                            <span className="text-sm font-medium">
                                                                                {stage.stage}
                                                                            </span>
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell className="text-right tabular-nums text-sm">
                                                                        {stage.count.toLocaleString()}
                                                                    </TableCell>
                                                                    <TableCell className="text-right">
                                                                        <span
                                                                            className={`text-sm font-semibold tabular-nums ${getConversionColor(stage.conversion_rate ?? 0)}`}
                                                                        >
                                                                            {(stage.conversion_rate ?? 0).toFixed(1)}%
                                                                        </span>
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        <Badge
                                                                            variant={getConversionBadgeVariant(stage.conversion_rate ?? 0)}
                                                                            className="text-xs"
                                                                        >
                                                                            {getConversionLabel(stage.conversion_rate ?? 0)}
                                                                        </Badge>
                                                                    </TableCell>
                                                                    <TableCell className="w-32">
                                                                        <Progress
                                                                            value={Math.min(stage.conversion_rate ?? 0, 100)}
                                                                            className="h-1.5"
                                                                        />
                                                                    </TableCell>
                                                                </TableRow>
                                                            ))}
                                                        </TableBody>
                                                    </Table>
                                                </ScrollArea>
                                            )}
                                        </CardContent>
                                    </Card>
                                </motion.div>

                                {/* Avg days per stage from hiring metrics */}
                                {!metricsLoading && byMonthData.length > 0 && (
                                    <motion.div variants={itemVariants}>
                                        <Card>
                                            <CardHeader>
                                                <CardTitle className="text-base">Average Days to Hire — Monthly</CardTitle>
                                                <CardDescription>
                                                    Trend of average hiring duration over the selected period
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent>
                                                <ResponsiveContainer width="100%" height={220}>
                                                    <BarChart
                                                        data={byMonthData}
                                                        margin={{ top: 4, right: 8, left: -16, bottom: 0 }}
                                                    >
                                                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                                        <XAxis
                                                            dataKey="month"
                                                            tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                                                            tickLine={false}
                                                            axisLine={false}
                                                        />
                                                        <YAxis
                                                            tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                                                            tickLine={false}
                                                            axisLine={false}
                                                            allowDecimals={false}
                                                            unit="d"
                                                        />
                                                        <Tooltip content={<CustomTooltip />} />
                                                        <Bar
                                                            dataKey="avg_days"
                                                            name="Avg Days"
                                                            fill={COLORS[6]}
                                                            radius={[4, 4, 0, 0]}
                                                        />
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            </CardContent>
                                        </Card>
                                    </motion.div>
                                )}

                                {/* Bottom insight cards (metrics tab) */}
                                <motion.div
                                    variants={containerVariants}
                                    className="grid grid-cols-1 gap-4 sm:grid-cols-3"
                                >
                                    {insights.map((insight) => (
                                        <InsightCard key={insight.title} {...insight} />
                                    ))}
                                </motion.div>
                            </motion.div>
                        </AnimatePresence>
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    )
}
