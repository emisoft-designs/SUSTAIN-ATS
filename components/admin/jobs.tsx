"use client"

import * as React from "react"
import { motion, AnimatePresence } from "framer-motion"
import { format } from "date-fns"
import { toast } from "sonner"
import {
  Search, X, Eye, Trash2, Globe, Briefcase, Clock, MapPin,
  ChevronLeft, ChevronRight, Building2, User, Calendar,
  DollarSign, FileText, ToggleLeft, ToggleRight, Pencil, Save,
  CheckCircle2, XCircle, AlertTriangle,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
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
  SheetFooter,
} from "@/components/ui/sheet"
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
import { Card, CardContent } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Textarea } from "@/components/ui/textarea"

import {
  useAdminJobs,
  useAdminJob,
  useAdminUpdateJob,
  useAdminDeleteJob,
  useAdminPublishJob,
  useAdminUnpublishJob,
} from "@/hooks"
import type { JobPost } from "@/types/jobs.types"

// ─── helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso?: string) {
  if (!iso) return "—"
  try { return format(new Date(iso), "MMM d, yyyy") } catch { return "—" }
}

function formatSalary(min?: number, max?: number, currency = "USD") {
  if (!min && !max) return "—"
  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n)
  if (min && max) return `${fmt(min)} – ${fmt(max)}`
  if (min) return `From ${fmt(min)}`
  return `Up to ${fmt(max!)}`
}

function getInitials(name?: string) {
  if (!name) return "?"
  return name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)
}

// ─── badge colour maps ────────────────────────────────────────────────────────

const JOB_TYPE_CLASS: Record<string, string> = {
  remote:    "bg-teal-100 text-teal-700 border-teal-200",
  full_time: "bg-blue-100 text-blue-700 border-blue-200",
  contract:  "bg-amber-100 text-amber-700 border-amber-200",
  part_time: "bg-purple-100 text-purple-700 border-purple-200",
  internship:"bg-pink-100 text-pink-700 border-pink-200",
}

const LEVEL_CLASS: Record<string, string> = {
  junior:    "bg-gray-100 text-gray-700 border-gray-200",
  mid:       "bg-blue-100 text-blue-700 border-blue-200",
  senior:    "bg-purple-100 text-purple-700 border-purple-200",
  lead:      "bg-amber-100 text-amber-700 border-amber-200",
  executive: "bg-red-100 text-red-700 border-red-200",
  entry:     "bg-gray-100 text-gray-700 border-gray-200",
}

const JOB_TYPE_LABEL: Record<string, string> = {
  remote:    "Remote",
  full_time: "Full-time",
  contract:  "Contract",
  part_time: "Part-time",
  internship:"Internship",
  temporary: "Temporary",
}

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

// ─── skeleton rows ────────────────────────────────────────────────────────────

function TableSkeleton() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, i) => (
        <TableRow key={i}>
          {Array.from({ length: 8 }).map((__, j) => (
            <TableCell key={j}>
              <Skeleton className="h-4 w-full" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  )
}

// ─── job detail sheet ─────────────────────────────────────────────────────────

interface JobDetailSheetProps {
  jobId: string | null
  open: boolean
  onClose: () => void
}

function JobDetailSheet({ jobId, open, onClose }: JobDetailSheetProps) {
  const { data: job, isLoading } = useAdminJob(jobId ?? "")
  const updateJob    = useAdminUpdateJob()
  const deleteJob    = useAdminDeleteJob()
  const publishJob   = useAdminPublishJob()
  const unpublishJob = useAdminUnpublishJob()

  const [editMode, setEditMode] = React.useState(false)
  const [title, setTitle]       = React.useState("")
  const [location, setLocation] = React.useState("")
  const [isActive, setIsActive] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)

  React.useEffect(() => {
    if (job) {
      setTitle(job.title)
      setLocation(job.location ?? "")
      setIsActive(job.is_active ?? false)
      setEditMode(false)
    }
  }, [job])

  function handleSave() {
    if (!job) return
    updateJob.mutate(
      { id: job.id, data: { title, location, is_active: isActive } },
      {
        onSuccess: () => {
          toast.success("Job updated successfully")
          setEditMode(false)
        },
        onError: () => toast.error("Failed to update job"),
      }
    )
  }

  function handlePublishToggle() {
    if (!job) return
    if (job.is_published) {
      unpublishJob.mutate(job.id, {
        onSuccess: () => toast.success("Job unpublished"),
        onError:   () => toast.error("Failed to unpublish job"),
      })
    } else {
      publishJob.mutate(job.id, {
        onSuccess: () => toast.success("Job published"),
        onError:   () => toast.error("Failed to publish job"),
      })
    }
  }

  function handleDelete() {
    if (!job) return
    deleteJob.mutate(job.id, {
      onSuccess: () => {
        toast.success("Job deleted")
        setDeleteOpen(false)
        onClose()
      },
      onError: () => toast.error("Failed to delete job"),
    })
  }

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <SheetContent className="w-[600px] sm:max-w-[600px] flex flex-col p-0">
        {isLoading || !job ? (
          <div className="p-6 flex flex-col gap-4">
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : (
          <>
            {/* Header */}
            <SheetHeader className="p-6 pb-4 border-b border-border">
              <div className="flex items-start justify-between gap-3 pr-8">
                <div className="flex-1 min-w-0">
                  {editMode ? (
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="text-lg font-semibold h-auto py-1"
                    />
                  ) : (
                    <SheetTitle className="text-lg font-semibold leading-snug">
                      {job.title}
                    </SheetTitle>
                  )}
                  <SheetDescription className="mt-1">
                    {job.company_name ?? ""}
                    {job.department ? ` · ${job.department}` : ""}
                  </SheetDescription>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                <Badge
                  variant="outline"
                  className={job.is_published
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-gray-100 text-gray-600 border-gray-200"}
                >
                  {job.is_published ? "Published" : "Unpublished"}
                </Badge>
                <Badge
                  variant="outline"
                  className={JOB_TYPE_CLASS[job.job_type ?? "full_time"] ?? "bg-muted text-muted-foreground"}
                >
                  {JOB_TYPE_LABEL[job.job_type ?? "full_time"] ?? job.job_type ?? "full_time"}
                </Badge>
                <Badge
                  variant="outline"
                  className={LEVEL_CLASS[job.experience_level ?? "mid"] ?? "bg-muted text-muted-foreground"}
                >
                  {job.experience_level}
                </Badge>
              </div>
            </SheetHeader>

            {/* Body */}
            <ScrollArea className="flex-1">
              <div className="p-6 flex flex-col gap-6">

                {/* Recruiter info */}
                {job.recruiter_name && (
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="text-sm font-medium bg-primary/10 text-primary">
                        {getInitials(job.recruiter_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium text-foreground">{job.recruiter_name}</p>
                      <p className="text-xs text-muted-foreground">Recruiter</p>
                    </div>
                  </div>
                )}

                {/* Description */}
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-2">Description</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap line-clamp-[12]">
                    {job.description}
                  </p>
                </div>

                <Separator />

                {/* Details grid */}
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-3">Details</h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">

                    {/* Location */}
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> Location
                      </span>
                      {editMode ? (
                        <Input
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          className="h-8"
                        />
                      ) : (
                        <span className="font-medium">{job.location}</span>
                      )}
                    </div>

                    {/* Type */}
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Briefcase className="h-3 w-3" /> Type
                      </span>
                      <span className="font-medium capitalize">{JOB_TYPE_LABEL[job.job_type ?? "full_time"] ?? job.job_type ?? "full_time"}</span>
                    </div>

                    {/* Salary */}
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <DollarSign className="h-3 w-3" /> Salary
                      </span>
                      <span className="font-medium">
                        {formatSalary(job.salary_min, job.salary_max, job.currency)}
                      </span>
                    </div>

                    {/* Deadline */}
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Deadline
                      </span>
                      <span className="font-medium">{formatDate(job.deadline ?? "0")}</span>
                    </div>

                    {/* Created */}
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> Created
                      </span>
                      <span className="font-medium">{formatDate(job.created_at)}</span>
                    </div>

                    {/* Updated */}
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> Updated
                      </span>
                      <span className="font-medium">{formatDate(job.updated_at)}</span>
                    </div>

                    {/* Applications */}
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <User className="h-3 w-3" /> Applications
                      </span>
                      <span className="font-medium">{job.applications_count ?? 0}</span>
                    </div>
                  </div>
                </div>

                {/* Edit: active toggle */}
                {editMode && (
                  <>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <Label htmlFor="sheet-active-toggle" className="text-sm font-medium">
                        Active status
                      </Label>
                      <Switch
                        id="sheet-active-toggle"
                        checked={isActive}
                        onCheckedChange={setIsActive}
                      />
                    </div>
                  </>
                )}
              </div>
            </ScrollArea>

            {/* Footer */}
            <SheetFooter className="p-4 border-t border-border bg-muted/30">
              <div className="flex w-full items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {/* Publish / Unpublish */}
                  <Button
                    size="sm"
                    variant="outline"
                    className={job.is_published
                      ? "border-amber-300 text-amber-700 hover:bg-amber-50"
                      : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"}
                    disabled={publishJob.isPending || unpublishJob.isPending}
                    onClick={handlePublishToggle}
                  >
                    {job.is_published ? (
                      <><ToggleLeft className="h-4 w-4 mr-1" />Unpublish</>
                    ) : (
                      <><ToggleRight className="h-4 w-4 mr-1" />Publish</>
                    )}
                  </Button>

                  {/* Delete */}
                  <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="outline" className="border-red-300 text-red-600 hover:bg-red-50">
                        <Trash2 className="h-4 w-4 mr-1" />Delete
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete this job?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Delete this job? Applications linked to it may also be affected.
                          This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          variant="destructive"
                          onClick={handleDelete}
                          disabled={deleteJob.isPending}
                        >
                          {deleteJob.isPending ? "Deleting…" : "Delete"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>

                <div className="flex items-center gap-2">
                  {editMode ? (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setEditMode(false)}>
                        Cancel
                      </Button>
                      <Button size="sm" onClick={handleSave} disabled={updateJob.isPending}>
                        <Save className="h-4 w-4 mr-1" />
                        {updateJob.isPending ? "Saving…" : "Save"}
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setEditMode(true)}>
                      <Pencil className="h-4 w-4 mr-1" />Edit
                    </Button>
                  )}
                </div>
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

// ─── main page ────────────────────────────────────────────────────────────────

export default function AdminJobsPage() {
  // Filter state
  const [searchInput, setSearchInput] = React.useState("")
  const [search, setSearch]           = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [page, setPage]               = React.useState(1)

  // Sheet
  const [selectedJobId, setSelectedJobId] = React.useState<string | null>(null)
  const [sheetOpen, setSheetOpen]         = React.useState(false)

  // Delete dialog (table-level)
  const [deleteTarget, setDeleteTarget] = React.useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)

  // Hooks
  const deleteJob    = useAdminDeleteJob()
  const publishJob   = useAdminPublishJob()
  const unpublishJob = useAdminUnpublishJob()

  // Debounce search 400 ms
  React.useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput)
      setPage(1)
    }, 400)
    return () => clearTimeout(t)
  }, [searchInput])

  // Derive API filters from statusFilter
  const apiFilters = React.useMemo(() => {
    const base = { search: search || undefined, page }
    if (statusFilter === "published")   return { ...base, is_published: true  }
    if (statusFilter === "unpublished") return { ...base, is_published: false }
    if (statusFilter === "active")      return { ...base, is_active: true     }
    if (statusFilter === "inactive")    return { ...base, is_active: false    }
    return base
  }, [search, statusFilter, page])

  const { data, isLoading, isError } = useAdminJobs(apiFilters)
  const jobs      = data?.results ?? []
  const totalCount = data?.count ?? 0
  const totalPages = Math.max(1, Math.ceil(totalCount / 20))

  // Stats (need all jobs for published/active counts — use separate queries)
  const { data: allData }        = useAdminJobs({ page: 1 })
  const { data: publishedData }  = useAdminJobs({ is_published: true, page: 1 })
  const { data: activeData }     = useAdminJobs({ is_active: true, page: 1 })

  function clearFilters() {
    setSearchInput("")
    setSearch("")
    setStatusFilter("all")
    setPage(1)
  }

  function openSheet(id: string) {
    setSelectedJobId(id)
    setSheetOpen(true)
  }

  function handlePublishToggle(job: JobPost) {
    if (job.is_published) {
      unpublishJob.mutate(job.id, {
        onSuccess: () => toast.success("Job unpublished"),
        onError:   () => toast.error("Failed to unpublish job"),
      })
    } else {
      publishJob.mutate(job.id, {
        onSuccess: () => toast.success("Job published"),
        onError:   () => toast.error("Failed to publish job"),
      })
    }
  }

  function confirmDelete(id: string) {
    setDeleteTarget(id)
    setDeleteDialogOpen(true)
  }

  function handleDelete() {
    if (!deleteTarget) return
    deleteJob.mutate(deleteTarget, {
      onSuccess: () => {
        toast.success("Job deleted")
        setDeleteDialogOpen(false)
        setDeleteTarget(null)
      },
      onError: () => toast.error("Failed to delete job"),
    })
  }

  const hasFilters = searchInput !== "" || statusFilter !== "all"

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <h1 className="text-2xl font-bold text-foreground">Job Moderation</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Review and manage all job postings
        </p>
      </motion.div>

      {/* Stats row */}
      <motion.div
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
      >
        <StatCard
          label="Total Jobs"
          value={allData?.count ?? "—"}
          icon={<Briefcase className="h-5 w-5 text-blue-600" />}
          color="bg-blue-50"
        />
        <StatCard
          label="Published Jobs"
          value={publishedData?.count ?? "—"}
          icon={<Globe className="h-5 w-5 text-emerald-600" />}
          color="bg-emerald-50"
        />
        <StatCard
          label="Active Jobs"
          value={activeData?.count ?? "—"}
          icon={<CheckCircle2 className="h-5 w-5 text-purple-600" />}
          color="bg-purple-50"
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
            placeholder="Search jobs…"
            className="pl-9 h-9"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
          <SelectTrigger className="h-9 w-[180px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="published">Published</SelectItem>
            <SelectItem value="unpublished">Unpublished</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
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
              <TableHead className="w-[220px]">Job</TableHead>
              <TableHead>Location / Type</TableHead>
              <TableHead>Level</TableHead>
              <TableHead>Published</TableHead>
              <TableHead>Active</TableHead>
              <TableHead>Applications</TableHead>
              <TableHead>Deadline</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableSkeleton />
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                  Failed to load jobs. Please try again.
                </TableCell>
              </TableRow>
            ) : jobs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <FileText className="h-8 w-8 text-muted-foreground/40" />
                    <span>No jobs found</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              <AnimatePresence mode="popLayout">
                {jobs.map((job, i) => (
                  <motion.tr
                    key={job.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2, delay: Math.min(i * 0.03, 0.2) }}
                    className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
                  >
                    {/* Job */}
                    <TableCell className="py-3">
                      <div>
                        <p className="font-semibold text-foreground text-sm leading-snug">
                          {job.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {job.company_name ?? job.department ?? "—"}
                        </p>
                      </div>
                    </TableCell>

                    {/* Location + Type */}
                    <TableCell className="py-3">
                      <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          {job.location}
                        </span>
                        <Badge
                          variant="outline"
                          className={`w-fit text-xs ${JOB_TYPE_CLASS[job.job_type ?? "full_time"] ?? "bg-muted text-muted-foreground"}`}
                        >
                          {JOB_TYPE_LABEL[job.job_type ?? "full_time"] ?? job.job_type ?? "full_time"}
                        </Badge>
                      </div>
                    </TableCell>

                    {/* Level */}
                    <TableCell className="py-3">
                      <Badge
                        variant="outline"
                        className={`text-xs capitalize ${LEVEL_CLASS[job.experience_level ?? "mid"] ?? "bg-muted text-muted-foreground"}`}
                      >
                        {job.experience_level}
                      </Badge>
                    </TableCell>

                    {/* Published */}
                    <TableCell className="py-3">
                      <Badge
                        variant="outline"
                        className={job.is_published
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-xs"
                          : "bg-gray-100 text-gray-600 border-gray-200 text-xs"}
                      >
                        {job.is_published ? "Published" : "Unpublished"}
                      </Badge>
                    </TableCell>

                    {/* Active dot */}
                    <TableCell className="py-3">
                      <span className="flex items-center gap-1.5 text-xs">
                        <span
                          className={`h-2 w-2 rounded-full flex-shrink-0 ${
                            job.is_active ? "bg-green-500" : "bg-red-400"
                          }`}
                        />
                        {job.is_active ? "Active" : "Inactive"}
                      </span>
                    </TableCell>

                    {/* Applications */}
                    <TableCell className="py-3 text-sm text-center">
                      {job.applications_count ?? 0}
                    </TableCell>

                    {/* Deadline */}
                    <TableCell className="py-3 text-sm text-muted-foreground">
                      {formatDate(job.deadline ?? "0")}
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="py-3">
                      <div className="flex items-center justify-end gap-1">
                        {/* View */}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 gap-1 text-xs"
                          onClick={() => openSheet(job.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>

                        {/* Publish toggle */}
                        <Button
                          size="sm"
                          variant="outline"
                          className={`h-8 text-xs ${
                            job.is_published
                              ? "border-amber-300 text-amber-700 hover:bg-amber-50"
                              : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                          }`}
                          disabled={publishJob.isPending || unpublishJob.isPending}
                          onClick={() => handlePublishToggle(job)}
                        >
                          {job.is_published ? "Unpublish" : "Publish"}
                        </Button>

                        {/* Delete */}
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => confirmDelete(job.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </div>
                    </TableCell>
                  </motion.tr>
                ))}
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

      {/* Table-level delete confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this job?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete this job? Applications linked to it may also be affected.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteTarget(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteJob.isPending}
            >
              {deleteJob.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Detail sheet */}
      <JobDetailSheet
        jobId={selectedJobId}
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  )
}
