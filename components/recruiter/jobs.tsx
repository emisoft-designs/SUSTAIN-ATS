'use client'

import { useState, useMemo, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  Plus, Search, Filter, Briefcase, Eye, Edit3, Trash2,
  Globe, GlobeLock, MoreHorizontal, RefreshCw,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { ViewJobDialog } from '@/components/jobs/view-job-modal'
import { CreateJobSheet } from '@/components/jobs/job-create-form'
import { useJobs, useDeleteJob, usePublishJob, useUnpublishJob } from '@/hooks'
import { toast } from 'sonner'
import type { JobPost } from '@/types/jobs.types'
import { toUIJobPost } from '@/types/jobs.types'

// ─────────────────────────────────────────────────────────────────────────────
// Status badge styles
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300',
  Draft:  'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300',
  Closed: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-300',
}

// ─────────────────────────────────────────────────────────────────────────────
// JobCard — recruiter view
// ─────────────────────────────────────────────────────────────────────────────

interface JobCardProps {
  job: JobPost
  onView:      () => void
  onEdit:      () => void
  onDelete:    () => void
  onPublish:   () => void
  onUnpublish: () => void
}

function JobCard({ job, onView, onEdit, onDelete, onPublish, onUnpublish }: JobCardProps) {
  const uiJob = useMemo(() => toUIJobPost(job), [job])

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="border rounded-xl p-4 hover:border-primary/30 hover:shadow-sm transition-all bg-card"
    >
      <div className="flex items-start gap-3">
        <div className="p-2 bg-primary/10 rounded-lg shrink-0">
          <Briefcase className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          {/* Header row */}
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h3 className="font-semibold text-sm">{job.title}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {job.department ?? '—'} · {job.location ?? '—'}
              </p>
            </div>
            <Badge
              variant="outline"
              className={`text-xs border shrink-0 ${STATUS_BADGE[uiJob.status] ?? STATUS_BADGE.Draft}`}
            >
              {uiJob.status}
            </Badge>
          </div>

          {/* Meta row */}
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
            {job.job_type && (
              <span className="capitalize">{job.job_type.replace('_', ' ')}</span>
            )}
            {job.experience_level && (
              <span className="capitalize">{job.experience_level.replace('_', ' ')}</span>
            )}
            {uiJob.salary && (
              <span className="font-medium text-foreground">{uiJob.salary}</span>
            )}
            {/* Aggregate count only — never individual application data */}
            <span>{job.applications_count ?? 0} applicants</span>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 mt-3">
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={onView}>
              <Eye className="w-3 h-3" />View
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={onEdit}>
              <Edit3 className="w-3 h-3" />Edit
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="ghost" className="h-7 w-7 ml-auto">
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {uiJob.status !== 'Active' ? (
                  <DropdownMenuItem onClick={onPublish} className="gap-2">
                    <Globe className="w-3.5 h-3.5 text-emerald-600" />Publish
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={onUnpublish} className="gap-2">
                    <GlobeLock className="w-3.5 h-3.5 text-amber-600" />Unpublish
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={onDelete}
                  className="gap-2 text-destructive focus:text-destructive"
                >
                  <Trash2 className="w-3.5 h-3.5" />Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function RecruiterJobsPage() {
  const [search,       setSearch]       = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [viewingJob,   setViewingJob]   = useState<JobPost | null>(null)
  const [editingJob,   setEditingJob]   = useState<JobPost | null>(null)
  const [createOpen,   setCreateOpen]   = useState(false)

  const filters = useMemo(() => ({
    ...(search && { search }),
    ...(statusFilter === 'active' && { is_active: true,  is_published: true  }),
    ...(statusFilter === 'draft'  && { is_active: true,  is_published: false }),
    ...(statusFilter === 'paused' && { is_active: false }),
    ordering: '-created_at' as const,
  }), [search, statusFilter])

  const { data: jobsData, isLoading, isFetching } = useJobs(filters)
  const deleteJob    = useDeleteJob()
  const publishJob   = usePublishJob()
  const unpublishJob = useUnpublishJob()

  const jobs   = jobsData?.results ?? []
  const active = jobs.filter((j) => j.is_active && j.is_published).length
  const drafts = jobs.filter((j) => j.is_active && !j.is_published).length
  const totalApplicants = jobs.reduce((s, j) => s + (j.applications_count ?? 0), 0)

  const handleDelete = useCallback((id: string) => {
    if (!confirm('Delete this job post? This cannot be undone.')) return
    deleteJob.mutate(id, { onSuccess: () => toast.success('Job deleted') })
  }, [deleteJob])

  const handlePublish = useCallback((id: string) => {
    publishJob.mutate(id, { onSuccess: () => toast.success('Job published') })
  }, [publishJob])

  const handleUnpublish = useCallback((id: string) => {
    unpublishJob.mutate(id, { onSuccess: () => toast.success('Job unpublished') })
  }, [unpublishJob])

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
            Job Posts
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isLoading ? 'Loading...' : `${jobsData?.count ?? 0} positions`}
            {isFetching && !isLoading && (
              <RefreshCw className="w-3 h-3 inline ml-1.5 animate-spin" />
            )}
          </p>
        </div>
        <Button
          className="gradient-brand text-white gap-2 self-start sm:self-auto"
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="w-4 h-4" />Post New Job
        </Button>
      </motion.div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Jobs',  value: String(jobsData?.count ?? 0), color: 'text-blue-600',    bg: 'bg-blue-50 dark:bg-blue-950',       icon: Briefcase },
          { label: 'Active',      value: String(active),               color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950', icon: Globe     },
          { label: 'Drafts',      value: String(drafts),               color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-950',     icon: Edit3     },
          { label: 'Applicants',  value: String(totalApplicants),      color: 'text-violet-600',  bg: 'bg-violet-50 dark:bg-violet-950',   icon: Filter    },
        ].map((s) => (
          <Card key={s.label} className="border-border">
            <CardContent className="p-3 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${s.bg} shrink-0`}>
                <s.icon className={`w-4 h-4 ${s.color}`} />
              </div>
              <div>
                <p className="text-xl font-bold leading-tight" style={{ fontFamily: 'Syne, sans-serif' }}>
                  {s.value}
                </p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search jobs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-36 h-9">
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

      {/* Job Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full rounded-xl" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center gap-3 text-center">
            <Briefcase className="w-12 h-12 text-muted-foreground/30" />
            <p className="font-medium text-muted-foreground">No jobs found</p>
            <p className="text-sm text-muted-foreground">
              {search || statusFilter !== 'all'
                ? 'Try adjusting your filters.'
                : 'Post your first job to start hiring.'}
            </p>
            {statusFilter === 'all' && !search && (
              <Button
                className="gradient-brand text-white gap-2 mt-1"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="w-4 h-4" />Post New Job
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              onView={()      => setViewingJob(job)}
              onEdit={()      => setEditingJob(job)}
              onDelete={()    => handleDelete(job.id)}
              onPublish={()   => handlePublish(job.id)}
              onUnpublish={() => handleUnpublish(job.id)}
            />
          ))}
        </div>
      )}

      {/* Create sheet */}
      <CreateJobSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSuccess={() => setCreateOpen(false)}
      />

      {/* Edit sheet — passes raw JobPost, not UIJobPost */}
      <CreateJobSheet
        open={!!editingJob}
        onOpenChange={(v) => !v && setEditingJob(null)}
        initialData={editingJob}
        isEditing={!!editingJob}
        onSuccess={() => setEditingJob(null)}
      />

      {/* View dialog — converts raw JobPost → UIJobPost at the boundary */}
      <ViewJobDialog
        job={viewingJob ? toUIJobPost(viewingJob) : null}
        isOpen={!!viewingJob}
        onClose={() => setViewingJob(null)}
        onQuickApply={() => {/* recruiter context: no-op */}}
        onEdit={() => { setEditingJob(viewingJob); setViewingJob(null) }}
        userRole="recruiter"
      />
    </main>
  )
}



// 'use client'

// import { useState, useMemo } from 'react'
// import { motion } from 'framer-motion'
// import { Plus, Search, Filter, Briefcase, Eye, Edit3, Trash2, Globe, GlobeLock, MoreHorizontal, RefreshCw } from 'lucide-react'
// import { Card, CardContent } from '@/components/ui/card'
// import { Button } from '@/components/ui/button'
// import { Input } from '@/components/ui/input'
// import { Badge } from '@/components/ui/badge'
// import { Skeleton } from '@/components/ui/skeleton'
// import {
//   DropdownMenu, DropdownMenuContent, DropdownMenuItem,
//   DropdownMenuSeparator, DropdownMenuTrigger,
// } from '@/components/ui/dropdown-menu'
// import {
//   Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
// } from '@/components/ui/select'
// import { ViewJobDialog } from '@/components/jobs/view-job-modal'
// import { CreateJobSheet } from '@/components/jobs/job-create-form'
// import {
//   useJobs, useDeleteJob, usePublishJob, useUnpublishJob,
// } from '@/hooks'
// import { toast } from 'sonner'
// import type { JobPost } from '@/types/jobs.types'
// import { Job } from '@/types'

// const STATUS_BADGE: Record<string, string> = {
//   active:  'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300',
//   paused:  'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300',
//   closed:  'bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-300',
//   draft:   'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400',
// }

// function JobCard({ job, onView, onEdit, onDelete, onPublish, onUnpublish }: {
//   job: JobPost
//   onView: () => void
//   onEdit: () => void
//   onDelete: () => void
//   onPublish: () => void
//   onUnpublish: () => void
// }) {
//   const status = job.is_active && job.is_published ? 'active'
//     : !job.is_active ? 'paused'
//     : !job.is_published ? 'draft'
//     : 'closed'

//   return (
//     <motion.div
//       initial={{ opacity: 0, y: 8 }}
//       animate={{ opacity: 1, y: 0 }}
//       className="border rounded-xl p-4 hover:border-primary/30 hover:shadow-sm transition-all bg-card"
//     >
//       <div className="flex items-start gap-3">
//         <div className="p-2 bg-primary/10 rounded-lg shrink-0">
//           <Briefcase className="w-4 h-4 text-primary" />
//         </div>
//         <div className="flex-1 min-w-0">
//           <div className="flex items-start justify-between gap-2 flex-wrap">
//             <div>
//               <h3 className="font-semibold text-sm">{job.title}</h3>
//               <p className="text-xs text-muted-foreground mt-0.5">
//                 {job.department ?? '—'} · {job.location ?? '—'}
//               </p>
//             </div>
//             <Badge variant="outline" className={`text-xs border shrink-0 ${STATUS_BADGE[status]}`}>
//               {status.charAt(0).toUpperCase() + status.slice(1)}
//             </Badge>
//           </div>

//           <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
//             {job.job_type && <span className="capitalize">{job.job_type.replace('_', ' ')}</span>}
//             {job.experience_level && <span className="capitalize">{job.experience_level.replace('_', ' ')}</span>}
//             {job.salary_min && job.salary_max && (
//               <span className="font-medium text-foreground">
//                 {job.currency ?? '€'}{Math.round(job.salary_min / 1000)}k–{Math.round(job.salary_max / 1000)}k
//               </span>
//             )}
//             <span>{job.applications_count ?? 0} applicants</span>
//           </div>

//           <div className="flex items-center gap-2 mt-3">
//             <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={onView}>
//               <Eye className="w-3 h-3" />View
//             </Button>
//             <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={onEdit}>
//               <Edit3 className="w-3 h-3" />Edit
//             </Button>
//             <DropdownMenu>
//               <DropdownMenuTrigger asChild>
//                 <Button size="icon" variant="ghost" className="h-7 w-7 ml-auto">
//                   <MoreHorizontal className="w-3.5 h-3.5" />
//                 </Button>
//               </DropdownMenuTrigger>
//               <DropdownMenuContent align="end" className="w-44">
//                 {status !== 'active' ? (
//                   <DropdownMenuItem onClick={onPublish} className="gap-2">
//                     <Globe className="w-3.5 h-3.5 text-emerald-600" />Publish
//                   </DropdownMenuItem>
//                 ) : (
//                   <DropdownMenuItem onClick={onUnpublish} className="gap-2">
//                     <GlobeLock className="w-3.5 h-3.5 text-amber-600" />Unpublish
//                   </DropdownMenuItem>
//                 )}
//                 <DropdownMenuSeparator />
//                 <DropdownMenuItem onClick={onDelete} className="gap-2 text-destructive focus:text-destructive">
//                   <Trash2 className="w-3.5 h-3.5" />Delete
//                 </DropdownMenuItem>
//               </DropdownMenuContent>
//             </DropdownMenu>
//           </div>
//         </div>
//       </div>
//     </motion.div>
//   )
// }

// export default function RecruiterJobsPage() {
//   const [search, setSearch] = useState('')
//   const [statusFilter, setStatusFilter] = useState('all')
//   const [viewingJob, setViewingJob] = useState<JobPost | null>(null)
//   const [editingJob, setEditingJob] = useState<JobPost | null>(null)
//   const [createOpen, setCreateOpen] = useState(false)

//   const filters = useMemo(() => ({
//     ...(search && { search }),
//     ...(statusFilter === 'active'  && { is_active: true,  is_published: true }),
//     ...(statusFilter === 'draft'   && { is_published: false }),
//     ...(statusFilter === 'paused'  && { is_active: false }),
//     ordering: '-created_at',
//   }), [search, statusFilter])

//   const { data: jobsData, isLoading, isFetching } = useJobs(filters)
//   const deleteJob    = useDeleteJob()
//   const publishJob   = usePublishJob()
//   const unpublishJob = useUnpublishJob()

//   const jobs   = jobsData?.results ?? []
//   const active = jobs.filter(j => j.is_active && j.is_published).length
//   const drafts = jobs.filter(j => !j.is_published).length

//   const handleDelete = (id: string) => {
//     if (!confirm('Delete this job post? This cannot be undone.')) return
//     deleteJob.mutate(id, { onSuccess: () => toast.success('Job deleted') })
//   }
//   const handlePublish   = (id: string) => publishJob.mutate(id,   { onSuccess: () => toast.success('Job published') })
//   const handleUnpublish = (id: string) => unpublishJob.mutate(id, { onSuccess: () => toast.success('Job unpublished') })

//   return (
//     <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
//       {/* Header */}
//       <motion.div
//         initial={{ opacity: 0, y: 8 }}
//         animate={{ opacity: 1, y: 0 }}
//         className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
//       >
//         <div>
//           <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Job Posts</h1>
//           <p className="text-muted-foreground text-sm mt-1">
//             {isLoading ? 'Loading...' : `${jobsData?.count ?? 0} positions`}
//             {isFetching && !isLoading && <RefreshCw className="w-3 h-3 inline ml-1.5 animate-spin" />}
//           </p>
//         </div>
//         <Button className="gradient-brand text-white gap-2 self-start sm:self-auto" onClick={() => setCreateOpen(true)}>
//           <Plus className="w-4 h-4" />Post New Job
//         </Button>
//       </motion.div>

//       {/* Quick Stats */}
//       <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
//         {[
//           { label: 'Total Jobs',  value: String(jobsData?.count ?? 0), color: 'text-blue-600',    bg: 'bg-blue-50 dark:bg-blue-950',    icon: Briefcase },
//           { label: 'Active',      value: String(active),               color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950', icon: Globe },
//           { label: 'Drafts',      value: String(drafts),               color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-950',  icon: Edit3 },
//           { label: 'Applicants',  value: String(jobs.reduce((s, j) => s + (j.applications_count ?? 0), 0)), color: 'text-violet-600', bg: 'bg-violet-50 dark:bg-violet-950', icon: Filter },
//         ].map(s => (
//           <Card key={s.label} className="border-border">
//             <CardContent className="p-3 flex items-center gap-3">
//               <div className={`p-2 rounded-lg ${s.bg} shrink-0`}>
//                 <s.icon className={`w-4 h-4 ${s.color}`} />
//               </div>
//               <div>
//                 <p className="text-xl font-bold leading-tight" style={{ fontFamily: 'Syne, sans-serif' }}>{s.value}</p>
//                 <p className="text-xs text-muted-foreground">{s.label}</p>
//               </div>
//             </CardContent>
//           </Card>
//         ))}
//       </div>

//       {/* Filters */}
//       <div className="flex flex-col sm:flex-row gap-2">
//         <div className="relative flex-1 max-w-sm">
//           <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
//           <Input
//             placeholder="Search jobs..."
//             value={search}
//             onChange={e => setSearch(e.target.value)}
//             className="pl-9 h-9"
//           />
//         </div>
//         <Select value={statusFilter} onValueChange={setStatusFilter}>
//           <SelectTrigger className="w-full sm:w-36 h-9">
//             <SelectValue placeholder="All statuses" />
//           </SelectTrigger>
//           <SelectContent>
//             <SelectItem value="all">All statuses</SelectItem>
//             <SelectItem value="active">Active</SelectItem>
//             <SelectItem value="draft">Draft</SelectItem>
//             <SelectItem value="paused">Paused</SelectItem>
//           </SelectContent>
//         </Select>
//       </div>

//       {/* Jobs Grid */}
//       {isLoading ? (
//         <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
//           {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-44 w-full rounded-xl" />)}
//         </div>
//       ) : jobs.length === 0 ? (
//         <Card>
//           <CardContent className="py-16 flex flex-col items-center gap-3 text-center">
//             <Briefcase className="w-12 h-12 text-muted-foreground/30" />
//             <p className="font-medium text-muted-foreground">No jobs found</p>
//             <p className="text-sm text-muted-foreground">
//               {search || statusFilter !== 'all' ? 'Try adjusting your filters.' : 'Post your first job to start hiring.'}
//             </p>
//             {statusFilter === 'all' && !search && (
//               <Button className="gradient-brand text-white gap-2 mt-1" onClick={() => setCreateOpen(true)}>
//                 <Plus className="w-4 h-4" />Post New Job
//               </Button>
//             )}
//           </CardContent>
//         </Card>
//       ) : (
//         <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
//           {jobs.map(job => (
//             <JobCard
//               key={job.id}
//               job={job}
//               onView={() => setViewingJob(job)}
//               onEdit={() => setEditingJob(job)}
//               onDelete={() => handleDelete(job.id)}
//               onPublish={() => handlePublish(job.id)}
//               onUnpublish={() => handleUnpublish(job.id)}
//             />
//           ))}
//         </div>
//       )}

//       {/* Create Job — CreateJobSheet manages its own Sheet UI */}
//       <CreateJobSheet
//         open={createOpen}
//         onOpenChange={setCreateOpen}
//         onSuccess={() => setCreateOpen(false)}
//       />

//       {/* Edit Job */}
//       <CreateJobSheet
//         open={!!editingJob}
//         onOpenChange={v => !v && setEditingJob(null)}
//         initialData={editingJob}
//         isEditing={!!editingJob}
//         onSuccess={() => setEditingJob(null)}
//       />

//       {/* View Job Dialog — converts raw JobPost to the UI Job shape */}
//       <ViewJobDialog
//         job={viewingJob ? Job(viewingJob) : null}
//         isOpen={!!viewingJob}
//         onClose={() => setViewingJob(null)}
//         onQuickApply={() => {}}
//         onEdit={() => { setEditingJob(viewingJob); setViewingJob(null) }}
//         userRole="recruiter"
//       />
//     </main>
//   )
// }
