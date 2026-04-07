'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Plus, Sparkles, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger,
} from '@/components/ui/sheet'
import { JobFiltersSidebar } from '@/components/jobs/filters'
import { JobsList } from '@/components/jobs/jobs-list'
import { MatchDetailModal } from '@/components/jobs/match-detail-modal'
import { ViewJobDialog } from '@/components/jobs/view-job-modal'
import { QuickApplyModal } from '@/components/jobs/quick-apply-modal'
import { CreateJobSheet } from '@/components/jobs/job-create-form'
import { useJobsPage } from '@/hooks/use-jobs-page'
import Navbar from '@/components/landing/navbar'
import Footer from '@/components/landing/footer'

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

/**
 * JobsPageContent — pure render layer for the /jobs route.
 * All state, queries, mutations and handlers live in `useJobsPage`.
 * Must be rendered inside a <Suspense> boundary (useJobsPage calls
 * useSearchParams internally).
 */
export function JobsPageContent() {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const {
    // Auth
    isAuthenticated,
    userRole,
    isRecruiter,
    isCandidate,

    // UI
    activeTab, setActiveTab,
    selectedJobs,

    // Modals
    viewingJob,    setViewingJob,
    quickApplyJob,
    matchScoreJob, setMatchScoreJob,
    isApplied,
    isCreateOpen,  setIsCreateOpen,
    editingRaw,

    // Data
    filteredJobs,
    recommendedJobs,
    totalCount,
    totalPages,
    isLoading,
    isFetching,
    isError,
    recommendedQuery,

    // Pagination
    page,
    setPage,

    // Mutations
    createApplicationMutation,

    // Handlers
    toggleSelect,
    clearSelection,
    handleQuickApply,
    handleEdit,
    handleSendApplication,
    handleBulkDelete,
    handleDeleteJob,
    handleCloseQuickApply,
    handleCloseSheet,
    handleSheetSuccess,

    // Filters
    filtersState,
    hasActiveFilters,
    clearFilters,
  } = useJobsPage()

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-12">

        {/* ── Page header ─────────────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-serif font-bold tracking-tight text-foreground">
              {isRecruiter ? 'Job Postings' : 'Find Your Next Role'}
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              {isRecruiter
                ? 'Manage your open positions and track applications'
                : `${totalCount} opportunit${totalCount === 1 ? 'y' : 'ies'} available`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Mobile filter trigger — hidden on lg+ where sidebar is visible */}
            <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="lg:hidden gap-2 shadow-sm"
                  aria-label="Open filters"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  Filters
                  {hasActiveFilters && (
                    <Badge className="h-4 w-4 p-0 flex items-center justify-center text-[10px] rounded-full">
                      •
                    </Badge>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-80 p-0 flex flex-col">
                <SheetHeader className="px-5 pt-5 pb-3 border-b flex-shrink-0">
                  <SheetTitle className="text-sm font-semibold">Filters</SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto px-5 py-4">
                  <JobFiltersSidebar
                    filters={filtersState}
                    jobs={filteredJobs}
                    onApply={() => setMobileFiltersOpen(false)}
                  />
                </div>
              </SheetContent>
            </Sheet>

            {isRecruiter && (
              <Button
                onClick={() => setIsCreateOpen(true)}
                className="shadow-md gap-2"
              >
                <Plus className="w-4 h-4" />Post a Job
              </Button>
            )}
          </div>
        </div>

        {/* ── Two-column body ──────────────────────────────────────────────── */}
        <div className="flex gap-6 items-start">

          {/* Desktop sidebar — sticky, hidden on mobile */}
          <aside
            className="hidden lg:block w-64 flex-shrink-0"
            aria-label="Job filters"
          >
            <div className="sticky top-28">
              <JobFiltersSidebar filters={filtersState} jobs={filteredJobs} />
            </div>
          </aside>

          {/* Main content */}
          <div className="flex-1 min-w-0">

            {/* ── Tabs ──────────────────────────────────────────────────────── */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-6">
                <TabsList className="bg-card border border-border shadow-sm">
                  <TabsTrigger value="all">
                    All Jobs
                    {totalCount > 0 && (
                      <Badge variant="secondary" className="ml-2 text-xs">
                        {totalCount}
                      </Badge>
                    )}
                  </TabsTrigger>

                  {isCandidate && (
                    <TabsTrigger value="recommended">
                      <Sparkles className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
                      Recommended
                      {recommendedJobs.length > 0 && (
                        <Badge variant="secondary" className="ml-2 text-xs">
                          {recommendedJobs.length}
                        </Badge>
                      )}
                    </TabsTrigger>
                  )}

                  {isRecruiter && (
                    <TabsTrigger value="mine">My Postings</TabsTrigger>
                  )}
                </TabsList>

                {/* Bulk-selection toolbar — recruiter / admin only */}
                <AnimatePresence>
                  {selectedJobs.length > 0 && isRecruiter && (
                    <motion.div
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="flex items-center gap-2 px-4 py-2 bg-primary/5 border border-primary/20 rounded-lg"
                    >
                      <span className="text-sm font-medium text-primary">
                        {selectedJobs.length} selected
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs h-7 text-destructive hover:bg-destructive/10"
                        onClick={handleBulkDelete}
                      >
                        Delete
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={clearSelection}
                        className="text-xs h-7"
                      >
                        Cancel
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* All Jobs tab */}
              <TabsContent value="all">
                {isError ? (
                  <div
                    className="flex flex-col items-center justify-center py-20 text-center"
                    role="alert"
                  >
                    <p className="font-medium text-destructive">Failed to load jobs.</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Check your connection and try again.
                    </p>
                  </div>
                ) : (
                  <JobsList
                    jobs={filteredJobs}
                    loading={isLoading}
                    isFetching={isFetching}
                    selectedJobs={selectedJobs}
                    onToggleSelect={isRecruiter ? toggleSelect : undefined}
                    onViewDetails={setViewingJob}
                    onQuickApply={isCandidate ? handleQuickApply : undefined}
                    onEdit={isRecruiter ? handleEdit : undefined}
                    onDelete={isRecruiter ? handleDeleteJob : undefined}
                    onMatchScoreClick={isCandidate ? setMatchScoreJob : undefined}
                    userRole={userRole}
                    isAuthenticated={isAuthenticated}
                    hasActiveFilters={hasActiveFilters}
                    onClearFilters={clearFilters}
                    columns={3}
                    currentPage={page}
                    totalPages={totalPages}
                    onPageChange={setPage}
                  />
                )}
              </TabsContent>

              {/* Recommended tab — candidate only, includes match_score + match_breakdown */}
              {isCandidate && (
                <TabsContent value="recommended">
                  <JobsList
                    jobs={recommendedJobs}
                    loading={recommendedQuery.isLoading}
                    onViewDetails={setViewingJob}
                    onQuickApply={handleQuickApply}
                    onMatchScoreClick={setMatchScoreJob}
                    userRole={userRole}
                    hasActiveFilters={false}
                    columns={3}
                    emptyMessage={
                      isAuthenticated
                        ? 'Complete your profile to get personalised job recommendations.'
                        : 'Sign in to see AI-powered recommendations tailored to your profile.'
                    }
                  />
                  {/* Recommended jobs are returned in full — no server-side pagination */}
                </TabsContent>
              )}

              {/* My Postings tab — recruiter only */}
              {isRecruiter && (
                <TabsContent value="mine">
                  <JobsList
                    jobs={filteredJobs}
                    loading={isLoading}
                    isFetching={isFetching}
                    selectedJobs={selectedJobs}
                    onToggleSelect={toggleSelect}
                    onViewDetails={setViewingJob}
                    onEdit={handleEdit}
                    onDelete={handleDeleteJob}
                    userRole={userRole}
                    hasActiveFilters={hasActiveFilters}
                    onClearFilters={clearFilters}
                    columns={3}
                    currentPage={page}
                    totalPages={totalPages}
                    onPageChange={setPage}
                    emptyMessage="You haven't posted any jobs yet. Click 'Post a Job' to get started."
                  />
                </TabsContent>
              )}
            </Tabs>

          </div>
        </div>
      </main>

      <Footer />

      {/* ── Modals ────────────────────────────────────────────────────────────── */}

      {/*
       * ViewJobDialog receives UIJobPost (converted at the jobs useMemo).
       * onEdit resolves UIJobPost → raw JobPost via handleEdit.
       */}
      <ViewJobDialog
        job={viewingJob}
        isOpen={!!viewingJob}
        onClose={() => setViewingJob(null)}
        onQuickApply={handleQuickApply}
        onEdit={isRecruiter ? handleEdit : undefined}
        userRole={userRole}
        isAuthenticated={isAuthenticated}
      />

      {/*
       * QuickApplyModal receives UIJobPost.
       * Salary, company_name, and location are already formatted strings.
       */}
      <QuickApplyModal
        job={quickApplyJob}
        isOpen={!!quickApplyJob}
        onClose={handleCloseQuickApply}
        isApplied={isApplied}
        isSynced={false}
        isSyncing={false}
        onSyncGoogleDocs={() => {}}
        onSendApplication={handleSendApplication}
        isLoading={createApplicationMutation.isPending}
      />

      {/*
       * MatchDetailModal — candidate-facing AI match breakdown.
       * Uses pre-loaded match_breakdown from UIJobPost; no extra API call.
       */}
      <MatchDetailModal
        job={matchScoreJob}
        open={!!matchScoreJob}
        onClose={() => setMatchScoreJob(null)}
      />

      {/*
       * CreateJobSheet receives raw JobPost (editingRaw), never UIJobPost.
       * The form reads raw field names (required_skills, not skills_required).
       */}
      <CreateJobSheet
        open={isCreateOpen || !!editingRaw}
        onOpenChange={handleCloseSheet}
        onSuccess={handleSheetSuccess}
        initialData={editingRaw}
        isEditing={!!editingRaw}
      />
    </div>
  )
}
