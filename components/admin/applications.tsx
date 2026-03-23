"use client"

import * as React from "react"
import { motion, AnimatePresence } from "framer-motion"
import { format } from "date-fns"
import { toast } from "sonner"
import {
  Search, X, Eye, ChevronLeft, ChevronRight,
  Users, CheckCircle2, XCircle, Loader2,
  ClipboardList, Check,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Card, CardContent } from "@/components/ui/card"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"

import { useAdminApplications, useAdminApplication } from "@/hooks"
import { STAGE_COLORS, INTERVIEW_STAGE_LABELS } from "@/constants"
import type { Application } from "@/types/applications.types"

// ─── helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso?: string) {
  if (!iso) return "—"
  try { return format(new Date(iso), "MMM d, yyyy") } catch { return "—" }
}

function getInitials(name: string) {
  return name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)
}

function pct(value?: number) {
  if (value == null) return "—"
  return `${Math.round(value)}%`
}

// ─── badge class maps ─────────────────────────────────────────────────────────

const STAGE_BADGE_CLASS: Record<string, string> = {
  applied:     "bg-gray-100 text-gray-700 border-gray-200",
  screening:   "bg-blue-100 text-blue-700 border-blue-200",
  background:  "bg-purple-100 text-purple-700 border-purple-200",
  assessment:  "bg-amber-100 text-amber-700 border-amber-200",
  video_intro: "bg-pink-100 text-pink-700 border-pink-200",
  interview:   "bg-blue-100 text-blue-700 border-blue-200",
  offer:       "bg-emerald-100 text-emerald-700 border-emerald-200",
  hired:       "bg-emerald-200 text-emerald-800 border-emerald-300",
  rejected:    "bg-red-100 text-red-700 border-red-200",
}

const STATUS_BADGE_CLASS: Record<string, string> = {
  pending:   "bg-gray-100 text-gray-700 border-gray-200",
  active:    "bg-blue-100 text-blue-700 border-blue-200",
  rejected:  "bg-red-100 text-red-700 border-red-200",
  withdrawn: "bg-amber-100 text-amber-700 border-amber-200",
  hired:     "bg-emerald-100 text-emerald-700 border-emerald-200",
  // ApplicationStatus from types: accepted, on_hold
  accepted:  "bg-emerald-100 text-emerald-700 border-emerald-200",
  on_hold:   "bg-amber-100 text-amber-700 border-amber-200",
}

// Pipeline stage order (excludes rejected as it's a terminal detour)
const PIPELINE_STAGES = [
  "applied",
  "screening",
  "background",
  "assessment",
  "video_intro",
  "interview",
  "offer",
  "hired",
] as const

// ─── stat cards ───────────────────────────────────────────────────────────────

interface StatCardProps { label: string; value: number | string; icon: React.ReactNode; color: string }

function StatCard({ label, value, icon, color }: StatCardProps) {
  return (
    <Card className="border-border">
      <CardContent className="p-5 flex items-center gap-4">
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${color}`}>
          {icon}
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground">{value}</p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── skeleton ─────────────────────────────────────────────────────────────────

function TableSkeleton() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, i) => (
        <TableRow key={i}>
          {Array.from({ length: 8 }).map((__, j) => (
            <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
          ))}
        </TableRow>
      ))}
    </>
  )
}

// ─── pipeline stepper ────────────────────────────────────────────────────────

function PipelineStepper({ currentStage }: { currentStage: string }) {
  const currentIdx = PIPELINE_STAGES.indexOf(currentStage as typeof PIPELINE_STAGES[number])

  return (
    <div className="flex items-center gap-0 overflow-x-auto py-2">
      {PIPELINE_STAGES.map((stage, idx) => {
        const isPast    = idx < currentIdx
        const isCurrent = idx === currentIdx
        const isFuture  = idx > currentIdx

        return (
          <React.Fragment key={stage}>
            {/* Step circle */}
            <div className="flex flex-col items-center flex-shrink-0">
              <div
                className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
                  isPast
                    ? "bg-emerald-500 text-white"
                    : isCurrent
                    ? "bg-primary text-primary-foreground ring-2 ring-primary/30"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {isPast ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <span>{idx + 1}</span>
                )}
              </div>
              <span
                className={`text-[10px] mt-1 text-center max-w-[56px] leading-tight ${
                  isCurrent ? "text-primary font-semibold" : isFuture ? "text-muted-foreground/50" : "text-muted-foreground"
                }`}
              >
                {INTERVIEW_STAGE_LABELS[stage] ?? stage}
              </span>
            </div>

            {/* Connector */}
            {idx < PIPELINE_STAGES.length - 1 && (
              <div
                className={`h-0.5 flex-1 min-w-[12px] mt-[-14px] transition-colors ${
                  idx < currentIdx ? "bg-emerald-400" : "bg-muted"
                }`}
              />
            )}
          </React.Fragment>
        )
      })}
    </div>
  )
}

// ─── detail sheet ─────────────────────────────────────────────────────────────

interface AppDetailSheetProps {
  appId: string | null
  open: boolean
  onClose: () => void
}

function AppDetailSheet({ appId, open, onClose }: AppDetailSheetProps) {
  const { data: app, isLoading } = useAdminApplication(appId ?? "")

  const candidateName = app?.candidate_name ?? "Unknown Candidate"
  const jobTitle      = app?.job_title ?? "Unknown Job"

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <SheetContent className="w-[640px] sm:max-w-[640px] flex flex-col p-0">
        {isLoading || !app ? (
          <div className="p-6 flex flex-col gap-4">
            <Skeleton className="h-7 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : (
          <>
            {/* Header */}
            <SheetHeader className="p-6 pb-4 border-b border-border">
              <div className="flex items-start gap-3 pr-8">
                <Avatar className="h-10 w-10">
                  <AvatarFallback className="text-sm font-semibold bg-primary/10 text-primary">
                    {getInitials(candidateName)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <SheetTitle className="text-base font-semibold">{candidateName}</SheetTitle>
                  <SheetDescription className="mt-0.5">
                    Applied for{" "}
                    <span className="font-medium text-foreground/80">{jobTitle}</span>
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <ScrollArea className="flex-1">
              <div className="p-6 flex flex-col gap-6">

                {/* Pipeline stepper */}
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-3">Application Pipeline</h3>
                  <PipelineStepper currentStage={app.stage} />
                  {app.stage === "REJECTED" && (
                    <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2.5 py-1">
                      <XCircle className="h-3.5 w-3.5" />
                      Application rejected
                    </div>
                  )}
                </div>

                <Separator />

                {/* Scores */}
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-3">Scores</h3>
                  <div className="flex flex-col gap-3">
                    {/* Match score */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs text-muted-foreground">Match Score</span>
                        <span className="text-xs font-semibold text-foreground">{pct(app.match_score)}</span>
                      </div>
                      {app.match_score != null ? (
                        <Progress value={app.match_score} className="h-1.5" />
                      ) : (
                        <span className="text-xs text-muted-foreground/60">Not available</span>
                      )}
                    </div>

                    {/* AI / Interview score */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs text-muted-foreground">Interview Score</span>
                        <span className="text-xs font-semibold text-foreground">{pct(app.interview_score)}</span>
                      </div>
                      {app.interview_score != null ? (
                        <Progress value={app.interview_score} className="h-1.5" />
                      ) : (
                        <span className="text-xs text-muted-foreground/60">Not available</span>
                      )}
                    </div>

                    {/* Final score */}
                    {app.final_score != null && (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs text-muted-foreground">Final Score</span>
                          <span className="text-xs font-semibold text-foreground">{pct(app.final_score)}</span>
                        </div>
                        <Progress value={app.final_score} className="h-1.5" />
                      </div>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Details grid */}
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-3">Details</h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs text-muted-foreground">Stage</span>
                      <Badge
                        variant="outline"
                        className={`w-fit text-xs capitalize ${STAGE_BADGE_CLASS[app.stage] ?? "bg-muted text-muted-foreground"}`}
                      >
                        {INTERVIEW_STAGE_LABELS[app.stage] ?? app.stage}
                      </Badge>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs text-muted-foreground">Status</span>
                      <Badge
                        variant="outline"
                        className={`w-fit text-xs capitalize ${STATUS_BADGE_CLASS[app.status] ?? "bg-muted text-muted-foreground"}`}
                      >
                        {app.status}
                      </Badge>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs text-muted-foreground">Applied</span>
                      <span className="font-medium">{formatDate(app.created_at)}</span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs text-muted-foreground">Last Updated</span>
                      <span className="font-medium">{formatDate(app.updated_at)}</span>
                    </div>
                  </div>
                </div>

                {/* Recruiter feedback / notes */}
                {app.recruiter_notes && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="text-sm font-semibold text-foreground mb-2">Recruiter Notes</h3>
                      <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
                        <p className="text-sm text-amber-800 leading-relaxed">{app.recruiter_notes}</p>
                      </div>
                    </div>
                  </>
                )}

                {app.feedback && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="text-sm font-semibold text-foreground mb-2">Feedback</h3>
                      <Textarea
                        value={app.feedback}
                        readOnly
                        className="resize-none text-sm bg-muted/40 min-h-[80px]"
                      />
                    </div>
                  </>
                )}
              </div>
            </ScrollArea>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

// ─── main page ────────────────────────────────────────────────────────────────

export default function AdminApplicationsPage() {
  // Filter state
  const [searchInput, setSearchInput] = React.useState("")
  const [stageFilter, setStageFilter]   = React.useState("all")
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [page, setPage]                 = React.useState(1)

  // Sheet
  const [selectedAppId, setSelectedAppId] = React.useState<string | null>(null)
  const [sheetOpen, setSheetOpen]         = React.useState(false)

  // Build API filters
  const apiFilters = React.useMemo(() => {
    const base: Record<string, unknown> = { page }
    if (stageFilter  !== "all") base.stage  = stageFilter
    if (statusFilter !== "all") base.status = statusFilter
    return base
  }, [stageFilter, statusFilter, page])

  const { data, isLoading, isError } = useAdminApplications(apiFilters as Parameters<typeof useAdminApplications>[0])

  const allApps = data?.results ?? []
  const totalCount = data?.count ?? 0
  const totalPages = Math.max(1, Math.ceil(totalCount / 20))

  // Local search filtering on candidate name
  const filteredApps = React.useMemo(() => {
    if (!searchInput.trim()) return allApps
    const q = searchInput.toLowerCase()
    return allApps.filter((a) =>
      (a.candidate_name ?? "").toLowerCase().includes(q)
    )
  }, [allApps, searchInput])

  // Stats (use separate queries at page 1 to get totals)
  const { data: allData }      = useAdminApplications({ page: 1 })
  const { data: hiredData }    = useAdminApplications({ stage: "hired",    page: 1 })
  const { data: rejectedData } = useAdminApplications({ stage: "rejected", page: 1 })
  const allTotal    = allData?.count ?? 0
  const hiredTotal  = hiredData?.count ?? 0
  const rejTotal    = rejectedData?.count ?? 0
  const inProgress  = Math.max(0, allTotal - hiredTotal - rejTotal)

  function clearFilters() {
    setSearchInput("")
    setStageFilter("all")
    setStatusFilter("all")
    setPage(1)
  }

  const hasFilters = searchInput !== "" || stageFilter !== "all" || statusFilter !== "all"

  function openSheet(id: string) {
    setSelectedAppId(id)
    setSheetOpen(true)
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <h1 className="text-2xl font-bold text-foreground">Application Oversight</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Monitor all candidate applications across the platform
        </p>
      </motion.div>

      {/* Stats row */}
      <motion.div
        className="grid grid-cols-2 gap-4 sm:grid-cols-4"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
      >
        <StatCard
          label="Total Applications"
          value={allTotal}
          icon={<ClipboardList className="h-5 w-5 text-blue-600" />}
          color="bg-blue-50"
        />
        <StatCard
          label="Hired"
          value={hiredTotal}
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          color="bg-emerald-50"
        />
        <StatCard
          label="Rejected"
          value={rejTotal}
          icon={<XCircle className="h-5 w-5 text-red-600" />}
          color="bg-red-50"
        />
        <StatCard
          label="In Progress"
          value={inProgress}
          icon={<Loader2 className="h-5 w-5 text-amber-600" />}
          color="bg-amber-50"
        />
      </motion.div>

      {/* Filter bar */}
      <motion.div
        className="flex flex-wrap items-center gap-3"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, delay: 0.1 }}
      >
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by candidate name…"
            className="pl-9 h-9"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        {/* Stage filter */}
        <Select value={stageFilter} onValueChange={(v) => { setStageFilter(v); setPage(1) }}>
          <SelectTrigger className="h-9 w-[180px]">
            <SelectValue placeholder="All stages" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            <SelectItem value="applied">Applied</SelectItem>
            <SelectItem value="screening">Screening</SelectItem>
            <SelectItem value="background">Background Check</SelectItem>
            <SelectItem value="assessment">Assessment</SelectItem>
            <SelectItem value="video_intro">Video Intro</SelectItem>
            <SelectItem value="interview">Interview</SelectItem>
            <SelectItem value="offer">Offer</SelectItem>
            <SelectItem value="hired">Hired</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>

        {/* Status filter */}
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
          <SelectTrigger className="h-9 w-[160px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="withdrawn">Withdrawn</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="accepted">Accepted</SelectItem>
            <SelectItem value="on_hold">On Hold</SelectItem>
          </SelectContent>
        </Select>

        <AnimatePresence>
          {hasFilters && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.15 }}
            >
              <Button variant="ghost" size="sm" className="h-9 gap-1.5" onClick={clearFilters}>
                <X className="h-3.5 w-3.5" />
                Clear filters
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Table */}
      <motion.div
        className="rounded-lg border border-border overflow-x-auto"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.15 }}
      >
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="w-[200px]">Candidate</TableHead>
              <TableHead>Job</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Match Score</TableHead>
              <TableHead>AI Score</TableHead>
              <TableHead>Applied</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableSkeleton />
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                  Failed to load applications. Please try again.
                </TableCell>
              </TableRow>
            ) : filteredApps.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Users className="h-8 w-8 text-muted-foreground/40" />
                    <span>No applications found</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              <AnimatePresence mode="popLayout">
                {filteredApps.map((app, i) => {
                  const candidateName = app.candidate_name ?? "Unknown"
                  const jobTitle      = app.job_title ?? "—"

                  return (
                    <motion.tr
                      key={app.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2, delay: Math.min(i * 0.03, 0.2) }}
                      className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
                    >
                      {/* Candidate */}
                      <TableCell className="py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar className="h-8 w-8 flex-shrink-0">
                            <AvatarFallback className="text-xs font-semibold bg-primary/10 text-primary">
                              {getInitials(candidateName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {candidateName}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      {/* Job */}
                      <TableCell className="py-3">
                        <span className="text-sm text-muted-foreground truncate max-w-[160px] block">
                          {jobTitle}
                        </span>
                      </TableCell>

                      {/* Stage */}
                      <TableCell className="py-3">
                        <Badge
                          variant="outline"
                          className={`text-xs capitalize ${STAGE_BADGE_CLASS[app.stage] ?? "bg-muted text-muted-foreground"}`}
                        >
                          {INTERVIEW_STAGE_LABELS[app.stage] ?? app.stage}
                        </Badge>
                      </TableCell>

                      {/* Status */}
                      <TableCell className="py-3">
                        <Badge
                          variant="outline"
                          className={`text-xs capitalize ${STATUS_BADGE_CLASS[app.status] ?? "bg-muted text-muted-foreground"}`}
                        >
                          {app.status}
                        </Badge>
                      </TableCell>

                      {/* Match score */}
                      <TableCell className="py-3">
                        {app.match_score != null ? (
                          <div className="flex items-center gap-2 min-w-[90px]">
                            <Progress value={app.match_score} className="h-1.5 flex-1" />
                            <span className="text-xs text-muted-foreground w-8 text-right">
                              {Math.round(app.match_score)}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      {/* AI score (interview_score) */}
                      <TableCell className="py-3">
                        {app.interview_score != null ? (
                          <span className="text-sm text-foreground font-medium">
                            {Math.round(app.interview_score)}%
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      {/* Applied */}
                      <TableCell className="py-3 text-sm text-muted-foreground">
                        {formatDate(app.created_at)}
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="py-3 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 gap-1 text-xs"
                          onClick={() => openSheet(app.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </TableCell>
                    </motion.tr>
                  )
                })}
              </AnimatePresence>
            )}
          </TableBody>
        </Table>
      </motion.div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Page {page} of {totalPages}
          {totalCount > 0 && ` · ${totalCount} total`}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      </div>

      {/* Detail sheet */}
      <AppDetailSheet
        appId={selectedAppId}
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  )
}
