
// client/components/shared/match-review-modal.tsx
'use client'

/**
 * MatchReviewModal
 * A dialog that shows the full AI match analysis for a candidate ↔ job pair.
 * Opens when a user clicks on a match score badge anywhere in the UI.
 *
 * Usage (recruiter/admin):
 *   <MatchReviewModal jobId={app.job_id} candidateId={app.candidate_id} trigger={<ScoreBadge />} />
 *
 * Usage (candidate – own job):
 *   <MatchReviewModal jobId={score.job} trigger={<ScoreBadge />} />
 */

import { useState } from 'react'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  CheckCircle2, XCircle, AlertCircle, Sparkles,
  TrendingUp, TrendingDown, Zap, Info,
} from 'lucide-react'
import { useMatchByApplication } from '@/hooks/use-matching'
import type { MatchRecommendation } from '@/types/matching.types'
import { cn } from '@/lib/utils'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function recommendationConfig(rec: MatchRecommendation) {
  switch (rec) {
    case 'strong_match':
      return {
        label: 'Strong Match',
        icon: CheckCircle2,
        className: 'bg-emerald-100 text-emerald-700 border-emerald-200',
        bar: 'bg-emerald-500',
        description: 'This candidate is an excellent fit for the role.',
      }
    case 'match':
      return {
        label: 'Good Match',
        icon: CheckCircle2,
        className: 'bg-blue-100 text-blue-700 border-blue-200',
        bar: 'bg-blue-500',
        description: 'This candidate meets the core requirements.',
      }
    case 'weak_match':
      return {
        label: 'Weak Match',
        icon: AlertCircle,
        className: 'bg-amber-100 text-amber-700 border-amber-200',
        bar: 'bg-amber-500',
        description: 'Some gaps exist — additional review recommended.',
      }
    case 'no_match':
      return {
        label: 'No Match',
        icon: XCircle,
        className: 'bg-red-100 text-red-700 border-red-200',
        bar: 'bg-red-500',
        description: 'This candidate does not meet the requirements.',
      }
    default:
      return {
        label: 'Pending Review',
        icon: Info,
        className: 'bg-muted text-muted-foreground border-border',
        bar: 'bg-muted-foreground',
        description: 'LLM review is still pending.',
      }
  }
}

function ScoreBar({ label, value, className }: { label: string; value: number; className?: string }) {
  const pct = Math.round(value * 100)
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground font-medium">{label}</span>
        <span className="font-semibold tabular-nums">{pct}%</span>
      </div>
      <Progress value={pct} className={cn('h-2', className)} />
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface MatchReviewModalProps {
  jobId: string
  candidateId?: string   // required for internal staff; omit for candidate (own)
  trigger: React.ReactNode
}

export function MatchReviewModal({ jobId, candidateId, trigger }: MatchReviewModalProps) {
  const [open, setOpen] = useState(false)
  const { data: match, isLoading, isError } = useMatchByApplication(
    open ? jobId : '',
    candidateId,
  )

  const rec = match ? recommendationConfig(match.recommendation) : null
  const RecIcon = rec?.icon ?? Info
  const matchPct = match?.match_percentage ?? (match ? Math.round(match.ranking_score * 100) : 0)

  return (
    <>
      {/* Trigger element — clicking it opens the dialog */}
      <span
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => e.key === 'Enter' && setOpen(true)}
        className="cursor-pointer"
      >
        {trigger}
      </span>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg w-full max-h-[92vh] flex flex-col p-0">
          <DialogHeader className="px-6 pt-5 pb-4 border-b">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              <DialogTitle className="text-base">AI Match Analysis</DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground">
              Powered by AI — similarity search, cross-encoder reranking + LLM review
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="flex-1">
            <div className="px-6 py-5 space-y-5">
              {isLoading && (
                <div className="space-y-3">
                  <Skeleton className="h-14 w-full rounded-xl" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-24 w-full rounded-xl" />
                </div>
              )}

              {isError && (
                <div className="flex flex-col items-center justify-center py-8 gap-2 text-center">
                  <AlertCircle className="w-8 h-8 text-muted-foreground" />
                  <p className="text-sm font-medium">No match data available</p>
                  <p className="text-xs text-muted-foreground">
                    Match computation may not have run yet for this pair.
                  </p>
                </div>
              )}

              {match && rec && (
                <>
                  {/* Overall score + recommendation */}
                  <div className="flex items-center gap-4 bg-muted/40 rounded-xl p-4">
                    <div className="text-center min-w-[64px]">
                      <p
                        className="text-4xl font-bold tabular-nums"
                        style={{ fontFamily: 'Syne, sans-serif' }}
                      >
                        {matchPct}
                        <span className="text-lg">%</span>
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">Match Score</p>
                    </div>
                    <Separator orientation="vertical" className="h-12" />
                    <div className="flex-1 space-y-1.5">
                      <Badge className={cn('gap-1 text-xs font-semibold', rec.className)}>
                        <RecIcon className="w-3 h-3" />
                        {rec.label}
                      </Badge>
                      <p className="text-xs text-muted-foreground leading-snug">{rec.description}</p>
                      {match.confidence > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Confidence: <span className="font-medium">{Math.round(match.confidence * 100)}%</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Score breakdown */}
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Score Breakdown
                    </p>
                    <ScoreBar label="Semantic Similarity" value={match.similarity_score} />
                    <ScoreBar label="Cross-Encoder Relevance" value={match.rerank_score} />
                    <ScoreBar label="Final Weighted Score" value={match.ranking_score} />
                  </div>

                  <Separator />

                  {/* LLM Justification */}
                  {match.llm_reviewed && match.justification && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-primary" />
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          AI Assessment
                        </p>
                      </div>
                      <p className="text-sm text-foreground leading-relaxed bg-muted/40 rounded-lg p-3">
                        {match.justification}
                      </p>
                    </div>
                  )}

                  {/* Strengths */}
                  {match.strengths && match.strengths.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Strengths
                        </p>
                      </div>
                      <ul className="space-y-1.5">
                        {match.strengths.map((s, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                            <span className="text-foreground leading-snug">{s}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Gaps */}
                  {match.gaps && match.gaps.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <TrendingDown className="w-3.5 h-3.5 text-amber-600" />
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Areas to Improve
                        </p>
                      </div>
                      <ul className="space-y-1.5">
                        {match.gaps.map((g, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                            <span className="text-foreground leading-snug">{g}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Pending LLM review notice */}
                  {!match.llm_reviewed && (
                    <div className="flex items-start gap-2 bg-muted/40 rounded-lg p-3">
                      <Info className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                      <p className="text-xs text-muted-foreground leading-snug">
                        Detailed AI narrative review is still pending. Scores are based on
                        semantic similarity and cross-encoder ranking only.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </ScrollArea>

          <div className="px-6 py-4 border-t">
            <Button variant="outline" size="sm" className="w-full" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
