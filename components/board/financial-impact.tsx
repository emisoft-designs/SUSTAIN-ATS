"use client"

import React, { useState, useEffect } from "react"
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
    Line,
} from "recharts"
import { motion, AnimatePresence } from "framer-motion"
import { format, parseISO } from "date-fns"
import { toast } from "sonner"
import {
    DollarSign,
    TrendingUp,
    TrendingDown,
    Users,
    BarChart2,
    PlusCircle,
    Pencil,
    Trash2,
    Loader2,
} from "lucide-react"

import {
    useFinancialImpact,
    useFinancialPeriods,
    useCreateFinancialPeriod,
    useUpdateFinancialPeriod,
    useDeleteFinancialPeriod,
} from "@/hooks"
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
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import type { FinancialPeriod } from "@/services/analytics.service"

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

type PeriodMonths = 3 | 6 | 12

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatCurrency(value: number): string {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
    }).format(value)
}

function formatMonth(monthStr: string): string {
    try {
        return format(parseISO(monthStr + "-01"), "MMM yyyy")
    } catch {
        return monthStr
    }
}

function roiColor(roi: number): string {
    if (roi > 0) return "text-emerald-600"
    if (roi === 0) return "text-muted-foreground"
    return "text-red-500"
}

function roiVariant(roi: number): "default" | "secondary" | "destructive" {
    if (roi > 0) return "default"
    if (roi >= 0) return "secondary"
    return "destructive"
}

// ─── Form State ───────────────────────────────────────────────────────────────

interface PeriodFormState {
    period: string
    total_spend: string
    headcount_target: string
    notes: string
}

const EMPTY_FORM: PeriodFormState = {
    period: "",
    total_spend: "",
    headcount_target: "",
    notes: "",
}

function periodToForm(p: FinancialPeriod): PeriodFormState {
    return {
        period: p.period,
        total_spend: String(p.total_spend),
        headcount_target: p.headcount_target != null ? String(p.headcount_target) : "",
        notes: p.notes ?? "",
    }
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

interface KpiCardProps {
    title: string
    value: string
    subtitle?: string
    icon: React.ElementType
    iconColor: string
    iconBg: string
    valueClass?: string
    loading?: boolean
}

function KpiCard({
    title,
    value,
    subtitle,
    icon: Icon,
    iconColor,
    iconBg,
    valueClass = "",
    loading,
}: KpiCardProps) {
    if (loading) {
        return (
            <Card>
                <CardContent className="pt-5">
                    <Skeleton className="h-5 w-24 mb-3" />
                    <Skeleton className="h-8 w-32 mb-1" />
                    <Skeleton className="h-3 w-20" />
                </CardContent>
            </Card>
        )
    }

    return (
        <Card>
            <CardContent className="pt-5">
                <div className="flex items-start justify-between mb-3">
                    <p className="text-sm font-medium text-muted-foreground">{title}</p>
                    <div className={`p-2 rounded-lg ${iconBg}`}>
                        <Icon className={`w-4 h-4 ${iconColor}`} />
                    </div>
                </div>
                <p className={`text-2xl font-bold tabular-nums ${valueClass}`}>{value}</p>
                {subtitle && (
                    <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
                )}
            </CardContent>
        </Card>
    )
}

// ─── Period Form Dialog ───────────────────────────────────────────────────────

interface PeriodDialogProps {
    open: boolean
    onOpenChange: (v: boolean) => void
    editTarget: FinancialPeriod | null
}

function PeriodDialog({ open, onOpenChange, editTarget }: PeriodDialogProps) {
    const [form, setForm] = useState<PeriodFormState>(EMPTY_FORM)
    const [submitting, setSubmitting] = useState(false)

    const createMutation = useCreateFinancialPeriod()
    const updateMutation = useUpdateFinancialPeriod()

    useEffect(() => {
        if (open) {
            setForm(editTarget ? periodToForm(editTarget) : EMPTY_FORM)
        }
    }, [open, editTarget])

    function setField(field: keyof PeriodFormState, value: string) {
        setForm((prev) => ({ ...prev, [field]: value }))
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()

        const spend = parseFloat(form.total_spend)
        if (!form.period.trim()) {
            toast.error("Period label is required.")
            return
        }
        if (isNaN(spend) || spend < 0) {
            toast.error("Total spend must be a non-negative number.")
            return
        }

        const payload = {
            period: form.period.trim(),
            total_spend: spend,
            headcount_target: form.headcount_target
                ? parseInt(form.headcount_target, 10)
                : undefined,
            notes: form.notes || undefined,
        }

        setSubmitting(true)
        try {
            if (editTarget) {
                await updateMutation.mutateAsync({ id: editTarget.id, data: payload })
                toast.success(`Period "${payload.period}" updated.`)
            } else {
                await createMutation.mutateAsync(payload)
                toast.success(`Period "${payload.period}" created.`)
            }
            onOpenChange(false)
        } catch {
            toast.error("Failed to save period. Please try again.")
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>
                        {editTarget ? "Edit Financial Period" : "Add Financial Period"}
                    </DialogTitle>
                    <DialogDescription>
                        {editTarget
                            ? "Update the details for this financial period."
                            : "Record a new financial period for cost tracking."}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="fp-period">
                            Period <span className="text-red-500">*</span>
                        </Label>
                        <Input
                            id="fp-period"
                            placeholder="e.g. Q1 2025"
                            value={form.period}
                            onChange={(e) => setField("period", e.target.value)}
                            required
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="fp-spend">
                            Total Spend ($) <span className="text-red-500">*</span>
                        </Label>
                        <Input
                            id="fp-spend"
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            value={form.total_spend}
                            onChange={(e) => setField("total_spend", e.target.value)}
                            required
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="fp-headcount">
                            Headcount Target{" "}
                            <span className="text-muted-foreground text-xs">(optional)</span>
                        </Label>
                        <Input
                            id="fp-headcount"
                            type="number"
                            min="0"
                            step="1"
                            placeholder="e.g. 20"
                            value={form.headcount_target}
                            onChange={(e) => setField("headcount_target", e.target.value)}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="fp-notes">
                            Notes{" "}
                            <span className="text-muted-foreground text-xs">(optional)</span>
                        </Label>
                        <Textarea
                            id="fp-notes"
                            rows={3}
                            placeholder="Any context or notes about this period…"
                            value={form.notes}
                            onChange={(e) => setField("notes", e.target.value)}
                        />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={submitting}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={submitting}>
                            {submitting && (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            )}
                            {editTarget ? "Save Changes" : "Create Period"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}

// ─── Skeletons ────────────────────────────────────────────────────────────────

function FinancialSkeleton() {
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <Skeleton className="h-8 w-56" />
                <Skeleton className="h-9 w-32" />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-28 rounded-xl" />
                ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Skeleton className="h-72 rounded-xl" />
                <Skeleton className="h-72 rounded-xl" />
            </div>
            <Skeleton className="h-64 rounded-xl" />
        </div>
    )
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

interface MonthlyTooltipProps {
    active?: boolean
    payload?: Array<{ name: string; value: number; color: string }>
    label?: string
}

function MonthlyTooltip({ active, payload, label }: MonthlyTooltipProps) {
    if (!active || !payload?.length) return null
    return (
        <div className="bg-popover border rounded-lg shadow-md p-3 text-sm space-y-1">
            <p className="font-semibold mb-2">{label ? formatMonth(label) : ""}</p>
            {payload.map((entry) => (
                <div key={entry.name} className="flex items-center gap-2">
                    <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: entry.color }}
                    />
                    <span className="text-muted-foreground">{entry.name}:</span>
                    <span className="font-medium tabular-nums">
                        {entry.name === "Cost"
                            ? formatCurrency(entry.value)
                            : entry.value}
                    </span>
                </div>
            ))}
        </div>
    )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function BoardFinancialImpactPage() {
    const [months, setMonths] = useState<PeriodMonths>(6)
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editTarget, setEditTarget] = useState<FinancialPeriod | null>(null)

    const { data: financial, isLoading: financialLoading } = useFinancialImpact(months)
    const { data: periodsData, isLoading: periodsLoading } = useFinancialPeriods()
    const deleteMutation = useDeleteFinancialPeriod()

    const periods = periodsData?.results ?? []

    const byMonth = financial?.by_month ?? []

    // Derive total hires in period
    const totalHires = byMonth.reduce((sum, m) => sum + (m.hires ?? 0), 0)

    // Cost-per-hire trend data
    const cphTrend = byMonth
        .filter((m) => m.hires > 0)
        .map((m) => ({
            month: m.month,
            cph: Math.round(m.cost / m.hires),
        }))

    const isLoading = financialLoading || periodsLoading

    async function handleDelete(id: string, periodLabel: string) {
        try {
            await deleteMutation.mutateAsync(id)
            toast.success(`Period "${periodLabel}" deleted.`)
        } catch {
            toast.error("Failed to delete period. Please try again.")
        }
    }

    function openCreate() {
        setEditTarget(null)
        setDialogOpen(true)
    }

    function openEdit(p: FinancialPeriod) {
        setEditTarget(p)
        setDialogOpen(true)
    }

    if (isLoading) return <FinancialSkeleton />

    const roi = financial?.roi_percentage ?? 0
    const roiPositive = roi > 0

    return (
        <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-6 p-6"
        >
            {/* ── Header ── */}
            <motion.div
                variants={itemVariants}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-emerald-50">
                        <DollarSign className="w-6 h-6 text-emerald-600" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Financial Impact</h1>
                        <p className="text-sm text-muted-foreground">
                            Recruitment cost analysis and ROI tracking
                        </p>
                    </div>
                </div>

                {/* Period Selector */}
                <Select
                    value={String(months)}
                    onValueChange={(v) => setMonths(parseInt(v, 10) as PeriodMonths)}
                >
                    <SelectTrigger className="w-36">
                        <SelectValue placeholder="Select period" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="3">Last 3 months</SelectItem>
                        <SelectItem value="6">Last 6 months</SelectItem>
                        <SelectItem value="12">Last 12 months</SelectItem>
                    </SelectContent>
                </Select>
            </motion.div>

            {/* ── KPI Cards ── */}
            <motion.div
                variants={itemVariants}
                className="grid grid-cols-2 md:grid-cols-4 gap-4"
            >
                <KpiCard
                    title="Total Recruitment Cost"
                    value={formatCurrency(financial?.total_recruitment_cost ?? 0)}
                    subtitle={`Last ${months} months`}
                    icon={DollarSign}
                    iconColor="text-indigo-600"
                    iconBg="bg-indigo-50"
                />
                <KpiCard
                    title="Cost Per Hire"
                    value={formatCurrency(financial?.cost_per_hire ?? 0)}
                    subtitle="Average per successful hire"
                    icon={Users}
                    iconColor="text-violet-600"
                    iconBg="bg-violet-50"
                />
                <KpiCard
                    title="ROI"
                    value={`${roi >= 0 ? "+" : ""}${roi.toFixed(1)}%`}
                    subtitle={roiPositive ? "Positive return" : "Negative return"}
                    icon={roiPositive ? TrendingUp : TrendingDown}
                    iconColor={roiPositive ? "text-emerald-600" : "text-red-500"}
                    iconBg={roiPositive ? "bg-emerald-50" : "bg-red-50"}
                    valueClass={roiColor(roi)}
                />
                <KpiCard
                    title="Total Hires"
                    value={String(totalHires)}
                    subtitle={`In last ${months} months`}
                    icon={Users}
                    iconColor="text-sky-600"
                    iconBg="bg-sky-50"
                />
            </motion.div>

            {/* ── Charts Row ── */}
            <motion.div
                variants={itemVariants}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
                {/* Area Chart: Monthly Cost vs Hires */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Monthly Cost vs Hires</CardTitle>
                        <CardDescription>
                            Recruitment spend (area) overlaid with hire count (line)
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {byMonth.length === 0 ? (
                            <div className="flex items-center justify-center h-56 text-sm text-muted-foreground">
                                No monthly data available.
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height={260}>
                                <AreaChart
                                    data={byMonth}
                                    margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
                                >
                                    <defs>
                                        <linearGradient
                                            id="costGradient"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="5%"
                                                stopColor={COLORS[0]}
                                                stopOpacity={0.35}
                                            />
                                            <stop
                                                offset="95%"
                                                stopColor={COLORS[0]}
                                                stopOpacity={0.02}
                                            />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        className="opacity-30"
                                    />
                                    <XAxis
                                        dataKey="month"
                                        tick={{ fontSize: 11 }}
                                        tickFormatter={formatMonth}
                                    />
                                    <YAxis
                                        yAxisId="cost"
                                        orientation="left"
                                        tick={{ fontSize: 11 }}
                                        tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                                        width={52}
                                    />
                                    <YAxis
                                        yAxisId="hires"
                                        orientation="right"
                                        tick={{ fontSize: 11 }}
                                        width={32}
                                    />
                                    <Tooltip content={<MonthlyTooltip />} />
                                    <Legend />
                                    <Area
                                        yAxisId="cost"
                                        type="monotone"
                                        dataKey="cost"
                                        name="Cost"
                                        stroke={COLORS[0]}
                                        fill="url(#costGradient)"
                                        strokeWidth={2}
                                        dot={false}
                                    />
                                    <Line
                                        yAxisId="hires"
                                        type="monotone"
                                        dataKey="hires"
                                        name="Hires"
                                        stroke={COLORS[5]}
                                        strokeWidth={2}
                                        dot={{ r: 3, fill: COLORS[5] }}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </CardContent>
                </Card>

                {/* Bar Chart: Cost-per-hire trend */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">
                            Cost-Per-Hire Efficiency Trend
                        </CardTitle>
                        <CardDescription>
                            Monthly cost divided by hires — lower is more efficient
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {cphTrend.length === 0 ? (
                            <div className="flex items-center justify-center h-56 text-sm text-muted-foreground">
                                No efficiency data available.
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height={260}>
                                <BarChart
                                    data={cphTrend}
                                    margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                                >
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        className="opacity-30"
                                    />
                                    <XAxis
                                        dataKey="month"
                                        tick={{ fontSize: 11 }}
                                        tickFormatter={formatMonth}
                                    />
                                    <YAxis
                                        tick={{ fontSize: 11 }}
                                        tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                                        width={52}
                                    />
                                    <Tooltip
                                        formatter={(v: number) => [
                                            formatCurrency(v),
                                            "Cost per Hire",
                                        ]}
                                        labelFormatter={formatMonth}
                                    />
                                    <Bar
                                        dataKey="cph"
                                        name="Cost per Hire"
                                        radius={[4, 4, 0, 0]}
                                        fill={COLORS[1]}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </CardContent>
                </Card>
            </motion.div>

            {/* ── Financial Periods CRUD ── */}
            <motion.div variants={itemVariants}>
                <Card>
                    <CardHeader className="pb-3">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-base">Financial Periods</CardTitle>
                                <CardDescription className="mt-0.5">
                                    Manage budget periods and headcount targets
                                </CardDescription>
                            </div>
                            <Button size="sm" onClick={openCreate}>
                                <PlusCircle className="w-4 h-4 mr-1.5" />
                                Add Period
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {periods.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
                                <BarChart2 className="w-8 h-8 text-muted-foreground/40" />
                                <p className="text-sm text-muted-foreground">
                                    No financial periods recorded yet.
                                </p>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={openCreate}
                                    className="mt-1"
                                >
                                    <PlusCircle className="w-4 h-4 mr-1.5" />
                                    Add First Period
                                </Button>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Period</TableHead>
                                            <TableHead className="text-right">
                                                Total Spend
                                            </TableHead>
                                            <TableHead className="text-right">
                                                Headcount Target
                                            </TableHead>
                                            <TableHead>Notes</TableHead>
                                            <TableHead className="text-right">
                                                Actions
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        <AnimatePresence>
                                            {periods.map((p) => (
                                                <TableRow key={p.id}>
                                                    <TableCell className="font-medium">
                                                        {p.period}
                                                    </TableCell>
                                                    <TableCell className="text-right tabular-nums">
                                                        {formatCurrency(p.total_spend)}
                                                    </TableCell>
                                                    <TableCell className="text-right tabular-nums">
                                                        {p.headcount_target != null
                                                            ? p.headcount_target
                                                            : (
                                                                <span className="text-muted-foreground text-xs">
                                                                    —
                                                                </span>
                                                            )}
                                                    </TableCell>
                                                    <TableCell className="max-w-xs truncate text-muted-foreground text-sm">
                                                        {p.notes || (
                                                            <span className="text-muted-foreground/50 text-xs">
                                                                No notes
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-8 w-8"
                                                                onClick={() => openEdit(p)}
                                                            >
                                                                <Pencil className="w-3.5 h-3.5" />
                                                                <span className="sr-only">
                                                                    Edit
                                                                </span>
                                                            </Button>

                                                            <AlertDialog>
                                                                <AlertDialogTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                                                                    >
                                                                        <Trash2 className="w-3.5 h-3.5" />
                                                                        <span className="sr-only">
                                                                            Delete
                                                                        </span>
                                                                    </Button>
                                                                </AlertDialogTrigger>
                                                                <AlertDialogContent>
                                                                    <AlertDialogHeader>
                                                                        <AlertDialogTitle>
                                                                            Delete Financial Period
                                                                        </AlertDialogTitle>
                                                                        <AlertDialogDescription>
                                                                            Are you sure you want to
                                                                            delete period{" "}
                                                                            <strong>
                                                                                &ldquo;{p.period}&rdquo;
                                                                            </strong>
                                                                            ? This action cannot be
                                                                            undone.
                                                                        </AlertDialogDescription>
                                                                    </AlertDialogHeader>
                                                                    <AlertDialogFooter>
                                                                        <AlertDialogCancel>
                                                                            Cancel
                                                                        </AlertDialogCancel>
                                                                        <AlertDialogAction
                                                                            className="bg-red-600 hover:bg-red-700 focus:ring-red-500"
                                                                            onClick={() =>
                                                                                handleDelete(
                                                                                    p.id,
                                                                                    p.period
                                                                                )
                                                                            }
                                                                        >
                                                                            Delete
                                                                        </AlertDialogAction>
                                                                    </AlertDialogFooter>
                                                                </AlertDialogContent>
                                                            </AlertDialog>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </AnimatePresence>
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </motion.div>

            {/* ── Key Metrics Panel ── */}
            <motion.div variants={itemVariants}>
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <BarChart2 className="w-4 h-4 text-indigo-500" />
                            Key Metrics &amp; Interpretation
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {/* ROI Interpretation */}
                        <div>
                            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-2">
                                ROI Interpretation
                            </p>
                            <div className="flex items-center gap-3">
                                <Badge variant={roiVariant(roi)} className="text-sm px-3 py-1">
                                    {roi >= 0 ? "+" : ""}
                                    {roi.toFixed(1)}% ROI
                                </Badge>
                                <p className="text-sm text-muted-foreground">
                                    {roi > 20
                                        ? "Exceptional return — recruitment investment is generating strong value."
                                        : roi > 0
                                        ? "Positive return — recruitment is delivering above break-even."
                                        : roi === 0
                                        ? "Break-even — costs are equal to measured value delivered."
                                        : "Negative return — recruitment costs currently exceed measured value. Review sourcing channels."}
                                </p>
                            </div>
                        </div>

                        <Separator />

                        {/* Cost Efficiency Status */}
                        <div>
                            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-2">
                                Cost Efficiency Status
                            </p>
                            <div className="space-y-3">
                                <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                        <span className="text-sm">
                                            Cost per hire vs target ($5,000)
                                        </span>
                                        <span
                                            className={`text-sm font-semibold tabular-nums ${
                                                (financial?.cost_per_hire ?? 0) <= 5000
                                                    ? "text-emerald-600"
                                                    : "text-amber-500"
                                            }`}
                                        >
                                            {formatCurrency(financial?.cost_per_hire ?? 0)}
                                        </span>
                                    </div>
                                    <Progress
                                        value={Math.min(
                                            ((financial?.cost_per_hire ?? 0) / 5000) * 100,
                                            100
                                        )}
                                        className="h-2"
                                    />
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {(financial?.cost_per_hire ?? 0) <= 5000
                                            ? "Within target threshold — efficient hiring process."
                                            : "Above target threshold — consider optimising sourcing or screening steps."}
                                    </p>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                                    <div className="rounded-lg border p-3">
                                        <p className="text-xs text-muted-foreground mb-1">
                                            Total Hires
                                        </p>
                                        <p className="text-lg font-bold tabular-nums">
                                            {totalHires}
                                        </p>
                                    </div>
                                    <div className="rounded-lg border p-3">
                                        <p className="text-xs text-muted-foreground mb-1">
                                            Avg Monthly Cost
                                        </p>
                                        <p className="text-lg font-bold tabular-nums">
                                            {byMonth.length > 0
                                                ? formatCurrency(
                                                      (financial?.total_recruitment_cost ?? 0) /
                                                          byMonth.length
                                                  )
                                                : "—"}
                                        </p>
                                    </div>
                                    <div className="rounded-lg border p-3">
                                        <p className="text-xs text-muted-foreground mb-1">
                                            Avg Monthly Hires
                                        </p>
                                        <p className="text-lg font-bold tabular-nums">
                                            {byMonth.length > 0
                                                ? (totalHires / byMonth.length).toFixed(1)
                                                : "—"}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>

            {/* ── Period Dialog ── */}
            <PeriodDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                editTarget={editTarget}
            />
        </motion.div>
    )
}
