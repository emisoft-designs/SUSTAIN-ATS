'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Plus, LayoutGrid, List, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { JobsFilters } from '@/components/jobs/filters'
import { JobsList } from '@/components/jobs/jobs-list'
import { ViewJobDialog } from '@/components/jobs/view-job-modal'
import { QuickApplyModal } from '@/components/jobs/quick-apply-modal'
import { CreateJobSheet } from '@/components/jobs/job-create-form'
import { useJobsPage } from '@/hooks/use-jobs-page'
import { cn } from '@/lib/utils'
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
  const {
    // Auth
    isAuthenticated,
    userRole,
    isRecruiter,
    isCandidate,

    // UI
    viewMode, setViewMode,
    activeTab, setActiveTab,
    selectedJobs,

    // Modals
    viewingJob,    setViewingJob,
    quickApplyJob,
    isApplied,
    isCreateOpen,  setIsCreateOpen,
    editingRaw,

    // Data
    filteredJobs,
    recommendedJobs,
    totalCount,
    isLoading,
    isFetching,
    isError,
    recommendedQuery,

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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-12 space-y-6">

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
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
            {/* View mode toggle */}
            <div className="flex items-center border border-border rounded-lg overflow-hidden bg-card shadow-sm">
              <button
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={cn(
                  'p-2.5 transition-colors',
                  viewMode === 'list'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={cn(
                  'p-2.5 transition-colors',
                  viewMode === 'grid'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>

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

        {/* ── Filters ─────────────────────────────────────────────────────── */}
        <JobsFilters filters={filtersState} jobs={filteredJobs} />

        {/* ── Tabs ────────────────────────────────────────────────────────── */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex items-center justify-between flex-wrap gap-2">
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
          <TabsContent value="all" className="mt-6">
            {isError ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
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
                viewMode={viewMode}
                selectedJobs={selectedJobs}
                onToggleSelect={isRecruiter ? toggleSelect : undefined}
                onViewDetails={setViewingJob}
                onQuickApply={isCandidate ? handleQuickApply : undefined}
                onEdit={isRecruiter ? handleEdit : undefined}
                onDelete={isRecruiter ? handleDeleteJob : undefined}
                userRole={userRole}
                hasActiveFilters={hasActiveFilters}
                onClearFilters={clearFilters}
              />
            )}
          </TabsContent>

          {/* Recommended tab — candidate only, includes match_score + match_breakdown */}
          {isCandidate && (
            <TabsContent value="recommended" className="mt-6">
              <JobsList
                jobs={recommendedJobs}
                loading={recommendedQuery.isLoading}
                viewMode={viewMode}
                onViewDetails={setViewingJob}
                onQuickApply={handleQuickApply}
                userRole={userRole}
                hasActiveFilters={false}
                emptyMessage={
                  isAuthenticated
                    ? 'Complete your profile to get personalised job recommendations.'
                    : 'Sign in to see AI-powered recommendations tailored to your profile.'
                }
              />
            </TabsContent>
          )}

          {/* My Postings tab — recruiter only, same data as "All" (scoped server-side) */}
          {isRecruiter && (
            <TabsContent value="mine" className="mt-6">
              <JobsList
                jobs={filteredJobs}
                loading={isLoading}
                isFetching={isFetching}
                viewMode={viewMode}
                selectedJobs={selectedJobs}
                onToggleSelect={toggleSelect}
                onViewDetails={setViewingJob}
                onEdit={handleEdit}
                onDelete={handleDeleteJob}
                userRole={userRole}
                hasActiveFilters={hasActiveFilters}
                onClearFilters={clearFilters}
                emptyMessage="You haven't posted any jobs yet. Click 'Post a Job' to get started."
              />
            </TabsContent>
          )}
        </Tabs>
      </main>

      <Footer />

      {/* ── Modals ──────────────────────────────────────────────────────────── */}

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