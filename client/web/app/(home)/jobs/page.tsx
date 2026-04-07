import { JobsPageContent } from '@/components/jobs/job-page-content'
import { Suspense } from 'react' 

// ─────────────────────────────────────────────────────────────────────────────
// Fallback skeleton
// ─────────────────────────────────────────────────────────────────────────────

function JobsPageSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-12">
        {/* Header skeleton */}
        <div className="mb-6">
          <div className="h-8 w-56 bg-muted rounded animate-pulse mb-2" />
          <div className="h-4 w-40 bg-muted rounded animate-pulse" />
        </div>
        {/* Filter bar skeleton */}
        <div className="h-10 w-full bg-muted rounded-xl animate-pulse mb-6" />
        {/* Job card skeletons */}
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Page export
//
// This is a server component (no 'use client'). It wraps JobsPageContent in
// <Suspense> so that useSearchParams() inside useJobsPage is safe during
// static pre-rendering (avoids the missing-suspense-with-csr-bailout error).
// ─────────────────────────────────────────────────────────────────────────────

export default function JobsPage() {
  return (
    <Suspense fallback={<JobsPageSkeleton />}>
      <JobsPageContent />
    </Suspense>
  )
}