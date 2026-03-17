"use client"

import { useState, useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { format } from "date-fns"
import {
  Sparkles,
  FileText,
  Download,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
} from "lucide-react"
import { toast } from "sonner"
import jsPDF from "jspdf"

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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import {
  useBoardReports,
  useGenerateBoardReport,
  useDeleteBoardReport,
} from "@/hooks"
import type { BoardReport } from "@/types/analytics.types"
import type { BoardReportPayload } from "@/services/analytics.service"
import { useQueryClient } from "@tanstack/react-query"
import { QUERY_KEYS } from "@/constants"

// ─── Animation variants ───────────────────────────────────────────────────────

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

// ─── Report type labels ───────────────────────────────────────────────────────

const REPORT_TYPE_LABELS: Record<string, string> = {
  hiring: "Hiring Performance",
  workforce: "Workforce Analysis",
  diversity: "Diversity & Inclusion",
  financial: "Financial Impact",
  full: "Full Board Report",
}

// ─── PDF Download ─────────────────────────────────────────────────────────────

async function downloadReportPDF(report: BoardReport & { report_type?: string }) {
  try {
    toast.info("Preparing PDF...")
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })

    // Title page header
    doc.setFillColor(99, 102, 241)
    doc.rect(0, 0, 210, 60, "F")
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(24)
    doc.setFont("helvetica", "bold")
    doc.text("SUSTAIN ATS", 20, 25)
    doc.setFontSize(16)
    doc.text("Executive Board Report", 20, 38)
    doc.setFontSize(12)
    doc.setFont("helvetica", "normal")
    doc.text(report.title, 20, 52)

    // Details section
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(11)
    doc.text(`Period: ${report.period}`, 20, 80)
    doc.text(
      `Generated: ${format(new Date(report.generated_at), "MMMM do, yyyy 'at' h:mm a")}`,
      20,
      90,
    )
    doc.text(`Report Type: ${report.report_type ? (REPORT_TYPE_LABELS[report.report_type] ?? report.report_type) : "Full Report"}`, 20, 100)
    doc.text(`Status: ${report.status}`, 20, 110)

    // Summary section
    if (report.summary) {
      doc.setFontSize(13)
      doc.setFont("helvetica", "bold")
      doc.text("Executive Summary", 20, 130)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(10)
      const splitText = doc.splitTextToSize(report.summary, 170)
      doc.text(splitText, 20, 142)
    }

    // Footer
    doc.setFontSize(8)
    doc.setTextColor(150, 150, 150)
    doc.text("Confidential — SUSTAIN ATS Board Report", 20, 285)
    doc.text(`Page 1`, 190, 285, { align: "right" })

    doc.save(`board-report-${report.id.slice(0, 8)}.pdf`)
    toast.success("PDF downloaded successfully")
  } catch {
    toast.error("Failed to generate PDF")
  }
}

// ─── Status helpers ───────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: BoardReport["status"] }) {
  if (status === "ready") {
    return (
      <Badge className="gap-1.5 border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">
        <CheckCircle2 className="h-3 w-3" />
        Ready
      </Badge>
    )
  }
  if (status === "generating") {
    return (
      <Badge className="gap-1.5 border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400">
        <Loader2 className="h-3 w-3 animate-spin" />
        Generating
      </Badge>
    )
  }
  return (
    <Badge className="gap-1.5 border-red-300 bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400">
      <AlertCircle className="h-3 w-3" />
      Failed
    </Badge>
  )
}

// ─── Skeletons ────────────────────────────────────────────────────────────────

function CardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-52 rounded-xl" />
      ))}
    </div>
  )
}

// ─── Generate Report Dialog ───────────────────────────────────────────────────

interface GenerateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function GenerateReportDialog({ open, onOpenChange }: GenerateDialogProps) {
  const queryClient = useQueryClient()
  const generateMutation = useGenerateBoardReport()

  const [title, setTitle] = useState("")
  const [period, setPeriod] = useState("")
  const [reportType, setReportType] = useState<BoardReportPayload["report_type"]>("full")

  function resetForm() {
    setTitle("")
    setPeriod("")
    setReportType("full")
  }

  async function handleSubmit() {
    if (!title.trim() || !period.trim()) {
      toast.error("Please fill in the title and period fields.")
      return
    }

    try {
      const result = await generateMutation.mutateAsync({
        title: title.trim(),
        period: period.trim(),
        report_type: reportType,
      })

      toast.success(result.message || "Report queued for generation. Check back shortly.")
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics.boardReports() })
      resetForm()
      onOpenChange(false)
    } catch {
      toast.error("Failed to queue report. Please try again.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-500" />
            Generate New Report
          </DialogTitle>
          <DialogDescription>
            AI will compile an executive-grade board report based on your platform data.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="report-title">Report Title</Label>
            <Input
              id="report-title"
              placeholder="Q1 2025 Executive Summary"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-period">Period</Label>
            <Input
              id="report-period"
              placeholder="e.g. Q1 2025, Jan–Mar 2025"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-type">Report Type</Label>
            <Select
              value={reportType}
              onValueChange={(v) => setReportType(v as BoardReportPayload["report_type"])}
            >
              <SelectTrigger id="report-type">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hiring">Hiring Performance</SelectItem>
                <SelectItem value="workforce">Workforce Analysis</SelectItem>
                <SelectItem value="diversity">Diversity &amp; Inclusion</SelectItem>
                <SelectItem value="financial">Financial Impact</SelectItem>
                <SelectItem value="full">Full Board Report</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={generateMutation.isPending}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={generateMutation.isPending || !title.trim() || !period.trim()}
            className="gap-2"
          >
            {generateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Queuing…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate Report
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Report Card ──────────────────────────────────────────────────────────────

interface ReportCardProps {
  report: BoardReport & { report_type?: string }
  onDelete: (id: string) => void
  isDeleting: boolean
}

function ReportCard({ report, onDelete, isDeleting }: ReportCardProps) {
  const isGenerating = report.status === "generating"

  return (
    <motion.div
      variants={itemVariants}
      layout
      className={`relative overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md ${
        isGenerating ? "animate-pulse" : ""
      }`}
    >
      {/* Generating shimmer bar */}
      {isGenerating && (
        <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden rounded-t-xl">
          <div className="h-full w-1/2 animate-[shimmer_1.5s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
        </div>
      )}

      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`mt-0.5 shrink-0 rounded-lg p-2 ${
                report.status === "ready"
                  ? "bg-indigo-50 dark:bg-indigo-950/30"
                  : report.status === "generating"
                    ? "bg-amber-50 dark:bg-amber-950/20"
                    : "bg-red-50 dark:bg-red-950/20"
              }`}
            >
              <FileText
                className={`h-4 w-4 ${
                  report.status === "ready"
                    ? "text-indigo-600"
                    : report.status === "generating"
                      ? "text-amber-600"
                      : "text-red-500"
                }`}
              />
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{report.title}</p>
              <p className="text-xs text-muted-foreground">{report.period}</p>
            </div>
          </div>
          <StatusBadge status={report.status} />
        </div>

        <Separator className="my-3" />

        {/* Metadata */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {format(new Date(report.generated_at), "MMM d, yyyy 'at' h:mm a")}
          </span>
          {report.report_type && (
            <span className="rounded-full bg-muted px-2 py-0.5 font-medium">
              {REPORT_TYPE_LABELS[report.report_type] ?? report.report_type}
            </span>
          )}
        </div>

        {/* Summary */}
        {report.status === "ready" && report.summary && (
          <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">
            {report.summary.length > 100
              ? report.summary.slice(0, 100) + "…"
              : report.summary}
          </p>
        )}

        {report.status === "generating" && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-amber-600 dark:text-amber-400">
            <Loader2 className="h-3 w-3 animate-spin" />
            AI is compiling your report. This may take a moment…
          </p>
        )}

        {report.status === "failed" && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-red-500">
            <AlertCircle className="h-3 w-3" />
            Report generation failed. Please try generating a new report.
          </p>
        )}

        {/* Actions */}
        <div className="mt-4 flex items-center gap-2">
          {report.status === "ready" && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => downloadReportPDF(report)}
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </Button>
          )}

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto gap-1.5 text-destructive hover:bg-red-50 hover:text-destructive dark:hover:bg-red-950/20"
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Report</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete &ldquo;{report.title}&rdquo;? This action cannot be
                  undone and the report data will be permanently removed.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => onDelete(report.id)}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete Report
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </motion.div>
  )
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState({ tab }: { tab: string }) {
  const messages: Record<string, { title: string; desc: string }> = {
    all: { title: "No reports yet", desc: "Generate your first AI board report to get started." },
    ready: { title: "No ready reports", desc: "Reports that finish generating will appear here." },
    generating: { title: "Nothing generating", desc: "Kick off a new report using the button above." },
    failed: { title: "No failed reports", desc: "All clear — no generation failures." },
  }
  const msg = messages[tab] ?? messages.all
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-16 text-center">
      <FileText className="h-10 w-10 text-muted-foreground/40" />
      <p className="font-semibold text-muted-foreground">{msg.title}</p>
      <p className="text-sm text-muted-foreground/70">{msg.desc}</p>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BoardReportsPage() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("all")
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const queryClient = useQueryClient()
  const deleteMutation = useDeleteBoardReport()

  // Check if any report is generating — if so, poll every 5 seconds
  const { data: rawReports, isLoading, isError, refetch } = useBoardReports(undefined)

  const reports: (BoardReport & { report_type?: string })[] = Array.isArray(rawReports) ? rawReports : []

  const hasGenerating = reports.some((r) => r.status === "generating")

  // Auto-refetch every 5 s while any report is generating
  useEffect(() => {
    if (!hasGenerating) return
    const timer = setInterval(() => {
      refetch()
    }, 5000)
    return () => clearInterval(timer)
  }, [hasGenerating, refetch])

  // Track previous statuses to detect transitions to "ready"
  const prevStatusesRef = useRef<Record<string, BoardReport["status"]>>({})

  useEffect(() => {
    if (reports.length === 0) return
    reports.forEach((r) => {
      const prev = prevStatusesRef.current[r.id]
      if (prev && prev !== "ready" && r.status === "ready") {
        toast.success(`Report "${r.title}" is ready!`, {
          action: {
            label: "Download",
            onClick: () => downloadReportPDF(r),
          },
        })
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics.boardReports() })
      }
    })
    // Update ref
    const next: Record<string, BoardReport["status"]> = {}
    reports.forEach((r) => { next[r.id] = r.status })
    prevStatusesRef.current = next
  }, [reports, queryClient])

  async function handleDelete(id: string) {
    setDeletingId(id)
    try {
      await deleteMutation.mutateAsync(id)
      toast.success("Report deleted successfully.")
    } catch {
      toast.error("Failed to delete report.")
    } finally {
      setDeletingId(null)
    }
  }

  function filteredReports(tab: string) {
    if (tab === "all") return reports
    return reports.filter((r) => r.status === tab)
  }

  const tabCounts = {
    all: reports.length,
    ready: reports.filter((r) => r.status === "ready").length,
    generating: reports.filter((r) => r.status === "generating").length,
    failed: reports.filter((r) => r.status === "failed").length,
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
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Board Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            AI-Assisted Executive Reports for board-level decision making
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasGenerating && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-amber-600"
              onClick={() => refetch()}
            >
              <RefreshCw className="h-4 w-4 animate-spin" />
              Refreshing…
            </Button>
          )}
          <Button
            onClick={() => setDialogOpen(true)}
            className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <Sparkles className="h-4 w-4" />
            Generate New Report
          </Button>
        </div>
      </motion.div>

      <Separator />

      {/* Generate Report Dialog */}
      <GenerateReportDialog open={dialogOpen} onOpenChange={setDialogOpen} />

      {/* Content */}
      {isLoading ? (
        <CardSkeleton />
      ) : isError ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed py-16 text-center">
          <AlertCircle className="h-10 w-10 text-destructive/60" />
          <p className="font-semibold text-destructive">Failed to load board reports.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Try Again
          </Button>
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4 flex-wrap">
            <TabsTrigger value="all" className="gap-1.5">
              All
              {tabCounts.all > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px]">
                  {tabCounts.all}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="ready" className="gap-1.5">
              Ready
              {tabCounts.ready > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px] bg-emerald-100 text-emerald-700">
                  {tabCounts.ready}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="generating" className="gap-1.5">
              Generating
              {tabCounts.generating > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px] bg-amber-100 text-amber-700">
                  {tabCounts.generating}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="failed" className="gap-1.5">
              Failed
              {tabCounts.failed > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px] bg-red-100 text-red-700">
                  {tabCounts.failed}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {(["all", "ready", "generating", "failed"] as const).map((tab) => (
            <TabsContent key={tab} value={tab}>
              <ScrollArea className="w-full">
                <AnimatePresence mode="wait">
                  {filteredReports(tab).length === 0 ? (
                    <EmptyState tab={tab} />
                  ) : (
                    <motion.div
                      key={tab}
                      variants={containerVariants}
                      initial="hidden"
                      animate="visible"
                      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
                    >
                      {filteredReports(tab).map((report) => (
                        <ReportCard
                          key={report.id}
                          report={report}
                          onDelete={handleDelete}
                          isDeleting={deletingId === report.id}
                        />
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </ScrollArea>
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  )
}
