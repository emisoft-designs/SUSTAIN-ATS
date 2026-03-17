// src/app/candidate/jobs/page.tsx
'use client'

import React, { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { LayoutList, LayoutGrid, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { JobsFilters } from '@/components/jobs/filters'
import { JobsList } from '@/components/jobs/jobs-list'
import { ViewJobDialog } from '@/components/jobs/view-job-modal'
import { QuickApplyModal } from '@/components/jobs/quick-apply-modal'
import { useJobs, useCreateApplication, useMyProfile } from '@/hooks'
import type { JobPost } from '@/types'
import { toast } from 'sonner'

export default function CandidateJobsPage() {
  const { data: profile } = useMyProfile()
  const applyMutation = useCreateApplication()

  // Filter state
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string[]>([])
  const [locationFilter, setLocationFilter] = useState<string[]>([])
  const [typeFilter, setTypeFilter] = useState<string[]>([])
  const [departmentFilter, setDepartmentFilter] = useState<string[]>([])
  const [ordering, setOrdering] = useState('-created_at')
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')

  // Modal state
  const [viewingJob, setViewingJob] = useState<JobPost | null>(null)
  const [applyingJob, setApplyingJob] = useState<JobPost | null>(null)
  const [isApplied, setIsApplied] = useState(false)
  const [isSynced, setIsSynced] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)

  const queryFilters = {
    ...(searchTerm && { search: searchTerm }),
    ...(locationFilter.length && { location: locationFilter }),
    ...(typeFilter.length && { job_type: typeFilter }),
    ...(departmentFilter.length && { department: departmentFilter }),
    is_active: true,
    is_published: true,
    ordering,
  }

  const { data: jobsData, isLoading, isFetching } = useJobs(queryFilters)
  const jobs = jobsData?.results ?? []

  const hasActiveFilters = !!(searchTerm || statusFilter.length || locationFilter.length || typeFilter.length || departmentFilter.length)

  const clearFilters = () => {
    setSearchTerm('')
    setStatusFilter([])
    setLocationFilter([])
    setTypeFilter([])
    setDepartmentFilter([])
  }

  const filtersState = {
    searchTerm, setSearchTerm,
    statusFilter, setStatusFilter,
    locationFilter, setLocationFilter,
    typeFilter, setTypeFilter,
    departmentFilter, setDepartmentFilter,
    ordering, setOrdering,
    clearFilters, hasActiveFilters,
  }

  const handleQuickApply = (job: JobPost) => {
    setApplyingJob(job)
    setIsApplied(false)
    setIsSynced(false)
  }

  const handleSendApplication = (notes?: string) => {
    if (!applyingJob) return
    applyMutation.mutate(
      { job: applyingJob.id, cover_letter: notes, resume_url: profile?.resume_url },
      {
        onSuccess: () => setIsApplied(true),
        onError: () => {},
      },
    )
  }

  const handleSyncGoogleDocs = () => {
    setIsSyncing(true)
    setTimeout(() => {
      setIsSyncing(false)
      setIsSynced(true)
      toast.success('CV synced from Google Docs')
    }, 1500)
  }

  // Map JobPost to expected job format for UI components
  const mappedJobs = jobs.map(j => ({
    ...j,
    company: j.company_name,
    type: j.job_type?.replace('_', '-') ?? '',
    salary: j.salary_min && j.salary_max ? `${j.currency ?? '€'}${(j.salary_min/1000).toFixed(0)}k–${(j.salary_max/1000).toFixed(0)}k` : undefined,
    status: j.is_active && j.is_published ? 'Active' : 'Closed',
    posted_date: j.created_at,
    skills_required: j.required_skills,
    applicants: j.applications_count,
  }))

  return (
    <>
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
        {/* Page header */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div>
            <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Browse Jobs</h1>
            <p className="text-muted-foreground text-sm mt-1 flex items-center gap-2">
              {isLoading ? 'Loading...' : `${jobsData?.count ?? 0} positions available`}
              {profile?.profile_completed && (
                <Badge className="bg-primary/10 text-primary border-primary/20 gap-1 text-xs">
                  <Sparkles className="w-3 h-3" />AI Match Active
                </Badge>
              )}
            </p>
          </div>

          {/* View toggle */}
          <div className="flex items-center gap-1 border rounded-lg p-1 bg-muted/50 self-start">
            <Button
              variant={viewMode === 'list' ? 'default' : 'ghost'}
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewMode('list')}
            >
              <LayoutList className="w-4 h-4" />
            </Button>
            <Button
              variant={viewMode === 'grid' ? 'default' : 'ghost'}
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid className="w-4 h-4" />
            </Button>
          </div>
        </motion.div>

        {/* Filters */}
        <JobsFilters
          filters={filtersState}
          jobs={mappedJobs as any}
        />

        {/* Jobs list */}
        <JobsList
          jobs={mappedJobs as any}
          loading={isLoading}
          isFetching={isFetching}
          viewMode={viewMode}
          onViewDetails={(j) => setViewingJob(j as any)}
          onQuickApply={(j) => handleQuickApply(j as any)}
          userRole="candidate"
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearFilters}
          emptyMessage="No active jobs match your search. Try adjusting your filters."
        />
      </main>

      {/* Job Details Dialog */}
      <ViewJobDialog
        job={viewingJob as any}
        isOpen={!!viewingJob}
        onClose={() => setViewingJob(null)}
        onQuickApply={(j) => { setViewingJob(null); handleQuickApply(j as any) }}
        userRole="candidate"
      />

      {/* Quick Apply Modal */}
      <QuickApplyModal
        job={applyingJob as any}
        isOpen={!!applyingJob}
        onClose={() => setApplyingJob(null)}
        isApplied={isApplied}
        isSynced={isSynced}
        isSyncing={isSyncing}
        onSyncGoogleDocs={handleSyncGoogleDocs}
        onSendApplication={handleSendApplication}
        isLoading={applyMutation.isPending}
      />
    </>
  )
}