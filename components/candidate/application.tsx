// src/app/candidate/applications/page.tsx
'use client'

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { ApplicationTimeline } from '@/components/candidate/application-timeline'
import { ApplicationStageBadge } from '@/components/candidate/application-stage-cards'
import { useApplications, useWithdrawApplication } from '@/hooks'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ApplicationStage } from '@/types'

const STAGES: ApplicationStage[] = ['applied','screening','background','assessment','video_intro','interview','offer','hired','rejected']

export default function CandidateApplicationsPage() {
  const [stageFilter, setStageFilter] = useState<string>('all')
  const { data, isLoading } = useApplications(
    stageFilter !== 'all' ? { stage: stageFilter as ApplicationStage } : {}
  )
  const withdrawMutation = useWithdrawApplication()
  const applications = data?.results ?? []

  const stageCounts = STAGES.reduce((acc, s) => {
    acc[s] = applications.filter(a => a.stage === s).length
    return acc
  }, {} as Record<string, number>)

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-5xl mx-auto w-full">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        >
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>My Applications</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {data?.count ?? 0} total applications
          </p>
        </motion.div>

        {/* Stage summary cards */}
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
          {STAGES.map(stage => (
            <button
              key={stage}
              onClick={() => setStageFilter(stageFilter === stage ? 'all' : stage)}
              className={`p-2 rounded-xl border text-center transition-all ${stageFilter === stage ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground/30'}`}
            >
              <p className="text-lg font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                {stageCounts[stage] ?? 0}
              </p>
              <ApplicationStageBadge stage={stage} size="xs" />
            </button>
          ))}
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-3">
          <Select value={stageFilter} onValueChange={setStageFilter}>
            <SelectTrigger className="w-44 h-9">
              <SelectValue placeholder="All stages" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stages</SelectItem>
              {STAGES.map(s => (
                <SelectItem key={s} value={s} className="capitalize">{s.replace('_', ' ')}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <ApplicationTimeline
          applications={applications}
          loading={isLoading}
          onWithdraw={(id) => withdrawMutation.mutate(id, {
            onSuccess: () => toast.success('Application withdrawn'),
            onError:   () => toast.error('Failed to withdraw application'),
          })}
        />
    </main>
  )
}