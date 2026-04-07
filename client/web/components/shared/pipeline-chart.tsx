'use client'

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { ApplicationStage } from '@/types/applications.types'

const STAGE_COLORS: Record<string, string> = {
  applied:     '#3b82f6',
  screening:   '#f59e0b',
  background:  '#f97316',
  assessment:  '#a855f7',
  video_intro: '#ec4899',
  interview:   '#8b5cf6',
  offer:       '#10b981',
  hired:       '#22c55e',
  rejected:    '#ef4444',
}

interface PipelineChartProps {
  data: Record<string, number>
  loading?: boolean
  title?: string
  description?: string
  /** stages to exclude, defaults to ['rejected'] */
  exclude?: string[]
  className?: string
}

const CUSTOM_TOOLTIP = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null
  const { name, value } = payload[0]
  return (
    <div className="bg-popover border border-border rounded-lg shadow-lg px-3 py-2 text-sm">
      <p className="font-medium capitalize">{name?.replace('_', ' ')}</p>
      <p className="text-muted-foreground">{value} applicant{value !== 1 ? 's' : ''}</p>
    </div>
  )
}

export function PipelineChart({
  data,
  loading,
  title = 'Application Pipeline',
  description = 'Distribution by stage',
  exclude = ['rejected'],
  className,
}: PipelineChartProps) {
  const chartData = Object.entries(data ?? {})
    .filter(([stage, count]) => !exclude.includes(stage) && count > 0)
    .map(([stage, count]) => ({
      name: stage,
      value: count,
      color: STAGE_COLORS[stage] ?? '#94a3b8',
    }))

  const total = chartData.reduce((s, d) => s + d.value, 0)

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex flex-col items-center gap-3">
            <Skeleton className="h-48 w-48 rounded-full" />
            <div className="space-y-2 w-full">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-4 w-full" />)}
            </div>
          </div>
        ) : total === 0 ? (
          <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
            No pipeline data available
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="relative h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={index} fill={entry.color} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip content={<CUSTOM_TOOLTIP />} />
                </PieChart>
              </ResponsiveContainer>
              {/* Center label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>{total}</span>
                <span className="text-xs text-muted-foreground">total</span>
              </div>
            </div>

            {/* Legend */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              {chartData.map(entry => (
                <div key={entry.name} className="flex items-center gap-2 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
                  <span className="capitalize text-muted-foreground truncate">{entry.name.replace('_', ' ')}</span>
                  <span className="ml-auto font-medium text-foreground">{entry.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
