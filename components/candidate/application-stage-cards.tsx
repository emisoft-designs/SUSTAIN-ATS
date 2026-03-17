// src/components/shared/ApplicationStageBadge.tsx
'use client'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const STAGE_STYLES: Record<string, string> = {
  applied: 'bg-blue-50 text-blue-700 border-blue-200',
  screening: 'bg-amber-50 text-amber-700 border-amber-200',
  background: 'bg-orange-50 text-orange-700 border-orange-200',
  assessment: 'bg-purple-50 text-purple-700 border-purple-200',
  video_intro: 'bg-pink-50 text-pink-700 border-pink-200',
  interview: 'bg-violet-50 text-violet-700 border-violet-200',
  offer: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  hired: 'bg-green-50 text-green-700 border-green-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
}

interface ApplicationStageBadgeProps {
  stage: string
  size?: 'xs' | 'sm' | 'default'
}

export function ApplicationStageBadge({ stage, size = 'default' }: ApplicationStageBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'capitalize border font-medium',
        STAGE_STYLES[stage] ?? 'bg-gray-100 text-gray-600 border-gray-200',
        size === 'xs' && 'text-[10px] px-1.5 py-0',
        size === 'sm' && 'text-xs px-2 py-0.5',
      )}
    >
      {stage.replace('_', ' ')}
    </Badge>
  )
}