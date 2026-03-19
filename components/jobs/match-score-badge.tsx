'use client'

import { motion } from 'framer-motion'
import { Sparkles, TrendingUp, AlertCircle } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { MatchBreakdown } from '@/types/jobs.types'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface MatchScoreBadgeProps {
  /** AI match percentage, 0–100 */
  score: number
  /**
   * Detailed breakdown — present only in candidate context.
   * When undefined the badge renders without the tooltip.
   */
  breakdown?: MatchBreakdown | null
  size?: 'sm' | 'md' | 'lg'
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

interface ScoreStyle {
  bg:     string
  text:   string
  border: string
  bar:    string
  label:  string
}

function getScoreStyle(score: number): ScoreStyle {
  if (score >= 80) return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', bar: 'bg-emerald-500', label: 'Excellent' }
  if (score >= 65) return { bg: 'bg-blue-50',    text: 'text-blue-700',    border: 'border-blue-200',    bar: 'bg-blue-500',    label: 'Good'      }
  if (score >= 45) return { bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200',   bar: 'bg-amber-500',   label: 'Fair'      }
  return               { bg: 'bg-red-50',    text: 'text-red-600',    border: 'border-red-200',    bar: 'bg-red-400',     label: 'Low'       }
}

/** Scores returned by the backend are [0–1]; convert for display */
function toPercent(value: number): number {
  return Math.round(value <= 1 ? value * 100 : value)
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function MatchScoreBadge({ score, breakdown, size = 'md' }: MatchScoreBadgeProps) {
  const style   = getScoreStyle(score)
  const isSmall = size === 'sm'
  const isLarge = size === 'lg'

  const badge = (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-full border font-semibold select-none',
        style.bg, style.text, style.border,
        isSmall ? 'text-xs px-2 py-0.5'
          : isLarge ? 'text-sm px-3 py-1.5 gap-1.5'
          : 'text-xs px-2.5 py-1',
      )}
    >
      <Sparkles className={cn('flex-shrink-0', isSmall ? 'w-3 h-3' : 'w-3.5 h-3.5')} />
      {score}% match
    </div>
  )

  // If no breakdown data, render the badge without a tooltip
  if (!breakdown) return badge

  const barItems: { label: string; value: number }[] = [
    { label: 'Semantic Score',    value: toPercent(breakdown.similarity_score) },
    { label: 'Relevance Score',   value: toPercent(breakdown.rerank_score)     },
    { label: 'Aggregate Score',   value: toPercent(breakdown.ranking_score)    },
  ]

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{badge}</TooltipTrigger>
        <TooltipContent
          side="bottom"
          className="w-72 p-4 bg-popover border border-border shadow-xl rounded-xl"
          sideOffset={8}
        >
          <div className="space-y-3">
            {/* Header */}
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Match Analysis</span>
              <span className={cn('font-bold text-lg', style.text)}>{score}%</span>
            </div>

            {/* Score bars */}
            {barItems.map(({ label, value }) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{label}</span>
                  <span className="font-medium">{value}%</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${value}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                    className={cn('h-full rounded-full', style.bar)}
                  />
                </div>
              </div>
            ))}

            {/* Strengths */}
            {breakdown.strengths.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-muted-foreground mb-1.5 flex items-center gap-1">
                  <TrendingUp className="w-3 h-3 text-emerald-500" />Strengths
                </div>
                <ul className="space-y-0.5">
                  {breakdown.strengths.slice(0, 2).map((s, i) => (
                    <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                      <span className="text-emerald-500 mt-0.5">✓</span> {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Gaps */}
            {breakdown.gaps.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-muted-foreground mb-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 text-amber-500" />Gaps
                </div>
                <ul className="space-y-0.5">
                  {breakdown.gaps.slice(0, 2).map((g, i) => (
                    <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                      <span className="text-amber-500 mt-0.5">!</span> {g}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Justification */}
            {breakdown.justification && (
              <p className="text-xs text-muted-foreground italic border-t border-border pt-2">
                {breakdown.justification}
              </p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}



// 'use client'

// import { motion } from 'framer-motion'
// import { Sparkles, TrendingUp, AlertCircle } from 'lucide-react'
// import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
// import { cn } from '@/lib/utils'
// import type { MatchBreakdown } from '@/types/jobs.types'

// interface MatchScoreBadgeProps {
//   score: number
//   breakdown?: MatchBreakdown | null
//   size?: 'sm' | 'md' | 'lg'
// }

// function getScoreStyle(score: number) {
//   if (score >= 80) return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', bar: 'bg-emerald-500', label: 'Excellent' }
//   if (score >= 65) return { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', bar: 'bg-blue-500', label: 'Good' }
//   if (score >= 45) return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', bar: 'bg-amber-500', label: 'Fair' }
//   return { bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200', bar: 'bg-red-400', label: 'Low' }
// }

// export function MatchScoreBadge({ score, breakdown, size = 'md' }: MatchScoreBadgeProps) {
//   const style = getScoreStyle(score)
//   const isSmall = size === 'sm'
//   const isLarge = size === 'lg'

//   const badge = (
//     <div className={cn(
//       'inline-flex items-center gap-1 rounded-full border font-semibold',
//       style.bg, style.text, style.border,
//       isSmall ? 'text-xs px-2 py-0.5' : isLarge ? 'text-sm px-3 py-1.5 gap-1.5' : 'text-xs px-2.5 py-1',
//     )}>
//       <Sparkles className={cn('flex-shrink-0', isSmall ? 'w-3 h-3' : 'w-3.5 h-3.5')} />
//       {score}% match
//     </div>
//   )

//   if (!breakdown) return badge

//   return (
//     <TooltipProvider>
//       <Tooltip>
//         <TooltipTrigger asChild>{badge}</TooltipTrigger>
//         <TooltipContent side="bottom" className="w-72 p-4 bg-popover border border-border shadow-xl rounded-xl" sideOffset={8}>
//           <div className="space-y-3">
//             <div className="flex items-center justify-between">
//               <span className="font-semibold text-foreground">Match Analysis</span>
//               <span className={cn('font-bold text-lg', style.text)}>{score}%</span>
//             </div>

//             {[
              
//               { label: 'Semantic Score', value: breakdown.similarity_score },
//               { label: 'Match Score', value: breakdown.rerank_score },
//               { label: 'Aggregated Score', value: breakdown.ranking_score },
//             ].map(({ label, value }) => (
//               <div key={label} className="space-y-1">
//                 <div className="flex justify-between text-xs text-muted-foreground">
//                   <span>{label}</span>
//                   <span className="font-medium">{Math.round(value)}%</span>
//                 </div>
//                 <div className="h-1.5 bg-muted rounded-full overflow-hidden">
//                   <motion.div
//                     initial={{ width: 0 }}
//                     animate={{ width: `${value}%` }}
//                     transition={{ duration: 0.6, ease: 'easeOut' }}
//                     className={cn('h-full rounded-full', style.bar)}
//                   />
//                 </div>
//               </div>
//             ))}

//             {breakdown.strengths && breakdown.strengths.length > 0 && (
//               <div>
//                 <div className="text-xs font-semibold text-muted-foreground mb-1.5 flex items-center gap-1">
//                   <TrendingUp className="w-3 h-3 text-emerald-500" />
//                   Strengths
//                 </div>
//                 <ul className="space-y-0.5">
//                   {breakdown.strengths.slice(0, 2).map((s: string, i: number) => (
//                     <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
//                       <span className="text-emerald-500 mt-0.5">{'✓'}</span> {s}
//                     </li>
//                   ))}
//                 </ul>
//               </div>
//             )}

//             {breakdown.gaps && breakdown.gaps.length > 0 && (
//               <div>
//                 <div className="text-xs font-semibold text-muted-foreground mb-1.5 flex items-center gap-1">
//                   <AlertCircle className="w-3 h-3 text-amber-500" />
//                   Gaps
//                 </div>
//                 <ul className="space-y-0.5">
//                   {breakdown.gaps.slice(0, 2).map((g: string, i: number) => (
//                     <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
//                       <span className="text-amber-500 mt-0.5">!</span> {g}
//                     </li>
//                   ))}
//                 </ul>
//               </div>
//             )}

//             {breakdown.recommendation && (
//               <p className="text-xs text-muted-foreground italic border-t border-border pt-2">
//                 {breakdown.recommendation}
//               </p>
//             )}
//           </div>
//         </TooltipContent>
//       </Tooltip>
//     </TooltipProvider>
//   )
// }
