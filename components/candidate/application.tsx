// client/components/candidate/application.tsx

'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ApplicationTimeline } from '@/components/candidate/application-timeline'
import { useApplications, useWithdrawApplication } from '@/hooks'
import { toast } from 'sonner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ApplicationStage } from '@/types'
import { Card, CardContent } from '@/components/ui/card'
import {
  Send, Search, ShieldCheck, ClipboardList,
  Video, Users, FileCheck, Trophy, XCircle, Megaphone,
} from 'lucide-react'

const STAGES: ApplicationStage[] = [
  'applied', 'screening', 'background', 'assessment',
  'video_intro', 'interview', 'offer', 'hired', 'rejected',
]

// ── Explicit style maps — avoids Tailwind purging dynamic interpolations ─────
const STAGE_CONFIG: Record<string, {
  label: string
  Icon: React.ElementType
  topBar: string
  iconBg: string
  iconText: string
  countText: string
  activeBorder: string
  activeBar: string
}> = {
  applied:     { label: 'Applied',    Icon: Send,          topBar: 'bg-blue-400',    iconBg: 'bg-blue-100',    iconText: 'text-blue-600',    countText: 'text-blue-600',    activeBorder: 'border-blue-500',    activeBar: 'bg-blue-500'    },
  screening:   { label: 'Screening',  Icon: Search,        topBar: 'bg-amber-400',   iconBg: 'bg-amber-100',   iconText: 'text-amber-600',   countText: 'text-amber-600',   activeBorder: 'border-amber-500',   activeBar: 'bg-amber-500'   },
  background:  { label: 'Background', Icon: ShieldCheck,   topBar: 'bg-orange-400',  iconBg: 'bg-orange-100',  iconText: 'text-orange-600',  countText: 'text-orange-600',  activeBorder: 'border-orange-500',  activeBar: 'bg-orange-500'  },
  assessment:  { label: 'Assessment', Icon: ClipboardList, topBar: 'bg-purple-400',  iconBg: 'bg-purple-100',  iconText: 'text-purple-600',  countText: 'text-purple-600',  activeBorder: 'border-purple-500',  activeBar: 'bg-purple-500'  },
  video_intro: { label: 'Video',      Icon: Video,         topBar: 'bg-pink-400',    iconBg: 'bg-pink-100',    iconText: 'text-pink-600',    countText: 'text-pink-600',    activeBorder: 'border-pink-500',    activeBar: 'bg-pink-500'    },
  interview:   { label: 'Interview',  Icon: Users,         topBar: 'bg-violet-400',  iconBg: 'bg-violet-100',  iconText: 'text-violet-600',  countText: 'text-violet-600',  activeBorder: 'border-violet-500',  activeBar: 'bg-violet-500'  },
  offer:       { label: 'Offer',      Icon: FileCheck,     topBar: 'bg-emerald-400', iconBg: 'bg-emerald-100', iconText: 'text-emerald-600', countText: 'text-emerald-600', activeBorder: 'border-emerald-500', activeBar: 'bg-emerald-500' },
  hired:       { label: 'Hired',      Icon: Trophy,        topBar: 'bg-green-400',   iconBg: 'bg-green-100',   iconText: 'text-green-600',   countText: 'text-green-600',   activeBorder: 'border-green-600',   activeBar: 'bg-green-600'   },
  rejected:    { label: 'Rejected',   Icon: XCircle,       topBar: 'bg-red-400',     iconBg: 'bg-red-100',     iconText: 'text-red-600',     countText: 'text-red-600',     activeBorder: 'border-red-500',     activeBar: 'bg-red-500'     },
}

// Fill rows to next multiple of 5 (the lg column count) with ad placeholders
const GRID_COLS = 5
const PADDING = (GRID_COLS - (STAGES.length % GRID_COLS)) % GRID_COLS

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
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-6xl mx-auto w-full">

      {/* ── Header ──────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
      >
        <h1 className="text-2xl font-bold font-serif">My Applications</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {data?.count ?? 0} total &middot; tap a stage card to filter
        </p>
      </motion.div>

      {/* ── Stage summary grid — 2→3→4→5 cols ───────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {STAGES.map((stage, i) => {
          const cfg = STAGE_CONFIG[stage]
          const { Icon } = cfg
          const isActive = stageFilter === stage
          const count = stageCounts[stage] ?? 0

          return (
            <motion.div
              key={stage}
              initial={{ opacity: 0, y: 14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: i * 0.04, type: 'spring', stiffness: 300, damping: 26 }}
              whileHover={{ y: -3, transition: { duration: 0.15 } }}
              whileTap={{ scale: 0.97 }}
            >
              <Card
                onClick={() => setStageFilter(isActive ? 'all' : stage)}
                className={[
                  'cursor-pointer select-none overflow-hidden transition-all duration-200',
                  isActive
                    ? `${cfg.activeBorder} shadow-md`
                    : 'border-border hover:border-muted-foreground/30 hover:shadow-sm',
                ].join(' ')}
              >
                {/* Colored accent bar */}
                <div className={`h-1.5 w-full ${isActive ? cfg.activeBar : cfg.topBar} opacity-80`} />

                <CardContent className="p-3 sm:p-4">
                  {/* Icon + active dot */}
                  <div className="flex items-start justify-between mb-3">
                    <div
                      className={[
                        'w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center transition-colors',
                        isActive ? `${cfg.activeBar} shadow-sm` : cfg.iconBg,
                      ].join(' ')}
                    >
                      <Icon className={`w-4 h-4 ${isActive ? 'text-white' : cfg.iconText}`} />
                    </div>
                    <AnimatePresence>
                      {isActive && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={{ scale: 0 }}
                          className={`w-2 h-2 rounded-full mt-1 ${cfg.activeBar}`}
                        />
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Count */}
                  <motion.p
                    key={`${stage}-${count}`}
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                    className={`text-2xl sm:text-3xl font-bold leading-none font-serif ${isActive ? cfg.countText : 'text-foreground'}`}
                  >
                    {count}
                  </motion.p>

                  {/* Label */}
                  <p className={`text-xs mt-1 font-medium truncate ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {cfg.label}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          )
        })}

        {/* Ad placeholder(s) to complete the last row */}
        {Array.from({ length: PADDING }).map((_, i) => (
          <motion.div
            key={`ad-${i}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: (STAGES.length + i) * 0.04, type: 'spring', stiffness: 300, damping: 26 }}
          >
            <Card className="h-full border-dashed border-border/50 overflow-hidden cursor-default">
              <div className="h-1.5 w-full bg-muted/30" />
              <CardContent className="p-3 sm:p-4 flex flex-col items-center justify-center min-h-[6.5rem] gap-2">
                <Megaphone className="w-5 h-5 text-muted-foreground/25" />
                <p className="text-[9px] uppercase tracking-widest text-muted-foreground/30 font-medium">
                  Ad Space
                </p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* ── Filter bar ──────────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-44 h-9">
            <SelectValue placeholder="All stages" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            {STAGES.map(s => (
              <SelectItem key={s} value={s} className="capitalize">
                {s.replace('_', ' ')}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* ── Timeline ────────────────────────────────────────────────── */}
      <ApplicationTimeline
        applications={applications}
        loading={isLoading}
        onWithdraw={(id) =>
          withdrawMutation.mutate(id, {
            onSuccess: () => toast.success('Application withdrawn'),
            onError:   () => toast.error('Failed to withdraw application'),
          })
        }
      />
    </main>
  )
}
