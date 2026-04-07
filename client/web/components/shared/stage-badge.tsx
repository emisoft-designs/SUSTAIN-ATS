'use client'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const STAGE_STYLES: Record<string, string> = {
  applied:     'bg-blue-50   text-blue-700   border-blue-200   dark:bg-blue-950   dark:text-blue-300   dark:border-blue-800',
  screening:   'bg-amber-50  text-amber-700  border-amber-200  dark:bg-amber-950  dark:text-amber-300  dark:border-amber-800',
  background:  'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-800',
  assessment:  'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800',
  video_intro: 'bg-pink-50   text-pink-700   border-pink-200   dark:bg-pink-950   dark:text-pink-300   dark:border-pink-800',
  interview:   'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950 dark:text-violet-300 dark:border-violet-800',
  offer:       'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800',
  hired:       'bg-green-50  text-green-700  border-green-200  dark:bg-green-950  dark:text-green-300  dark:border-green-800',
  rejected:    'bg-red-50    text-red-700    border-red-200    dark:bg-red-950    dark:text-red-300    dark:border-red-800',
}

const SIZE_CLASSES: Record<string, string> = {
  xs:      'text-[10px] px-1.5 py-0',
  sm:      'text-xs px-2 py-0.5',
  default: 'text-xs px-2.5 py-0.5',
}

interface StageBadgeProps {
  stage: string
  size?: 'xs' | 'sm' | 'default'
  className?: string
}

export function StageBadge({ stage, size = 'default', className }: StageBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'capitalize border font-medium',
        STAGE_STYLES[stage] ?? 'bg-gray-100 text-gray-600 border-gray-200',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {stage.replace('_', ' ')}
    </Badge>
  )
}

// Dot indicator for stage (for timeline/table use)
export function StageDot({ stage, className }: { stage: string; className?: string }) {
  const DOT_COLORS: Record<string, string> = {
    applied:     'bg-blue-500',
    screening:   'bg-amber-500',
    background:  'bg-orange-500',
    assessment:  'bg-purple-500',
    video_intro: 'bg-pink-500',
    interview:   'bg-violet-500',
    offer:       'bg-emerald-500',
    hired:       'bg-green-600',
    rejected:    'bg-red-500',
  }
  return (
    <span
      className={cn(
        'inline-block w-2 h-2 rounded-full shrink-0',
        DOT_COLORS[stage] ?? 'bg-gray-400',
        className,
      )}
    />
  )
}
