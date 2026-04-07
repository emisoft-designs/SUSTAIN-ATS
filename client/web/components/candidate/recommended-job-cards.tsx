// client/components/candidate/recommended-jobs-cards.tsx

'use client'

import React, { useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { MapPin, Briefcase, Bookmark, BookmarkCheck, Sparkles, ArrowRight, Building2, DollarSign, Clock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { MatchReviewModal } from '@/components/shared/match-review-modal'
import { QuickApplyModal } from '@/components/jobs/quick-apply-modal'
import { useCreateApplication, useMyProfile } from '@/hooks'
import { matchScoreToUIJobPost } from '@/types'
import type { JobMatchScore } from '@/types/matching.types'
import type { UIJobPost } from '@/types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatSalary(min?: number | null, max?: number | null): string | null {
  if (min == null && max == null) return null
  const k = (v: number) => `${(v / 1000).toFixed(0)}k`
  if (min != null && max != null) return `$${k(min)}–$${k(max)}`
  if (min != null) return `From $${k(min)}`
  if (max != null) return `Up to $${k(max)}`
  return null
}

function MatchBadge({ score }: { score: number }) {
  const color = score >= 80 ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : score >= 65 ? 'bg-blue-50 text-blue-700 border-blue-200'
    : 'bg-amber-50 text-amber-700 border-amber-200'
  return (
    <Badge variant="outline" className={`text-xs gap-1 border ${color}`}>
      <Sparkles className="w-3 h-3" />
      {score}% match
    </Badge>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

interface RecommendedJobsCardProps {
  scores: JobMatchScore[]
  loading?: boolean
}

export function RecommendedJobsCard({ scores, loading }: RecommendedJobsCardProps) {
  const [savedIds, setSavedIds]       = useState<Set<string>>(new Set())
  const [applyingJob, setApplyingJob] = useState<UIJobPost | null>(null)
  const [isApplied, setIsApplied]     = useState(false)
  const [detailScore, setDetailScore] = useState<JobMatchScore | null>(null)
  const params = useParams<{ id: string }>()
  const candidateId = params?.id ?? ''

  const { data: profile } = useMyProfile()
  const applyMutation = useCreateApplication()

  const toggleSave = (id: string) => {
    setSavedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleQuickApply = useCallback((score: JobMatchScore) => {
    setApplyingJob(matchScoreToUIJobPost(score))
    setIsApplied(false)
  }, [])

  const handleSendApplication = useCallback((notes?: string) => {
    if (!applyingJob) return
    applyMutation.mutate(
      {
        job: applyingJob.id,
        ...(notes && { cover_letter: notes }),
        ...(profile?.resume_url && { resume_url: profile.resume_url }),
      },
      { onSuccess: () => setIsApplied(true) },
    )
  }, [applyingJob, applyMutation, profile?.resume_url])

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recommended for You</CardTitle>
          <CardDescription>Based on your profile</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="p-4 border rounded-xl space-y-2">
              <Skeleton className="h-5 w-3/5" />
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </CardContent>
      </Card>
    )
  }

  if (!scores || scores.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recommended for You</CardTitle>
          <CardDescription>Based on your profile and preferences</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="py-8 text-center">
            <Sparkles className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              Complete your profile to unlock AI-powered job recommendations.
            </p>
            <Button className="mt-3 gradient-brand text-white text-xs h-8" asChild>
              <a href={`/candidate/${candidateId}/profile`}>Complete Profile</a>
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">Recommended for You</CardTitle>
            <CardDescription>AI-matched jobs based on your profile</CardDescription>
          </div>
          <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 text-primary" asChild>
            <a href={`/candidate/${candidateId}/jobs`}>View All <ArrowRight className="w-3 h-3" /></a>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {scores.slice(0, 4).map((score, i) => {
          const job    = score.job_detail
          const jobId  = score.job           // bare UUID from backend FK
          const title  = job?.title ?? score.job_title ?? 'Job Opening'
          const company = job?.company_name ?? ''
          const location = job?.location ?? ''
          const type   = job?.job_type ?? ''
          const salary = formatSalary(job?.salary_min, job?.salary_max)
          const matchPct = score.match_percentage ?? Math.round((score.ranking_score ?? 0) * 100)
          const isSaved  = savedIds.has(score.id)

          return (
            <motion.div
              key={score.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
              className="border rounded-xl p-4 hover:border-primary/40 hover:shadow-sm transition-all group"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    <h4 className="font-semibold text-sm truncate">{title}</h4>
                    {matchPct > 0 && (
                      <MatchReviewModal
                        jobId={jobId}
                        trigger={<MatchBadge score={matchPct} />}
                      />
                    )}
                  </div>
                  {company && <p className="text-xs text-muted-foreground">{company}</p>}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-7 w-7 shrink-0 transition-colors ${isSaved ? 'text-primary' : 'text-muted-foreground'}`}
                  onClick={() => toggleSave(score.id)}
                  title={isSaved ? 'Remove bookmark' : 'Bookmark this job'}
                >
                  {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                </Button>
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground mb-3">
                {location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{location}</span>}
                {type && <span className="flex items-center gap-1"><Briefcase className="w-3 h-3" />{type}</span>}
                {salary && <span className="font-medium text-foreground">{salary}</span>}
              </div>

              <div className="flex gap-2 pt-2.5 border-t">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 h-7 text-xs"
                  onClick={() => setDetailScore(score)}
                >
                  View Details
                </Button>
                <Button
                  size="sm"
                  className="flex-1 h-7 text-xs gradient-brand text-white"
                  onClick={() => handleQuickApply(score)}
                >
                  Quick Apply
                </Button>
              </div>
            </motion.div>
          )
        })}
      </CardContent>
    </Card>

    <QuickApplyModal
      job={applyingJob}
      isOpen={!!applyingJob}
      onClose={() => { setApplyingJob(null); setIsApplied(false) }}
      isApplied={isApplied}
      isSynced={false}
      isSyncing={false}
      onSyncGoogleDocs={() => {}}
      onSendApplication={handleSendApplication}
      isLoading={applyMutation.isPending}
    />

    {/* Job detail modal */}
    <Dialog open={!!detailScore} onOpenChange={(open) => { if (!open) setDetailScore(null) }}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0">
        {detailScore && (() => {
          const dj     = detailScore.job_detail
          const dTitle = dj?.title ?? detailScore.job_title ?? 'Job Details'
          const dCo    = dj?.company_name ?? ''
          const dLoc   = dj?.location ?? ''
          const dType  = dj?.job_type ?? ''
          const dSal   = formatSalary(dj?.salary_min, dj?.salary_max)
          const dExp   = (dj as any)?.experience_level ?? (dj as any)?.seniority_level ?? ''
          const dDesc  = (dj as any)?.description ?? ''
          const dReqs  = (dj as any)?.requirements as string[] | undefined
          const dResps = (dj as any)?.responsibilities as string[] | undefined
          const dMatchPct = detailScore.match_percentage ?? Math.round((detailScore.ranking_score ?? 0) * 100)

          return (
            <>
              <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <DialogTitle className="text-xl font-bold leading-tight">{dTitle}</DialogTitle>
                    {dCo && (
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        {dCo}
                      </p>
                    )}
                  </div>
                  {dMatchPct > 0 && <MatchBadge score={dMatchPct} />}
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-muted-foreground">
                  {dLoc  && <span className="flex items-center gap-1"><MapPin    className="w-3 h-3" />{dLoc}</span>}
                  {dType && <span className="flex items-center gap-1"><Briefcase className="w-3 h-3" />{dType}</span>}
                  {dSal  && <span className="flex items-center gap-1"><DollarSign className="w-3 h-3" />{dSal}</span>}
                  {dExp  && <span className="flex items-center gap-1"><Clock     className="w-3 h-3" />{dExp}</span>}
                </div>
              </DialogHeader>

              <ScrollArea className="flex-1 px-6 py-4">
                <div className="space-y-5">
                  {dDesc && (
                    <div>
                      <h4 className="text-sm font-semibold mb-2">About the Role</h4>
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{dDesc}</p>
                    </div>
                  )}

                  {dResps && dResps.length > 0 && (
                    <>
                      {dDesc && <Separator />}
                      <div>
                        <h4 className="text-sm font-semibold mb-2">Responsibilities</h4>
                        <ul className="space-y-1.5">
                          {dResps.map((r, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                              {r}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}

                  {dReqs && dReqs.length > 0 && (
                    <>
                      {(dDesc || (dResps && dResps.length > 0)) && <Separator />}
                      <div>
                        <h4 className="text-sm font-semibold mb-2">Requirements</h4>
                        <ul className="space-y-1.5">
                          {dReqs.map((r, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                              {r}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}

                  {!dDesc && (!dReqs || dReqs.length === 0) && (!dResps || dResps.length === 0) && (
                    <p className="text-sm text-muted-foreground text-center py-6">
                      No additional details available for this role.
                    </p>
                  )}
                </div>
              </ScrollArea>

              <div className="px-6 py-4 border-t shrink-0 flex gap-3">
                <Button
                  className="flex-1 gradient-brand text-white"
                  onClick={() => {
                    setDetailScore(null)
                    handleQuickApply(detailScore)
                  }}
                >
                  Quick Apply
                </Button>
                <Button variant="outline" onClick={() => setDetailScore(null)}>
                  Close
                </Button>
              </div>
            </>
          )
        })()}
      </DialogContent>
    </Dialog>
    </>
  )
}
