// src/components/candidate/dashboard.tsx
'use client'

import { useParams } from 'next/navigation'
import React, { useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Briefcase, Clock, Calendar, Star,
  CheckCircle2, AlertCircle, Sparkles,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { ApplicationTimeline } from '@/components/candidate/application-timeline'
import { InterviewSchedule } from '@/components/candidate/interview-schedule'
import { NextSteps } from '@/components/candidate/next-steps'
import { RecommendedJobsCard } from '@/components/candidate/recommended-job-cards'
import { StatCard } from '@/components/shared/stat-card'
import {
  useMyProfile, useCandidateDashboard,
  useApplications, useLiveInterviews, useMyRecommendedJobs, useAuth
} from '@/hooks'

// ── Types ──────────────────────────────────────────────────────────────────────

interface DashboardProps {
  /** The [id] segment from the URL — passed down from the page.tsx Server Component. */
  params: { id: string }
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function getGreeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

/** Matches the same 6-item calculation as profile.tsx */
function calcCompletionPct(profile: any): number {
  if (!profile) return 0
  const checks = [
    !!profile.bio,
    !!profile.headline,
    (profile.skills        ?? []).length > 0,
    (profile.experiences   ?? []).length > 0,
    (profile.education     ?? []).length > 0,
    !!profile.resume_url,
  ]
  return checks.filter(Boolean).length * Math.round(100 / checks.length)
}

// ── Profile Completion Banner ──────────────────────────────────────────────────
function ProfileCompletionBanner({ profile }: { profile: any }) {
  const params = useParams<{ id: string }>()
  const pct = calcCompletionPct(profile)
  if (pct >= 100) return null

  const items = [
    { label: 'Professional summary', done: !!profile.bio },
    { label: 'Headline',             done: !!profile.headline },
    { label: 'Add work experience',  done: (profile.experiences ?? []).length > 0 },
    { label: 'Upload CV/Resume',     done: !!profile.resume_url },
    { label: 'Add skills',           done: (profile.skills     ?? []).length > 0 },
    { label: 'Complete education',   done: (profile.education  ?? []).length > 0 },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 28 }}
    >
      <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-[hsl(198,89%,48%)]/5">
        <CardContent className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                Complete your profile
              </h3>
              <p className="text-sm text-muted-foreground mt-0.5">
                {pct}% complete — boost your visibility to recruiters
              </p>
            </div>
            <Button size="sm" className="gradient-brand text-white shrink-0" asChild>
              <a href={`/candidate/${params?.id}/profile`}>Complete Now</a>
            </Button>
          </div>
          <Progress value={pct} className="h-2 mb-3" />
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            {items.map(item => (
              <div
                key={item.label}
                className={`flex items-center gap-1.5 text-xs transition-all ${
                  item.done ? 'text-muted-foreground line-through' : 'text-foreground'
                }`}
              >
                {item.done
                  ? <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                  : <AlertCircle  className="w-3 h-3 text-amber-500 shrink-0" />
                }
                {item.label}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ── Animation variants ─────────────────────────────────────────────────────────
const fadeUp: any = {
  hidden: { opacity: 0, y: 14 },
  show:   (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 280, damping: 26, delay: i * 0.07 },
  }),
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function CandidateDashboard({ params }: DashboardProps) {
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()

  // ── Client-side ID guard ────────────────────────────────────────────────────
  // The server page.tsx already checked the role cookie.  This second check
  // catches the case where a candidate manually types /candidate/<other-id>
  // while logged in as a different candidate.
  //
  // We wait until auth is resolved before comparing so we don't redirect
  // during the initial loading flash (user is null for ~1 render before the
  // /me response arrives).
  //
  // Redirect target: the correct canonical URL for this user, not sign-in,
  // because the user IS authenticated — just at the wrong ID.
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace('/sign-in')
      return
    }
    if (user.id !== params.id) {
      // Redirect to the same page but with the correct user ID.
      // This also self-corrects stale bookmarks or copy-pasted links.
      router.replace(`/candidate/${user.id}`)
    }
  }, [user, authLoading, params.id, router])

  const { data: profile, isLoading: profileLoading } = useMyProfile()
  const { data: analytics, isLoading: analyticsLoading } = useCandidateDashboard()
  const { data: applicationsData, isLoading: appsLoading } = useApplications()
  const { data: interviewsData } = useLiveInterviews()
  const { data: rawRecommendedJobs, isLoading: jobsLoading } = useMyRecommendedJobs()

  const recommendedJobs = rawRecommendedJobs ?? []
  const applications    = applicationsData?.results ?? []
  const interviews      = interviewsData?.results   ?? []
  const firstName       = user?.first_name ?? 'there'
  const greeting        = getGreeting()

  // Derive stage counts from applications list as reliable fallback
  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const app of applications) {
      counts[app.stage] = (counts[app.stage] ?? 0) + 1
    }
    return counts
  }, [applications])

  const totalApplications = analytics?.total_applications ?? applications.length
  const inReview    = analytics?.by_stage?.screening ?? stageCounts['screening'] ?? 0
  const interviewCt = analytics?.by_stage?.interview ?? stageCounts['interview'] ?? interviews.length
  const offerCt     = analytics?.by_stage?.offer     ?? stageCounts['offer']     ?? 0

  const stats = [
    {
      label:      'Total Applications',
      value:      String(totalApplications),
      change:     totalApplications > 0 ? `${totalApplications} submitted` : 'None yet',
      trend:      totalApplications > 0 ? 'up' as const : 'neutral' as const,
      icon:       Briefcase,
      colorClass: 'text-blue-600',
      bgClass:    'bg-blue-50 dark:bg-blue-950',
    },
    {
      label:      'In Review',
      value:      String(inReview),
      change:     inReview > 0 ? 'Awaiting response' : 'None in review',
      trend:      'neutral' as const,
      icon:       Clock,
      colorClass: 'text-amber-600',
      bgClass:    'bg-amber-50 dark:bg-amber-950',
    },
    {
      label:      'Interviews',
      value:      String(interviewCt),
      change:     interviewCt > 0 ? 'Scheduled' : 'None scheduled',
      trend:      interviewCt > 0 ? 'up' as const : 'neutral' as const,
      icon:       Calendar,
      colorClass: 'text-emerald-600',
      bgClass:    'bg-emerald-50 dark:bg-emerald-950',
    },
    {
      label:      'Offers',
      value:      String(offerCt),
      change:     offerCt > 0 ? 'Pending decision' : 'Keep applying!',
      trend:      offerCt > 0 ? 'up' as const : 'neutral' as const,
      icon:       Star,
      colorClass: 'text-violet-600',
      bgClass:    'bg-violet-50 dark:bg-violet-950',
    },
  ]

  // Render nothing (not a spinner) while the redirect is in-flight so the
  // wrong user's data is never briefly visible on screen.
  if (authLoading || (!authLoading && user && user.id !== params.id)) {
    return null
  }

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">

      {/* Welcome */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
            {greeting}, {firstName} 👋
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Here's an overview of your job search activity.
          </p>
        </div>
        <Button className="gradient-brand text-white shadow-sm gap-2" asChild>
          <a href={`/candidate/${params.id}/jobs`}>
            <Sparkles className="w-4 h-4" />
            Browse Jobs
          </a>
        </Button>
      </motion.div>

      {/* Profile completion */}
      <AnimatePresence>
        {!profileLoading && profile && (
          <ProfileCompletionBanner profile={profile} />
        )}
      </AnimatePresence>

      {/* Stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            custom={i}
            variants={fadeUp}
            initial="hidden"
            animate="show"
          >
            <StatCard {...stat} loading={analyticsLoading} />
          </motion.div>
        ))}
      </div>

      {/* Main grid: Applications + Interviews/Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left: Applications Timeline */}
        <motion.div
          className="lg:col-span-2 space-y-6"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 26, delay: 0.25 }}
        >
          <ApplicationTimeline
            applications={applications.slice(0, 5)}
            loading={appsLoading}
          />
          <RecommendedJobsCard
            scores={recommendedJobs}
            loading={jobsLoading}
          />
        </motion.div>

        {/* Right: Interview Schedule + Next Steps */}
        <motion.div
          className="space-y-6"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 26, delay: 0.32 }}
        >
          <InterviewSchedule interviews={interviews.slice(0, 3)} />
          <NextSteps profile={profile} />
        </motion.div>

      </div>
    </main>
  )
}