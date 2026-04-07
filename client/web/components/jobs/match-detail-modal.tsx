'use client'

/**
 * MatchDetailModal — candidate-facing match breakdown dialog.
 *
 * Uses pre-loaded `match_breakdown` data already on the UIJobPost —
 * no extra API call.  Intended to open when a candidate clicks the
 * MatchScoreBadge on a job card.
 *
 * For the recruiter / admin view of a specific application use
 * `MatchReviewModal` (components/shared/match-review-modal.tsx) instead;
 * that component fetches fresh data from the matching API.
 */

import { motion } from 'framer-motion'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Badge }        from '@/components/ui/badge'
import { Progress }     from '@/components/ui/progress'
import { Separator }    from '@/components/ui/separator'
import { ScrollArea }   from '@/components/ui/scroll-area'
import { Button }       from '@/components/ui/button'
import {
  Sparkles, TrendingUp, TrendingDown, CheckCircle2, AlertCircle, Info,
} from 'lucide-react'
import type { UIJobPost, MatchBreakdown } from '@/types/jobs.types'
import { cn } from '@/lib/utils'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

interface ScoreLevel {
  label:   string
  bg:      string
  text:    string
  border:  string
  bar:     string
}

function getScoreLevel(pct: number): ScoreLevel {
  if (pct >= 80) return { label: 'Excellent match', bg: 'bg-emerald-50 dark:bg-emerald-950/30', text: 'text-emerald-700 dark:text-emerald-400', border: 'border-emerald-200 dark:border-emerald-800', bar: 'bg-emerald-500' }
  if (pct >= 65) return { label: 'Good match',      bg: 'bg-blue-50 dark:bg-blue-950/30',    text: 'text-blue-700 dark:text-blue-400',    border: 'border-blue-200 dark:border-blue-800',    bar: 'bg-blue-500'    }
  if (pct >= 45) return { label: 'Fair match',       bg: 'bg-amber-50 dark:bg-amber-950/30',  text: 'text-amber-700 dark:text-amber-400',  border: 'border-amber-200 dark:border-amber-800',  bar: 'bg-amber-500'   }
  return               { label: 'Low match',         bg: 'bg-red-50 dark:bg-red-950/30',      text: 'text-red-700 dark:text-red-400',      border: 'border-red-200 dark:border-red-800',      bar: 'bg-red-500'     }
}

/** Backend returns values in [0-1]; normalise for display as percentage. */
function toPct(v: number): number {
  return Math.round(v <= 1 ? v * 100 : v)
}

interface ScoreBarProps {
  label:   string
  value:   number   // already percentage (0-100)
  barCls?: string
}

function ScoreBar({ label, value, barCls }: ScoreBarProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground font-medium">{label}</span>
        <span className="font-semibold tabular-nums">{value}%</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className={cn('h-full rounded-full', barCls ?? 'bg-primary')}
        />
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

interface MatchDetailModalProps {
  job:     UIJobPost | null
  open:    boolean
  onClose: () => void
}

export function MatchDetailModal({ job, open, onClose }: MatchDetailModalProps) {
  if (!job) return null

  const score     = job.match_score ?? 0
  const breakdown = job.match_breakdown as MatchBreakdown | null | undefined
  const level     = getScoreLevel(score)

  const scoreRows = breakdown
    ? [
        { label: 'Semantic Similarity',       value: toPct(breakdown.similarity_score) },
        { label: 'Cross-encoder Relevance',   value: toPct(breakdown.rerank_score)     },
        { label: 'Final Weighted Score',      value: toPct(breakdown.ranking_score)    },
      ]
    : []

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent
        className="sm:max-w-lg w-full max-h-[92dvh] flex flex-col p-0 gap-0"
        aria-labelledby="match-detail-title"
        aria-describedby="match-detail-desc"
      >
        {/* Header */}
        <DialogHeader className="px-6 pt-5 pb-4 border-b flex-shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary flex-shrink-0" aria-hidden="true" />
            <DialogTitle id="match-detail-title" className="text-base font-semibold">
              AI Match Analysis
            </DialogTitle>
          </div>
          <DialogDescription id="match-detail-desc" className="text-xs text-muted-foreground mt-1">
            {job.title}
            {job.company_name ? ` · ${job.company_name}` : ''}
          </DialogDescription>
        </DialogHeader>

        {/* Body */}
        <ScrollArea className="flex-1 overflow-auto">
          <div className="px-6 py-5 space-y-5">

            {/* Overall score pill */}
            <div
              className={cn(
                'flex items-center gap-4 rounded-xl border p-4',
                level.bg, level.border,
              )}
              role="region"
              aria-label={`Overall match score: ${score}%`}
            >
              <div className="text-center min-w-[68px]">
                <p className={cn('text-4xl font-bold tabular-nums leading-none', level.text)}>
                  {score}<span className="text-xl">%</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">Match Score</p>
              </div>
              <Separator orientation="vertical" className="h-12 flex-shrink-0" aria-hidden="true" />
              <div className="flex-1 space-y-1.5">
                <Badge className={cn('gap-1 text-xs font-semibold border', level.bg, level.text, level.border)}>
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  {level.label}
                </Badge>
                <p className="text-xs text-muted-foreground leading-snug">
                  AI-powered semantic + cross-encoder ranking
                </p>
              </div>
            </div>

            {/* Score breakdown */}
            {scoreRows.length > 0 && (
              <section aria-label="Score breakdown">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">
                  Score Breakdown
                </p>
                <div className="space-y-3">
                  {scoreRows.map(({ label, value }) => (
                    <ScoreBar key={label} label={label} value={value} barCls={level.bar} />
                  ))}
                </div>
              </section>
            )}

            {/* Justification */}
            {breakdown?.justification && (
              <>
                <Separator aria-hidden="true" />
                <section aria-label="AI assessment">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                    AI Assessment
                  </p>
                  <p className="text-sm text-foreground leading-relaxed bg-muted/40 rounded-lg p-3">
                    {breakdown.justification}
                  </p>
                </section>
              </>
            )}

            {/* Strengths */}
            {breakdown?.strengths && breakdown.strengths.length > 0 && (
              <section aria-label="Strengths">
                <div className="flex items-center gap-1.5 mb-2">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Strengths
                  </p>
                </div>
                <ul className="space-y-1.5" role="list">
                  {breakdown.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-foreground leading-snug">{s}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Gaps */}
            {breakdown?.gaps && breakdown.gaps.length > 0 && (
              <section aria-label="Areas to improve">
                <div className="flex items-center gap-1.5 mb-2">
                  <TrendingDown className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Areas to Improve
                  </p>
                </div>
                <ul className="space-y-1.5" role="list">
                  {breakdown.gaps.map((g, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <AlertCircle
                        className="w-4 h-4 text-amber-500 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-foreground leading-snug">{g}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* No breakdown available */}
            {!breakdown && (
              <div className="flex items-start gap-2 bg-muted/40 rounded-lg p-3">
                <Info className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" aria-hidden="true" />
                <p className="text-xs text-muted-foreground leading-snug">
                  Detailed score breakdown is not yet available for this job.
                  The score is based on semantic similarity.
                </p>
              </div>
            )}

          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="px-6 py-4 border-t flex-shrink-0">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={onClose}
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
