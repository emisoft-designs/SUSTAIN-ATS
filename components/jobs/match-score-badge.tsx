'use client'

import { Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface MatchScoreBadgeProps {
  /** AI match percentage, 0–100 */
  score: number
  size?: 'sm' | 'md' | 'lg'
  /**
   * When provided the badge renders as an interactive button that opens the
   * match-detail modal.  Omit to render a static display badge.
   */
  onClick?: () => void
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

interface ScoreStyle {
  bg:     string
  text:   string
  border: string
}

function getScoreStyle(score: number): ScoreStyle {
  if (score >= 80) return { bg: 'bg-emerald-50 dark:bg-emerald-950/30', text: 'text-emerald-700 dark:text-emerald-400', border: 'border-emerald-200 dark:border-emerald-800' }
  if (score >= 65) return { bg: 'bg-blue-50 dark:bg-blue-950/30',       text: 'text-blue-700 dark:text-blue-400',       border: 'border-blue-200 dark:border-blue-800'       }
  if (score >= 45) return { bg: 'bg-amber-50 dark:bg-amber-950/30',     text: 'text-amber-700 dark:text-amber-400',     border: 'border-amber-200 dark:border-amber-800'     }
  return               { bg: 'bg-red-50 dark:bg-red-950/30',        text: 'text-red-600 dark:text-red-400',        border: 'border-red-200 dark:border-red-800'         }
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function MatchScoreBadge({ score, size = 'md', onClick }: MatchScoreBadgeProps) {
  const style   = getScoreStyle(score)
  const isSmall = size === 'sm'
  const isLarge = size === 'lg'

  const baseClass = cn(
    'inline-flex items-center gap-1 rounded-full border font-semibold select-none',
    style.bg, style.text, style.border,
    isSmall ? 'text-xs px-2 py-0.5'
      : isLarge ? 'text-sm px-3 py-1.5 gap-1.5'
      : 'text-xs px-2.5 py-1',
  )

  const inner = (
    <>
      <Sparkles className={cn('flex-shrink-0', isSmall ? 'w-3 h-3' : 'w-3.5 h-3.5')} aria-hidden="true" />
      <span>{score}% match</span>
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onClick() }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            e.stopPropagation()
            onClick()
          }
        }}
        className={cn(
          baseClass,
          'cursor-pointer transition-opacity hover:opacity-80',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
        )}
        aria-label={`${score}% match — click to view breakdown`}
      >
        {inner}
      </button>
    )
  }

  return (
    <div className={baseClass} aria-label={`${score}% match`}>
      {inner}
    </div>
  )
}
