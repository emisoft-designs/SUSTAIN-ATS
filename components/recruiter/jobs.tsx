'use client'

import { useState, useMemo, useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  useReactTable, getCoreRowModel, flexRender,
  type ColumnDef, type SortingState, getSortedRowModel,
} from '@tanstack/react-table'
import {
  Plus, Search, Briefcase, Eye, Edit3, Trash2,
  Globe, GlobeLock, MoreHorizontal, RefreshCw,
  Users, Star, MessageSquare, CheckCircle2, XCircle,
  Loader2, UserPlus, ClipboardList,
  ChevronUp, ChevronDown, ChevronsUpDown,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/tabs'
import {
  Pagination, PaginationContent, PaginationEllipsis,
  PaginationItem, PaginationLink, PaginationNext, PaginationPrevious,
} from '@/components/ui/pagination'
import { CreateJobSheet } from '@/components/jobs/job-create-form'
import { StageBadge } from '@/components/shared/stage-badge'
import {
  useJobs, useDeleteJob, usePublishJob, useUnpublishJob,
} from '@/hooks'
import {
  useJobApplications,
  useJobCandidateSearch,
  useInterviewerRecommendations,
  useDecideJobApplication,
  useApproveInterviewerRecommendation,
  useRejectInterviewerRecommendation,
  useSuggestCandidates,
} from '@/hooks/use-recruiter-jobs'
import { useGetOrCreateChatRoom } from '@/hooks/use-chat'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { formatDistanceToNow } from 'date-fns'
import type { JobPost } from '@/types/jobs.types'
import { toUIJobPost } from '@/types/jobs.types'
import type { Application } from '@/types/applications.types'
import type { InterviewerRecommendation, CandidateSearchResult } from '@/services/recruiter-jobs.service'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const PAGE_SIZE = 15

const STATUS_BADGE: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300',
  Draft:  'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300',
  Closed: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-300',
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function initials(name?: string) {
  return (name ?? '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
}

function buildPageItems(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const items: (number | 'ellipsis')[] = [1]
  if (current > 3) items.push('ellipsis')
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p++) items.push(p)
  if (current < total - 2) items.push('ellipsis')
  items.push(total)
  return items
}

// ─────────────────────────────────────────────────────────────────────────────
// Applications tab (inside JobDetailsDialog)
// ─────────────────────────────────────────────────────────────────────────────

function JobApplicationsTab({ jobId }: { jobId: string }) {
  const [stageFilter, setStageFilter] = useState('all')
  const { data, isLoading } = useJobApplications(
    jobId,
    stageFilter !== 'all' ? { stage: stageFilter as any } : undefined,
  )
  const decideApp = useDecideJobApplication()
  const apps: Application[] = data?.results ?? []

  const handleDecide = (appId: string, decision: 'approved' | 'rejected' | 'shortlisted') => {
    decideApp.mutate(
      { jobId, appId, payload: { decision } },
      {
        onSuccess: () => toast.success(`Application ${decision}`),
        onError:   () => toast.error('Action failed'),
      },
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-40 h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {['all','applied','screening','background','assessment','video_intro','interview','offer','hired','rejected'].map(s => (
              <SelectItem key={s} value={s} className="text-xs capitalize">{s.replace('_', ' ')}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground self-center">{data?.count ?? apps.length} records</span>
      </div>
      {isLoading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>
      ) : apps.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          <ClipboardList className="w-8 h-8 mx-auto mb-2 text-muted-foreground/30" />
          No applications for this stage.
        </div>
      ) : (
        <div className="space-y-1.5">
          {apps.map(app => (
            <div key={app.id} className="flex items-center gap-3 p-3 rounded-lg border hover:border-primary/20 bg-card">
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  {initials(app.candidate_name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{app.candidate_name ?? 'Candidate'}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <StageBadge stage={app.stage} size="xs" />
                  <span className="text-xs text-muted-foreground">Match: {app.match_score ?? 0}%</span>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-emerald-600 hover:bg-emerald-50"
                  onClick={() => handleDecide(app.id, 'approved')} disabled={decideApp.isPending}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </Button>
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-amber-600 hover:bg-amber-50"
                  onClick={() => handleDecide(app.id, 'shortlisted')} disabled={decideApp.isPending}>
                  <Star className="w-3.5 h-3.5" />
                </Button>
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-red-600 hover:bg-red-50"
                  onClick={() => handleDecide(app.id, 'rejected')} disabled={decideApp.isPending}>
                  <XCircle className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Candidate search tab
// ─────────────────────────────────────────────────────────────────────────────

function CandidateSearchTab({ jobId }: { jobId: string }) {
  const [query, setQuery]       = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const suggestMutation         = useSuggestCandidates()
  const { data: results, isLoading, isFetching } = useJobCandidateSearch(jobId, query)

  const toggleSelect = (id: string) =>
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const handleSuggest = () => {
    if (!selected.length) return
    suggestMutation.mutate(
      { jobId, payload: { candidate_ids: selected } },
      {
        onSuccess: (res) => { toast.success(`${res.queued} candidate(s) added to priority queue`); setSelected([]) },
        onError: () => toast.error('Failed to suggest candidates'),
      },
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
        <Input placeholder="Search candidates by skill, name, location…" value={query}
          onChange={e => setQuery(e.target.value)} className="pl-9 h-9 text-sm" />
        {(isLoading || isFetching) && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 animate-spin text-muted-foreground" />
        )}
      </div>
      {selected.length > 0 && (
        <div className="flex items-center justify-between bg-primary/5 border border-primary/20 rounded-lg p-2.5">
          <span className="text-xs font-medium">{selected.length} selected</span>
          <Button size="sm" className="h-7 text-xs gap-1 gradient-brand text-white"
            onClick={handleSuggest} disabled={suggestMutation.isPending}>
            {suggestMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3" />}
            Suggest to Pipeline
          </Button>
        </div>
      )}
      {query.trim().length < 2 ? (
        <p className="text-xs text-muted-foreground text-center py-6">Type at least 2 characters to search.</p>
      ) : results && results.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-6">No candidates found.</p>
      ) : (
        <div className="space-y-1.5">
          {(results ?? []).map((r: CandidateSearchResult) => {
            const isSelected = selected.includes(r.candidate.id)
            return (
              <div key={r.candidate.id} onClick={() => toggleSelect(r.candidate.id)}
                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                  isSelected ? 'border-primary bg-primary/5' : 'hover:border-primary/20 bg-card'
                }`}>
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarImage src={r.candidate.avatar_url} />
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                    {initials(r.candidate.full_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{r.candidate.full_name}</p>
                  <p className="text-xs text-muted-foreground truncate">{r.candidate.headline}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-bold text-primary">
                    {r.match_score?.match_percentage ?? Math.round((r.match_score?.ranking_score ?? 0) * 100)}%
                  </p>
                  <p className="text-[10px] text-muted-foreground">match</p>
                </div>
                {r.is_suggested && (
                  <Badge className="text-[10px] bg-amber-50 text-amber-700 border-amber-200 shrink-0">In queue</Badge>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Interviewer recommendations tab
// ─────────────────────────────────────────────────────────────────────────────

function InterviewerRecommendationsTab({ jobId, recruiterId }: { jobId: string; recruiterId?: string }) {
  const { data: recs, isLoading } = useInterviewerRecommendations(jobId)
  const approveMutation = useApproveInterviewerRecommendation()
  const rejectMutation  = useRejectInterviewerRecommendation()
  const createChatRoom  = useGetOrCreateChatRoom()
  const router          = useRouter()
  const [notes, setNotes] = useState<Record<string, string>>({})

  const handleApprove = (rec: InterviewerRecommendation) => {
    approveMutation.mutate(
      { jobId, candidateId: rec.candidate, payload: { notes: notes[rec.id] } },
      {
        onSuccess: (updated) => {
          toast.success(`${rec.candidate_name} approved`)
          if (updated.chat_room_id) router.push('/recruiter/messages')
        },
        onError: () => toast.error('Failed to approve'),
      },
    )
  }

  const handleReject = (rec: InterviewerRecommendation) => {
    rejectMutation.mutate(
      { jobId, candidateId: rec.candidate, payload: { notes: notes[rec.id] } },
      {
        onSuccess: () => toast.success(`${rec.candidate_name} rejected`),
        onError:   () => toast.error('Failed to reject'),
      },
    )
  }

  const handleMessage = (rec: InterviewerRecommendation) => {
    if (!recruiterId) return
    createChatRoom.mutate(
      { candidate: rec.candidate, recruiter: recruiterId, application: undefined },
      {
        onSuccess: () => router.push('/recruiter/messages'),
        onError:   () => toast.error('Could not open chat'),
      },
    )
  }

  if (isLoading) return <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-20 rounded-lg" />)}</div>

  if (!recs || recs.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">
        <Star className="w-8 h-8 mx-auto mb-2 text-muted-foreground/30" />
        No candidates recommended by interviewers yet.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {recs.map(rec => (
        <div key={rec.id} className="rounded-lg border p-4 space-y-3 bg-card">
          <div className="flex items-start gap-3">
            <Avatar className="h-10 w-10 shrink-0">
              <AvatarImage src={rec.candidate_avatar_url} />
              <AvatarFallback className="bg-primary/10 text-primary font-semibold">{initials(rec.candidate_name)}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-semibold">{rec.candidate_name}</p>
                {rec.recruiter_approved === true  && <Badge className="text-[10px] bg-emerald-100 text-emerald-700">Approved</Badge>}
                {rec.recruiter_approved === false && <Badge className="text-[10px] bg-red-100 text-red-700">Rejected</Badge>}
                {rec.recruiter_approved === null  && <Badge className="text-[10px] bg-amber-100 text-amber-700">Pending Review</Badge>}
              </div>
              {rec.candidate_headline && <p className="text-xs text-muted-foreground mt-0.5 truncate">{rec.candidate_headline}</p>}
              <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                <span>Interview: <strong>{rec.interview_score}%</strong></span>
                <span>Final: <strong>{rec.final_score}%</strong></span>
              </div>
            </div>
          </div>
          {rec.recommendation_notes && (
            <p className="text-xs text-muted-foreground bg-muted/40 rounded p-2 leading-relaxed">
              <strong className="text-foreground">Interviewer notes:</strong> {rec.recommendation_notes}
            </p>
          )}
          {rec.recruiter_approved === null && (
            <>
              <Textarea placeholder="Add screening notes (optional)…"
                value={notes[rec.id] ?? ''} onChange={e => setNotes(prev => ({ ...prev, [rec.id]: e.target.value }))}
                className="text-xs min-h-[60px] resize-none" />
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="gap-1 text-emerald-600 border-emerald-200 hover:bg-emerald-50 flex-1"
                  onClick={() => handleApprove(rec)} disabled={approveMutation.isPending}>
                  <CheckCircle2 className="w-3.5 h-3.5" />Approve
                </Button>
                <Button size="sm" variant="outline" className="gap-1 text-red-600 border-red-200 hover:bg-red-50 flex-1"
                  onClick={() => handleReject(rec)} disabled={rejectMutation.isPending}>
                  <XCircle className="w-3.5 h-3.5" />Reject
                </Button>
              </div>
            </>
          )}
          {rec.recruiter_approved === true && (
            <Button size="sm" variant="outline" className="gap-1.5 w-full"
              onClick={() => handleMessage(rec)} disabled={createChatRoom.isPending}>
              <MessageSquare className="w-3.5 h-3.5" />Message {rec.candidate_name.split(' ')[0]}
            </Button>
          )}
        </div>
      ))}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Job Details Dialog (tabbed)
// ─────────────────────────────────────────────────────────────────────────────

function JobDetailsDialog({
  job, open, onClose, onEdit, recruiterId,
}: {
  job: JobPost | null
  open: boolean
  onClose: () => void
  onEdit: () => void
  recruiterId?: string
}) {
  const uiJob = useMemo(() => job ? toUIJobPost(job) : null, [job])
  if (!job || !uiJob) return null

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl w-full max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="p-2 bg-primary/10 rounded-lg shrink-0">
                <Briefcase className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base truncate">{job.title}</DialogTitle>
                <DialogDescription className="text-xs">{job.company_name} · {job.location ?? '—'}</DialogDescription>
                <div className="flex gap-2 mt-1.5 flex-wrap">
                  <Badge variant="outline" className={`text-xs ${STATUS_BADGE[uiJob.status]}`}>{uiJob.status}</Badge>
                  {uiJob.salary && <Badge variant="secondary" className="text-xs">{uiJob.salary}</Badge>}
                  <Badge variant="secondary" className="text-xs">{job.applications_count ?? 0} applicants</Badge>
                </div>
              </div>
            </div>
            <Button size="sm" variant="outline" className="gap-1 shrink-0" onClick={onEdit}>
              <Edit3 className="w-3 h-3" />Edit
            </Button>
          </div>
        </DialogHeader>

        <Tabs defaultValue="applications" className="flex flex-col flex-1 overflow-hidden">
          <TabsList className="mx-6 mt-3 shrink-0 justify-start">
            <TabsTrigger value="applications" className="text-xs gap-1.5">
              <ClipboardList className="w-3.5 h-3.5" />Applications
            </TabsTrigger>
            <TabsTrigger value="search" className="text-xs gap-1.5">
              <Search className="w-3.5 h-3.5" />Search Candidates
            </TabsTrigger>
            <TabsTrigger value="recommended" className="text-xs gap-1.5">
              <Star className="w-3.5 h-3.5" />Recommended
            </TabsTrigger>
          </TabsList>
          <ScrollArea className="flex-1 px-6 pb-6 pt-3">
            <TabsContent value="applications" className="mt-0"><JobApplicationsTab jobId={job.id} /></TabsContent>
            <TabsContent value="search" className="mt-0">
              <div className="mb-3 p-3 bg-blue-50 dark:bg-blue-950 rounded-lg">
                <p className="text-xs text-blue-700 dark:text-blue-300">
                  Search for AI-matched candidates and suggest them to the interview pipeline.
                </p>
              </div>
              <CandidateSearchTab jobId={job.id} />
            </TabsContent>
            <TabsContent value="recommended" className="mt-0">
              <div className="mb-3 p-3 bg-violet-50 dark:bg-violet-950 rounded-lg">
                <p className="text-xs text-violet-700 dark:text-violet-300">
                  Candidates recommended by interviewers after passing the recruitment pipeline.
                </p>
              </div>
              <InterviewerRecommendationsTab jobId={job.id} recruiterId={recruiterId} />
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function RecruiterJobsPage() {
  const [search,       setSearch]      = useState('')
  const [debouncedSearch, setDebounced] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page,         setPage]        = useState(1)
  const [sorting,      setSorting]     = useState<SortingState>([])
  const [viewingJob,   setViewingJob]  = useState<JobPost | null>(null)
  const [editingJob,   setEditingJob]  = useState<JobPost | null>(null)
  const [createOpen,   setCreateOpen]  = useState(false)

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])

  // Reset page on filter change
  useEffect(() => { setPage(1) }, [statusFilter])

  const queryFilters = useMemo(() => ({
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(statusFilter === 'active' && { is_active: true,  is_published: true  }),
    ...(statusFilter === 'draft'  && { is_active: true,  is_published: false }),
    ...(statusFilter === 'paused' && { is_active: false  }),
    ordering:  '-created_at' as const,
    page,
    page_size: PAGE_SIZE,
  }), [debouncedSearch, statusFilter, page])

  const { data: jobsData, isLoading, isFetching } = useJobs(queryFilters)
  const deleteJob    = useDeleteJob()
  const publishJob   = usePublishJob()
  const unpublishJob = useUnpublishJob()

  const jobs       = jobsData?.results ?? []
  const totalCount = jobsData?.count ?? 0
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  // Summary counts from current page (approximate when paginated)
  const activeCount     = jobs.filter(j => j.is_active && j.is_published).length
  const draftsCount     = jobs.filter(j => j.is_active && !j.is_published).length
  const totalApplicants = jobs.reduce((s, j) => s + (j.applications_count ?? 0), 0)

  const handleDelete = useCallback((id: string) => {
    if (!confirm('Delete this job post? This cannot be undone.')) return
    deleteJob.mutate(id, { onSuccess: () => toast.success('Job deleted') })
  }, [deleteJob])

  const handlePublish   = useCallback((id: string) =>
    publishJob.mutate(id,   { onSuccess: () => toast.success('Job published')   }), [publishJob])
  const handleUnpublish = useCallback((id: string) =>
    unpublishJob.mutate(id, { onSuccess: () => toast.success('Job unpublished') }), [unpublishJob])

  // ── TanStack Table columns ─────────────────────────────────────────────────
  const columns = useMemo<ColumnDef<JobPost>[]>(() => [
    {
      accessorKey: 'title',
      header: ({ column }) => (
        <button className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Position
          {column.getIsSorted() === 'asc'  ? <ChevronUp className="w-3 h-3" />
           : column.getIsSorted() === 'desc' ? <ChevronDown className="w-3 h-3" />
           : <ChevronsUpDown className="w-3 h-3 opacity-40" />}
        </button>
      ),
      cell: ({ row }) => {
        const job = row.original
        return (
          <div className="min-w-0">
            <p className="font-medium text-sm truncate max-w-[220px]">{job.title}</p>
            <p className="text-xs text-muted-foreground truncate max-w-[220px]">
              {job.department ?? '—'} · {job.location ?? '—'}
            </p>
          </div>
        )
      },
    },
    {
      accessorKey: 'status',
      header: () => <span className="text-xs font-medium text-muted-foreground">Status</span>,
      cell: ({ row }) => {
        const uiJob = toUIJobPost(row.original)
        return (
          <Badge variant="outline" className={`text-xs whitespace-nowrap ${STATUS_BADGE[uiJob.status] ?? STATUS_BADGE.Draft}`}>
            {uiJob.status}
          </Badge>
        )
      },
    },
    {
      accessorKey: 'job_type',
      header: () => <span className="text-xs font-medium text-muted-foreground">Type</span>,
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground capitalize whitespace-nowrap">
          {row.original.job_type?.replace('_', ' ') ?? '—'}
        </span>
      ),
    },
    {
      accessorKey: 'applications_count',
      header: ({ column }) => (
        <button className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Applicants
          {column.getIsSorted() === 'asc'  ? <ChevronUp className="w-3 h-3" />
           : column.getIsSorted() === 'desc' ? <ChevronDown className="w-3 h-3" />
           : <ChevronsUpDown className="w-3 h-3 opacity-40" />}
        </button>
      ),
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="text-sm font-medium">{row.original.applications_count ?? 0}</span>
        </div>
      ),
    },
    {
      accessorKey: 'created_at',
      header: ({ column }) => (
        <button className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Posted
          {column.getIsSorted() === 'asc'  ? <ChevronUp className="w-3 h-3" />
           : column.getIsSorted() === 'desc' ? <ChevronDown className="w-3 h-3" />
           : <ChevronsUpDown className="w-3 h-3 opacity-40" />}
        </button>
      ),
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {row.original.created_at
            ? formatDistanceToNow(new Date(row.original.created_at), { addSuffix: true })
            : '—'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: () => null,
      cell: ({ row }) => {
        const job   = row.original
        const uiJob = toUIJobPost(job)
        return (
          <div className="flex items-center justify-end gap-1">
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0"
              onClick={() => setViewingJob(job)}>
              <Eye className="w-3.5 h-3.5" />
            </Button>
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0"
              onClick={() => setEditingJob(job)}>
              <Edit3 className="w-3.5 h-3.5" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="ghost" className="h-7 w-7">
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {uiJob.status !== 'Active' ? (
                  <DropdownMenuItem onClick={() => handlePublish(job.id)} className="gap-2">
                    <Globe className="w-3.5 h-3.5 text-emerald-600" />Publish
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={() => handleUnpublish(job.id)} className="gap-2">
                    <GlobeLock className="w-3.5 h-3.5 text-amber-600" />Unpublish
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleDelete(job.id)}
                  className="gap-2 text-destructive focus:text-destructive">
                  <Trash2 className="w-3.5 h-3.5" />Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )
      },
    },
  ], [handleDelete, handlePublish, handleUnpublish])

  const table = useReactTable({
    data: jobs,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualPagination: true,
    pageCount: totalPages,
  })

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Job Posts</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isLoading ? 'Loading…' : `${totalCount} position${totalCount !== 1 ? 's' : ''}`}
            {isFetching && !isLoading && <RefreshCw className="w-3 h-3 inline ml-1.5 animate-spin" />}
          </p>
        </div>
        <Button className="gradient-brand text-white gap-2 self-start sm:self-auto" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" />Post New Job
        </Button>
      </motion.div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total',      value: String(totalCount),      color: 'text-blue-600',    bg: 'bg-blue-50 dark:bg-blue-950',       icon: Briefcase },
          { label: 'Active',     value: String(activeCount),     color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950', icon: Globe     },
          { label: 'Drafts',     value: String(draftsCount),     color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-950',     icon: Edit3     },
          { label: 'Applicants', value: String(totalApplicants), color: 'text-violet-600',  bg: 'bg-violet-50 dark:bg-violet-950',   icon: Users     },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="p-3 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${s.bg} shrink-0`}>
                <s.icon className={`w-4 h-4 ${s.color}`} />
              </div>
              <div>
                <p className="text-xl font-bold leading-tight" style={{ fontFamily: 'Syne, sans-serif' }}>{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Toolbar: search + status filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by title, department, location…"
            value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40 h-9">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="paused">Paused</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* DataTable */}
      <Card className="overflow-hidden">
        <div className={`overflow-x-auto transition-opacity ${isFetching && !isLoading ? 'opacity-70' : ''}`}>
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map(hg => (
                <TableRow key={hg.id} className="bg-muted/40 hover:bg-muted/40">
                  {hg.headers.map(header => (
                    <TableHead key={header.id} className="h-10 py-0">
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    {columns.map((_, ci) => (
                      <TableCell key={ci}><Skeleton className="h-4 w-full rounded" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : table.getRowModel().rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <Briefcase className="w-10 h-10 opacity-20" />
                      <p className="font-medium">No jobs found</p>
                      <p className="text-sm">
                        {search || statusFilter !== 'all' ? 'Try adjusting your filters.' : 'Post your first job to start hiring.'}
                      </p>
                      {statusFilter === 'all' && !search && (
                        <Button className="gradient-brand text-white gap-2 mt-1" onClick={() => setCreateOpen(true)}>
                          <Plus className="w-4 h-4" />Post New Job
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map(row => (
                  <TableRow
                    key={row.id}
                    className="cursor-pointer hover:bg-muted/30 transition-colors"
                    onClick={() => setViewingJob(row.original)}
                  >
                    {row.getVisibleCells().map(cell => (
                      <TableCell key={cell.id} className="py-3"
                        onClick={cell.column.id === 'actions' ? e => e.stopPropagation() : undefined}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="border-t px-4 py-3 flex items-center justify-between gap-4">
            <p className="text-xs text-muted-foreground">
              Page {page} of {totalPages} · {totalCount} total
            </p>
            <Pagination className="w-auto mx-0">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious onClick={() => setPage(p => Math.max(1, p - 1))}
                    aria-disabled={page === 1}
                    className={page === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'} />
                </PaginationItem>
                {buildPageItems(page, totalPages).map((item, i) =>
                  item === 'ellipsis' ? (
                    <PaginationItem key={`e${i}`}><PaginationEllipsis /></PaginationItem>
                  ) : (
                    <PaginationItem key={item}>
                      <PaginationLink isActive={item === page} onClick={() => setPage(item)} className="cursor-pointer">
                        {item}
                      </PaginationLink>
                    </PaginationItem>
                  ),
                )}
                <PaginationItem>
                  <PaginationNext onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    aria-disabled={page === totalPages}
                    className={page === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'} />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </Card>

      {/* Sheets */}
      <CreateJobSheet open={createOpen} onOpenChange={setCreateOpen} onSuccess={() => setCreateOpen(false)} />
      <CreateJobSheet open={!!editingJob} onOpenChange={v => !v && setEditingJob(null)}
        initialData={editingJob} isEditing={!!editingJob} onSuccess={() => setEditingJob(null)} />

      {/* Job Details Dialog */}
      <JobDetailsDialog
        job={viewingJob} open={!!viewingJob} onClose={() => setViewingJob(null)}
        onEdit={() => { setEditingJob(viewingJob); setViewingJob(null) }}
      />
    </main>
  )
}
