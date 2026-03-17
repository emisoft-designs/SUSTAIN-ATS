"use client"

import React, { useMemo } from "react"
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from "recharts"
import { motion, AnimatePresence } from "framer-motion"
import {
    Users,
    TrendingDown,
    AlertCircle,
    CheckCircle2,
    BarChart2,
} from "lucide-react"

import { useDiversityMetrics } from "@/hooks"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Progress } from "@/components/ui/progress"

// ─── Animation Variants ──────────────────────────────────────────────────────

const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
}

const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

// ─── Constants ───────────────────────────────────────────────────────────────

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

// ─── Types ───────────────────────────────────────────────────────────────────

interface ParsedDemographic {
    category: string
    demographic: string
    fullKey: string
}

interface CategoryData {
    category: string
    stages: Record<string, Record<string, number>>
    demographics: string[]
}

interface ChartRow {
    stage: string
    [demographic: string]: string | number
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseDemographicKey(key: string): ParsedDemographic {
    const parts = key.split("_")
    const category = parts[0]
    const demographic = parts.slice(1).join("_")
    return { category, demographic, fullKey: key }
}

function formatLabel(str: string): string {
    return str
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
}

function representationColor(index: number): {
    text: string
    ring: string
    badge: "default" | "secondary" | "destructive"
    label: string
} {
    if (index > 0.7)
        return {
            text: "text-emerald-600",
            ring: "#10b981",
            badge: "default",
            label: "Strong",
        }
    if (index > 0.4)
        return {
            text: "text-amber-500",
            ring: "#f59e0b",
            badge: "secondary",
            label: "Moderate",
        }
    return {
        text: "text-red-500",
        ring: "#ef4444",
        badge: "destructive",
        label: "Needs Attention",
    }
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function RepresentationGauge({ value }: { value: number }) {
    const pct = Math.round(value * 100)
    const style = representationColor(value)

    // SVG arc gauge
    const radius = 70
    const stroke = 10
    const normalised = value > 1 ? 1 : value < 0 ? 0 : value
    const circumference = Math.PI * radius // half-circle
    const dashOffset = circumference * (1 - normalised)

    return (
        <div className="flex flex-col items-center gap-3">
            <div className="relative w-48 h-28 flex items-end justify-center">
                <svg
                    width="192"
                    height="112"
                    viewBox="0 0 192 112"
                    className="absolute top-0 left-0"
                >
                    {/* track */}
                    <path
                        d="M 16 96 A 80 80 0 0 1 176 96"
                        fill="none"
                        stroke="#e5e7eb"
                        strokeWidth={stroke}
                        strokeLinecap="round"
                    />
                    {/* fill */}
                    <path
                        d="M 16 96 A 80 80 0 0 1 176 96"
                        fill="none"
                        stroke={style.ring}
                        strokeWidth={stroke}
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        style={{ transition: "stroke-dashoffset 1s ease" }}
                    />
                </svg>
                <div className="relative z-10 flex flex-col items-center pb-1">
                    <span className={`text-4xl font-bold ${style.text}`}>
                        {pct}%
                    </span>
                </div>
            </div>
            <div className="flex flex-col items-center gap-1">
                <span className="text-sm font-medium text-muted-foreground">
                    Representation Index
                </span>
                <Badge variant={style.badge}>{style.label}</Badge>
            </div>
        </div>
    )
}

function CategoryBarChart({
    data,
    demographics,
}: {
    data: ChartRow[]
    demographics: string[]
}) {
    return (
        <ResponsiveContainer width="100%" height={300}>
            <BarChart
                data={data}
                margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
            >
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis
                    dataKey="stage"
                    tick={{ fontSize: 12 }}
                    tickFormatter={formatLabel}
                />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                    formatter={(value: number, name: string) => [
                        value,
                        formatLabel(name),
                    ]}
                    labelFormatter={formatLabel}
                />
                <Legend formatter={formatLabel} />
                {demographics.map((demo, i) => (
                    <Bar
                        key={demo}
                        dataKey={demo}
                        stackId="a"
                        fill={COLORS[i % COLORS.length]}
                        radius={
                            i === demographics.length - 1
                                ? [4, 4, 0, 0]
                                : [0, 0, 0, 0]
                        }
                    />
                ))}
            </BarChart>
        </ResponsiveContainer>
    )
}

function CategorySummaryTable({
    data,
    demographics,
    stages,
}: {
    data: ChartRow[]
    demographics: string[]
    stages: string[]
}) {
    // For each demographic, compute total across all stages and percentage
    const totals: Record<string, number> = {}
    let grandTotal = 0

    for (const demo of demographics) {
        const sum = data.reduce(
            (acc, row) => acc + ((row[demo] as number) || 0),
            0
        )
        totals[demo] = sum
        grandTotal += sum
    }

    return (
        <div className="overflow-x-auto">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Demographic</TableHead>
                        {stages.map((s) => (
                            <TableHead key={s} className="text-center">
                                {formatLabel(s)}
                            </TableHead>
                        ))}
                        <TableHead className="text-center">Total</TableHead>
                        <TableHead className="text-center">Share %</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {demographics.map((demo, i) => {
                        const total = totals[demo]
                        const share =
                            grandTotal > 0
                                ? ((total / grandTotal) * 100).toFixed(1)
                                : "0.0"
                        return (
                            <TableRow key={demo}>
                                <TableCell>
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="inline-block w-2.5 h-2.5 rounded-full"
                                            style={{
                                                background:
                                                    COLORS[i % COLORS.length],
                                            }}
                                        />
                                        {formatLabel(demo)}
                                    </div>
                                </TableCell>
                                {stages.map((s) => {
                                    const row = data.find(
                                        (r) => r.stage === s
                                    )
                                    return (
                                        <TableCell
                                            key={s}
                                            className="text-center tabular-nums"
                                        >
                                            {row
                                                ? ((row[demo] as number) ?? 0)
                                                : 0}
                                        </TableCell>
                                    )
                                })}
                                <TableCell className="text-center font-medium tabular-nums">
                                    {total}
                                </TableCell>
                                <TableCell className="text-center">
                                    <div className="flex items-center gap-2 justify-center">
                                        <Progress
                                            value={parseFloat(share)}
                                            className="w-16 h-1.5"
                                        />
                                        <span className="text-xs tabular-nums">
                                            {share}%
                                        </span>
                                    </div>
                                </TableCell>
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
        </div>
    )
}

function KeyInsights({
    categoryData,
}: {
    categoryData: CategoryData[]
}) {
    const genderCategory = categoryData.find((c) => c.category === "gender")

    // Gender parity: ratio of female to total in hired stage
    let genderParityScore: number | null = null
    let genderParityLabel = "N/A"
    if (genderCategory) {
        const hiredStage = genderCategory.stages["hired"]
        if (hiredStage) {
            const femaleCount = hiredStage["female"] ?? 0
            const total = Object.values(hiredStage).reduce((a, b) => a + b, 0)
            if (total > 0) {
                genderParityScore = femaleCount / total
                genderParityLabel = `${(genderParityScore * 100).toFixed(1)}% female in hired`
            }
        }
    }

    // Stage drop-off analysis: for each category, find biggest drop between consecutive stages
    const dropOffs: Array<{
        category: string
        from: string
        to: string
        dropPct: number
    }> = []

    for (const cat of categoryData) {
        const stages = Object.keys(cat.stages)
        for (let i = 0; i < stages.length - 1; i++) {
            const fromStage = stages[i]
            const toStage = stages[i + 1]
            const fromTotal = Object.values(
                cat.stages[fromStage] ?? {}
            ).reduce((a, b) => a + b, 0)
            const toTotal = Object.values(
                cat.stages[toStage] ?? {}
            ).reduce((a, b) => a + b, 0)
            if (fromTotal > 0 && fromTotal >= toTotal) {
                const drop = ((fromTotal - toTotal) / fromTotal) * 100
                dropOffs.push({
                    category: cat.category,
                    from: fromStage,
                    to: toStage,
                    dropPct: drop,
                })
            }
        }
    }
    dropOffs.sort((a, b) => b.dropPct - a.dropPct)

    return (
        <Card>
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                    <BarChart2 className="w-4 h-4 text-indigo-500" />
                    Key Insights
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Gender Parity */}
                <div>
                    <p className="text-sm font-medium mb-2 text-muted-foreground uppercase tracking-wide">
                        Gender Parity (Hired)
                    </p>
                    {genderParityScore !== null ? (
                        <div className="flex items-center gap-3">
                            <Progress
                                value={genderParityScore * 100}
                                className="flex-1 h-2"
                            />
                            <span className="text-sm font-semibold tabular-nums w-32">
                                {genderParityLabel}
                            </span>
                            {genderParityScore >= 0.45 &&
                            genderParityScore <= 0.55 ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                            ) : (
                                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                            )}
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            Gender data not available for hired stage.
                        </p>
                    )}
                </div>

                <Separator />

                {/* Stage Drop-off */}
                <div>
                    <p className="text-sm font-medium mb-2 text-muted-foreground uppercase tracking-wide">
                        Stage Drop-off Analysis
                    </p>
                    {dropOffs.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            No stage transition data available.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {dropOffs.slice(0, 5).map((d, i) => (
                                <div
                                    key={i}
                                    className="flex items-center justify-between text-sm"
                                >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <TrendingDown className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                        <span className="text-muted-foreground truncate">
                                            {formatLabel(d.category)} ·{" "}
                                            {formatLabel(d.from)} →{" "}
                                            {formatLabel(d.to)}
                                        </span>
                                    </div>
                                    <Badge
                                        variant={
                                            d.dropPct > 50
                                                ? "destructive"
                                                : "secondary"
                                        }
                                        className="ml-2 shrink-0 tabular-nums"
                                    >
                                        -{d.dropPct.toFixed(1)}%
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    )
}

// ─── Skeletons ────────────────────────────────────────────────────────────────

function DiversitySkeleton() {
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="space-y-2">
                    <Skeleton className="h-8 w-64" />
                    <Skeleton className="h-4 w-48" />
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Skeleton className="h-48 rounded-xl" />
                <Skeleton className="h-48 rounded-xl col-span-2" />
            </div>
            <Skeleton className="h-96 rounded-xl" />
        </div>
    )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function BoardDiversityPage() {
    const { data, isLoading } = useDiversityMetrics()

    // Parse pipeline_diversity into grouped category data
    const categoryData = useMemo<CategoryData[]>(() => {
        const pipelineDiv = data?.pipeline_diversity ?? {}

        if (Object.keys(pipelineDiv).length === 0) return []

        // Collect all (category, demographic) pairs
        const categoryMap: Record<
            string,
            { stages: Record<string, Record<string, number>>; demographics: Set<string> }
        > = {}

        for (const [stageName, demoRecord] of Object.entries(pipelineDiv)) {
            for (const [fullKey, count] of Object.entries(demoRecord)) {
                const { category, demographic } = parseDemographicKey(fullKey)
                if (!categoryMap[category]) {
                    categoryMap[category] = { stages: {}, demographics: new Set() }
                }
                if (!categoryMap[category].stages[stageName]) {
                    categoryMap[category].stages[stageName] = {}
                }
                categoryMap[category].stages[stageName][demographic] = count
                categoryMap[category].demographics.add(demographic)
            }
        }

        return Object.entries(categoryMap).map(([category, val]) => ({
            category,
            stages: val.stages,
            demographics: Array.from(val.demographics),
        }))
    }, [data])

    if (isLoading) return <DiversitySkeleton />

    const representationIndex = data?.representation_index ?? 0
    const hasData = categoryData.length > 0

    return (
        <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-6 p-6"
        >
            {/* ── Header ── */}
            <motion.div variants={itemVariants} className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-50">
                    <Users className="w-6 h-6 text-indigo-600" />
                </div>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Diversity &amp; Inclusion
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Pipeline representation and equity insights across hiring stages
                    </p>
                </div>
            </motion.div>

            {/* ── Top Row: Gauge + Overview ── */}
            <motion.div
                variants={itemVariants}
                className="grid grid-cols-1 md:grid-cols-3 gap-4"
            >
                {/* Representation Gauge */}
                <Card className="flex flex-col items-center justify-center py-6">
                    <CardHeader className="pb-0 items-center">
                        <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                            Representation Score
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                        <RepresentationGauge value={representationIndex} />
                    </CardContent>
                </Card>

                {/* Category Summary Cards */}
                <Card className="md:col-span-2">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Categories Tracked</CardTitle>
                        <CardDescription>
                            Diversity dimensions measured across the hiring pipeline
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {hasData ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {categoryData.map((cat, i) => (
                                    <div
                                        key={cat.category}
                                        className="rounded-lg border p-3 space-y-1"
                                    >
                                        <div className="flex items-center gap-2">
                                            <span
                                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                                style={{
                                                    background: COLORS[i % COLORS.length],
                                                }}
                                            />
                                            <span className="text-sm font-semibold">
                                                {formatLabel(cat.category)}
                                            </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground pl-4">
                                            {cat.demographics.length} segments ·{" "}
                                            {Object.keys(cat.stages).length} stages
                                        </p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
                                <Users className="w-8 h-8 text-muted-foreground/40" />
                                <p className="text-sm text-muted-foreground">
                                    No diversity data available yet.
                                </p>
                                <p className="text-xs text-muted-foreground/70">
                                    Data will appear once candidates move through the pipeline.
                                </p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </motion.div>

            {/* ── Category Tabs ── */}
            <AnimatePresence>
                {hasData ? (
                    <motion.div variants={itemVariants}>
                        <Tabs defaultValue={categoryData[0]?.category}>
                            <ScrollArea className="w-full">
                                <TabsList className="mb-4">
                                    {categoryData.map((cat) => (
                                        <TabsTrigger
                                            key={cat.category}
                                            value={cat.category}
                                        >
                                            {formatLabel(cat.category)}
                                        </TabsTrigger>
                                    ))}
                                </TabsList>
                            </ScrollArea>

                            {categoryData.map((cat) => {
                                const stages = Object.keys(cat.stages)
                                const chartRows: ChartRow[] = stages.map(
                                    (stage) => ({
                                        stage,
                                        ...cat.stages[stage],
                                    })
                                )

                                return (
                                    <TabsContent
                                        key={cat.category}
                                        value={cat.category}
                                        className="space-y-4"
                                    >
                                        {/* Stacked Bar Chart */}
                                        <Card>
                                            <CardHeader className="pb-3">
                                                <CardTitle className="text-base">
                                                    {formatLabel(cat.category)} Distribution by
                                                    Stage
                                                </CardTitle>
                                                <CardDescription>
                                                    Stacked count of each demographic across
                                                    pipeline stages
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent>
                                                <CategoryBarChart
                                                    data={chartRows}
                                                    demographics={cat.demographics}
                                                />
                                            </CardContent>
                                        </Card>

                                        {/* Summary Table */}
                                        <Card>
                                            <CardHeader className="pb-3">
                                                <CardTitle className="text-base">
                                                    {formatLabel(cat.category)} Breakdown
                                                </CardTitle>
                                                <CardDescription>
                                                    Counts and percentages per demographic across
                                                    all stages
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent>
                                                <CategorySummaryTable
                                                    data={chartRows}
                                                    demographics={cat.demographics}
                                                    stages={stages}
                                                />
                                            </CardContent>
                                        </Card>
                                    </TabsContent>
                                )
                            })}
                        </Tabs>
                    </motion.div>
                ) : null}
            </AnimatePresence>

            {/* ── Key Insights ── */}
            {hasData && (
                <motion.div variants={itemVariants}>
                    <KeyInsights categoryData={categoryData} />
                </motion.div>
            )}
        </motion.div>
    )
}
