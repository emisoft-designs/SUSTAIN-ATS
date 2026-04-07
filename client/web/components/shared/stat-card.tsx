'use client'

import { TrendingUp, TrendingDown } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { LucideIcon } from 'lucide-react'

export interface StatCardProps {
  label: string
  value: string
  change?: string
  trend?: 'up' | 'down' | 'neutral'
  icon: LucideIcon
  colorClass: string
  bgClass: string
  loading?: boolean
  suffix?: string
  onClick?: () => void
}

export function StatCard({
  label, value, change, trend, icon: Icon,
  colorClass, bgClass, loading, suffix, onClick,
}: StatCardProps) {
  return (
    <Card
      className={`hover:shadow-md transition-all border-border ${onClick ? 'cursor-pointer hover:border-primary/30' : ''}`}
      onClick={onClick}
    >
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {label}
        </CardTitle>
        <div className={`p-2 rounded-lg ${bgClass} shrink-0`}>
          <Icon className={`w-4 h-4 ${colorClass}`} />
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-16 mb-2" />
        ) : (
          <div className="text-3xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
            {value}
            {suffix && <span className="text-xl text-muted-foreground ml-0.5">{suffix}</span>}
          </div>
        )}
        {change && (
          <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
            {trend === 'up' && <TrendingUp className="w-3 h-3 text-emerald-600 shrink-0" />}
            {trend === 'down' && <TrendingDown className="w-3 h-3 text-red-500 shrink-0" />}
            {change}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
