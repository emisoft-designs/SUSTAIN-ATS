'use client'

import { motion } from 'framer-motion'
import {
  Briefcase, Users, Calendar, TrendingUp, Star,
  ArrowRight, Clock, CheckCircle, XCircle, Sparkles,
} from 'lucide-react'
import {
  Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { StatCard } from '@/components/shared/stat-card'
import { PipelineChart } from '@/components/shared/pipeline-chart'
import { StageBadge } from '@/components/shared/stage-badge'
import { useRecruiterDashboard, useApplications, useJobs, useAuth } from '@/hooks'
import type { Application } from '@/types/applications.types'
import type { JobPost } from '@/types/jobs.types'

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Recent Applications row — visible to recruiter/admin only.
 * Shows candidate name (not PII beyond what the recruiter already has access
 * to via the application they received), role, stage, and AI match score.
 *
 * Access-control note: this component is rendered only inside the recruiter
 * dashboard.  The `Application` records shown here are scoped server-side to
 * the recruiter's own jobs — they never see other recruiters' applications.
 */
function ApplicationRow({ app }: { app: Application }) {
  const initials = (app.candidate_name ?? 'Candidate')
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="flex items-center gap-3 py-2.5 border-b last:border-0">
      <Avatar className="h-8 w-8 shrink-0">
        <AvatarFallback className="text-xs bg-primary/10 text-primary">{initials}</AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{app.candidate_name ?? 'Candidate'}</p>
        <p className="text-xs text-muted-foreground truncate">{app.job_title ?? 'Position'}</p>
      </div>
      <StageBadge stage={app.stage} size="xs" />
      <div className="text-right shrink-0">
        {app.match_score != null && (
          <>
            <p className="text-xs font-medium text-emerald-600">{app.match_score}%</p>
            <p className="text-[10px] text-muted-foreground">match</p>
          </>
        )}
      </div>
    </div>
  )
}

/**
 * Job Health Bar — shows conversion ratio between two pipeline stages.
 * Displays aggregate counts only; no individual candidate data.
 */
function JobHealthBar({
  label,
  active,
  total,
}: {
  label: string
  active: number
  total: number
}) {
  const pct = total > 0 ? Math.round((active / total) * 100) : 0
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{active} / {total}</span>
      </div>
      <Progress value={pct} className="h-1.5" />
    </div>
  )
}

/**
 * Compact job row for the Active Jobs snapshot.
 * Uses the raw JobPost type — we only display non-PII aggregate fields.
 */
function ActiveJobRow({ job }: { job: JobPost }) {
  return (
    <div className="flex items-center gap-3 p-2.5 rounded-lg border hover:bg-muted/50 transition-colors">
      <div className="p-1.5 bg-primary/10 rounded-md shrink-0">
        <Briefcase className="w-3.5 h-3.5 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{job.title}</p>
        <p className="text-xs text-muted-foreground">{job.location ?? '—'}</p>
      </div>
      <Badge variant="outline" className="text-[10px] shrink-0 text-emerald-700 border-emerald-200 bg-emerald-50">
        Active
      </Badge>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function RecruiterDashboardPage() {
  const { user } = useAuth()
  const { data: analytics,  isLoading: analyticsLoading } = useRecruiterDashboard()
  const { data: appsData,   isLoading: appsLoading }      = useApplications()
  const { data: jobsData,   isLoading: jobsLoading }       = useJobs({ is_active: true })

  const firstName  = user?.first_name ?? 'there'
  const apps       = appsData?.results ?? []
  const jobs       = jobsData?.results ?? []
  const recentApps = apps.slice(0, 6)

  const stats = [
    {
      label:      'Open Positions',
      value:      String(analytics?.open_jobs ?? 0),
      change:     `${analytics?.total_jobs ?? 0} total jobs`,
      trend:      'neutral' as const,
      icon:       Briefcase,
      colorClass: 'text-blue-600',
      bgClass:    'bg-blue-50 dark:bg-blue-950',
    },
    {
      label:      'Total Applicants',
      value:      String(analytics?.total_applicants ?? 0),
      change:     'Across all positions',
      trend:      'up' as const,
      icon:       Users,
      colorClass: 'text-violet-600',
      bgClass:    'bg-violet-50 dark:bg-violet-950',
    },
    {
      label:      'In Interview',
      value:      String(analytics?.by_stage?.interview ?? 0),
      change:     'Active interviews',
      trend:      'up' as const,
      icon:       Calendar,
      colorClass: 'text-amber-600',
      bgClass:    'bg-amber-50 dark:bg-amber-950',
    },
    {
      label:      'Avg Match Score',
      value:      String(Math.round(analytics?.avg_match_score ?? 0)),
      suffix:     '%',
      change:     'AI-powered compatibility',
      trend:      'up' as const,
      icon:       Star,
      colorClass: 'text-emerald-600',
      bgClass:    'bg-emerald-50 dark:bg-emerald-950',
    },
  ]

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">

      {/* Welcome */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
            Good morning, {firstName} 👋
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Here&apos;s your recruitment overview for today.
          </p>
        </div>
        <Button className="gradient-brand text-white shadow-sm gap-2 self-start sm:self-auto" asChild>
          <a href={`/recruiter/${user?.id}/jobs`}>
            <Sparkles className="w-4 h-4" />Post New Job
          </a>
        </Button>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07 }}
          >
            <StatCard {...stat} loading={analyticsLoading} />
          </motion.div>
        ))}
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left: Recent Applications + Hiring Outcomes */}
        <div className="lg:col-span-2 space-y-6">

          {/* Recent Applications — scoped to recruiter's own jobs server-side */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">Recent Applications</CardTitle>
                    <CardDescription>Latest candidates in your pipeline</CardDescription>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {appsData?.count ?? 0} total
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-2">
                {appsLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center gap-3 py-2">
                        <Skeleton className="h-8 w-8 rounded-full" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-4 w-3/4" />
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                        <Skeleton className="h-5 w-16" />
                      </div>
                    ))}
                  </div>
                ) : recentApps.length === 0 ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">
                    No applications yet. Post a job to get started.
                  </div>
                ) : (
                  recentApps.map((app) => <ApplicationRow key={app.id} app={app} />)
                )}
              </CardContent>
              <CardFooter className="pt-1">
                <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground gap-1" asChild>
                  <a href={`/recruiter/${user?.id}/applications`}>
                    View All Applications <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </Button>
              </CardFooter>
            </Card>
          </motion.div>

          {/* Hiring Outcomes — aggregate only */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />Hiring Outcomes
                </CardTitle>
                <CardDescription>Stage conversion summary</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {analyticsLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => <Skeleton key={i} className="h-6 w-full" />)}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                      {[
                        { label: 'Hired',        value: analytics?.by_stage?.hired      ?? 0, icon: CheckCircle, color: 'text-emerald-600' },
                        { label: 'Offers Sent',  value: analytics?.by_stage?.offer      ?? 0, icon: Star,        color: 'text-amber-600'   },
                        { label: 'Interviewing', value: analytics?.by_stage?.interview  ?? 0, icon: Clock,       color: 'text-blue-600'    },
                        { label: 'Rejected',     value: analytics?.by_stage?.rejected   ?? 0, icon: XCircle,    color: 'text-red-500'     },
                      ].map((item) => (
                        <div key={item.label} className="text-center p-3 rounded-xl border bg-muted/30">
                          <item.icon className={`w-5 h-5 mx-auto mb-1 ${item.color}`} />
                          <p className="text-xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                            {item.value}
                          </p>
                          <p className="text-xs text-muted-foreground">{item.label}</p>
                        </div>
                      ))}
                    </div>
                    <JobHealthBar
                      label="Interview → Offer conversion"
                      active={analytics?.by_stage?.offer    ?? 0}
                      total={(analytics?.by_stage?.interview ?? 0) + (analytics?.by_stage?.offer ?? 0)}
                    />
                    <JobHealthBar
                      label="Applied → Screening conversion"
                      active={analytics?.by_stage?.screening ?? 0}
                      total={(analytics?.by_stage?.applied   ?? 0) + (analytics?.by_stage?.screening ?? 0)}
                    />
                  </>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Right: Pipeline chart + Active Jobs */}
        <div className="space-y-6">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <PipelineChart
              data={analytics?.by_stage ?? {}}
              loading={analyticsLoading}
              title="Pipeline Overview"
              description="Active candidates by stage"
            />
          </motion.div>

          {/* Active Jobs snapshot — shows aggregate fields only */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Active Jobs</CardTitle>
                <CardDescription>
                  {jobs.length} open position{jobs.length !== 1 ? 's' : ''}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 pb-2">
                {jobsLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
                  </div>
                ) : jobs.slice(0, 4).length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No active jobs</p>
                ) : (
                  jobs.slice(0, 4).map((job) => <ActiveJobRow key={job.id} job={job} />)
                )}
              </CardContent>
              <CardFooter className="pt-1">
                <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground gap-1" asChild>
                  <a href={`/recruiter/${user?.id}/jobs`}>
                    Manage All Jobs <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </Button>
              </CardFooter>
            </Card>
          </motion.div>
        </div>
      </div>
    </main>
  )
}










// 'use client'

// import { motion } from 'framer-motion'
// import {
//   Briefcase, Users, Calendar, TrendingUp, Star,
//   ArrowRight, Clock, CheckCircle, XCircle, Sparkles,
// } from 'lucide-react'
// import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
// import { Badge } from '@/components/ui/badge'
// import { Button } from '@/components/ui/button'
// import { Skeleton } from '@/components/ui/skeleton'
// import { Progress } from '@/components/ui/progress'
// import { Avatar, AvatarFallback } from '@/components/ui/avatar'
// import { StatCard } from '@/components/shared/stat-card'
// import { PipelineChart } from '@/components/shared/pipeline-chart'
// import { StageBadge } from '@/components/shared/stage-badge'
// import {
//   useRecruiterDashboard,
//   useApplications,
//   useJobs,
//   useAuth,
// } from '@/hooks'
// import type { Application } from '@/types/applications.types'

// // ── Recent Applications Row ───────────────────────────────────────────────────
// function ApplicationRow({ app }: { app: Application }) {
//   const initials = (app.candidate_name ?? app.candidate ?? '?')
//     .split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()

//   return (
//     <div className="flex items-center gap-3 py-2.5 border-b last:border-0">
//       <Avatar className="h-8 w-8 shrink-0">
//         <AvatarFallback className="text-xs bg-primary/10 text-primary">{initials}</AvatarFallback>
//       </Avatar>
//       <div className="flex-1 min-w-0">
//         <p className="text-sm font-medium truncate">{app.candidate_name ?? 'Candidate'}</p>
//         <p className="text-xs text-muted-foreground truncate">{app.job_title ?? 'Position'}</p>
//       </div>
//       <StageBadge stage={app.stage} size="xs" />
//       <div className="text-right shrink-0">
//         <p className="text-xs font-medium text-emerald-600">{app.match_score ?? 0}%</p>
//         <p className="text-[10px] text-muted-foreground">match</p>
//       </div>
//     </div>
//   )
// }

// // ── Quick Stats for job health ────────────────────────────────────────────────
// function JobHealthBar({ label, active, total }: { label: string; active: number; total: number }) {
//   const pct = total > 0 ? Math.round((active / total) * 100) : 0
//   return (
//     <div className="space-y-1">
//       <div className="flex justify-between text-xs">
//         <span className="text-muted-foreground">{label}</span>
//         <span className="font-medium">{active} / {total}</span>
//       </div>
//       <Progress value={pct} className="h-1.5" />
//     </div>
//   )
// }

// // ── Main Dashboard ────────────────────────────────────────────────────────────
// export default function RecruiterDashboardPage() {
//   const { user } = useAuth()
//   const { data: analytics, isLoading: analyticsLoading } = useRecruiterDashboard()
//   const { data: appsData, isLoading: appsLoading } = useApplications()
//   const { data: jobsData, isLoading: jobsLoading } = useJobs({ is_active: true })

//   const firstName = user?.first_name ?? 'there'
//   const apps = appsData?.results ?? []
//   const jobs = jobsData?.results ?? []
//   const recentApps = apps.slice(0, 6)

//   const stats = [
//     {
//       label: 'Open Positions',
//       value: String(analytics?.open_jobs ?? 0),
//       change: `${analytics?.total_jobs ?? 0} total jobs`,
//       trend: 'neutral' as const,
//       icon: Briefcase,
//       colorClass: 'text-blue-600',
//       bgClass: 'bg-blue-50 dark:bg-blue-950',
//     },
//     {
//       label: 'Total Applicants',
//       value: String(analytics?.total_applicants ?? 0),
//       change: 'Across all positions',
//       trend: 'up' as const,
//       icon: Users,
//       colorClass: 'text-violet-600',
//       bgClass: 'bg-violet-50 dark:bg-violet-950',
//     },
//     {
//       label: 'In Interview',
//       value: String(analytics?.by_stage?.interview ?? 0),
//       change: 'Active interviews',
//       trend: 'up' as const,
//       icon: Calendar,
//       colorClass: 'text-amber-600',
//       bgClass: 'bg-amber-50 dark:bg-amber-950',
//     },
//     {
//       label: 'Avg Match Score',
//       value: String(Math.round(analytics?.avg_match_score ?? 0)),
//       suffix: '%',
//       change: 'AI-powered compatibility',
//       trend: 'up' as const,
//       icon: Star,
//       colorClass: 'text-emerald-600',
//       bgClass: 'bg-emerald-50 dark:bg-emerald-950',
//     },
//   ]

//   return (
//     <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
//       {/* Welcome */}
//       <motion.div
//         initial={{ opacity: 0, y: 8 }}
//         animate={{ opacity: 1, y: 0 }}
//         className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
//       >
//         <div>
//           <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
//             Good morning, {firstName} 👋
//           </h1>
//           <p className="text-muted-foreground text-sm mt-1">
//             Here's your recruitment overview for today.
//           </p>
//         </div>
//         <Button className="gradient-brand text-white shadow-sm gap-2 self-start sm:self-auto" asChild>
//           <a href="/recruiter/jobs">
//             <Sparkles className="w-4 h-4" />
//             Post New Job
//           </a>
//         </Button>
//       </motion.div>

//       {/* Stats Grid */}
//       <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
//         {stats.map((stat, i) => (
//           <motion.div
//             key={stat.label}
//             initial={{ opacity: 0, y: 12 }}
//             animate={{ opacity: 1, y: 0 }}
//             transition={{ delay: i * 0.07 }}
//           >
//             <StatCard {...stat} loading={analyticsLoading} />
//           </motion.div>
//         ))}
//       </div>

//       {/* Main grid */}
//       <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
//         {/* Left: Recent Applications + Pipeline */}
//         <div className="lg:col-span-2 space-y-6">

//           {/* Recent Applications */}
//           <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
//             <Card>
//               <CardHeader className="pb-3">
//                 <div className="flex items-center justify-between">
//                   <div>
//                     <CardTitle className="text-base">Recent Applications</CardTitle>
//                     <CardDescription>Latest candidates in your pipeline</CardDescription>
//                   </div>
//                   <Badge variant="outline" className="text-xs">
//                     {appsData?.count ?? 0} total
//                   </Badge>
//                 </div>
//               </CardHeader>
//               <CardContent className="px-4 pb-2">
//                 {appsLoading ? (
//                   <div className="space-y-3">
//                     {[1, 2, 3].map(i => (
//                       <div key={i} className="flex items-center gap-3 py-2">
//                         <Skeleton className="h-8 w-8 rounded-full" />
//                         <div className="flex-1 space-y-1.5">
//                           <Skeleton className="h-4 w-3/4" />
//                           <Skeleton className="h-3 w-1/2" />
//                         </div>
//                         <Skeleton className="h-5 w-16" />
//                       </div>
//                     ))}
//                   </div>
//                 ) : recentApps.length === 0 ? (
//                   <div className="py-8 text-center text-sm text-muted-foreground">
//                     No applications yet. Post a job to get started.
//                   </div>
//                 ) : (
//                   recentApps.map(app => <ApplicationRow key={app.id} app={app} />)
//                 )}
//               </CardContent>
//               <CardFooter className="pt-1">
//                 <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground gap-1" asChild>
//                   <a href="/recruiter/applications">View All Applications <ArrowRight className="w-3.5 h-3.5" /></a>
//                 </Button>
//               </CardFooter>
//             </Card>
//           </motion.div>

//           {/* Hired vs Rejected progress */}
//           <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
//             <Card>
//               <CardHeader className="pb-3">
//                 <CardTitle className="text-base flex items-center gap-2">
//                   <TrendingUp className="w-4 h-4 text-primary" />
//                   Hiring Outcomes
//                 </CardTitle>
//                 <CardDescription>Stage conversion summary</CardDescription>
//               </CardHeader>
//               <CardContent className="space-y-4">
//                 {analyticsLoading ? (
//                   <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-6 w-full" />)}</div>
//                 ) : (
//                   <>
//                     <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
//                       {[
//                         { label: 'Hired', value: analytics?.by_stage?.hired ?? 0, icon: CheckCircle, color: 'text-emerald-600' },
//                         { label: 'Offers Sent', value: analytics?.by_stage?.offer ?? 0, icon: Star, color: 'text-amber-600' },
//                         { label: 'Interviewing', value: analytics?.by_stage?.interview ?? 0, icon: Clock, color: 'text-blue-600' },
//                         { label: 'Rejected', value: analytics?.by_stage?.rejected ?? 0, icon: XCircle, color: 'text-red-500' },
//                       ].map(item => (
//                         <div key={item.label} className="text-center p-3 rounded-xl border bg-muted/30">
//                           <item.icon className={`w-5 h-5 mx-auto mb-1 ${item.color}`} />
//                           <p className="text-xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>{item.value}</p>
//                           <p className="text-xs text-muted-foreground">{item.label}</p>
//                         </div>
//                       ))}
//                     </div>
//                     <JobHealthBar
//                       label="Interview → Offer conversion"
//                       active={analytics?.by_stage?.offer ?? 0}
//                       total={(analytics?.by_stage?.interview ?? 0) + (analytics?.by_stage?.offer ?? 0)}
//                     />
//                     <JobHealthBar
//                       label="Applied → Screening conversion"
//                       active={analytics?.by_stage?.screening ?? 0}
//                       total={(analytics?.by_stage?.applied ?? 0) + (analytics?.by_stage?.screening ?? 0)}
//                     />
//                   </>
//                 )}
//               </CardContent>
//             </Card>
//           </motion.div>
//         </div>

//         {/* Right: Pipeline chart + Active Jobs */}
//         <div className="space-y-6">
//           <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
//             <PipelineChart
//               data={analytics?.by_stage ?? {}}
//               loading={analyticsLoading}
//               title="Pipeline Overview"
//               description="Active candidates by stage"
//             />
//           </motion.div>

//           {/* Active Jobs snapshot */}
//           <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
//             <Card>
//               <CardHeader className="pb-3">
//                 <CardTitle className="text-base">Active Jobs</CardTitle>
//                 <CardDescription>{jobs.length} open position{jobs.length !== 1 ? 's' : ''}</CardDescription>
//               </CardHeader>
//               <CardContent className="space-y-2 pb-2">
//                 {jobsLoading ? (
//                   <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}</div>
//                 ) : jobs.slice(0, 4).length === 0 ? (
//                   <p className="text-sm text-muted-foreground text-center py-4">No active jobs</p>
//                 ) : (
//                   jobs.slice(0, 4).map(job => (
//                     <div key={job.id} className="flex items-center gap-3 p-2.5 rounded-lg border hover:bg-muted/50 transition-colors">
//                       <div className="p-1.5 bg-primary/10 rounded-md shrink-0">
//                         <Briefcase className="w-3.5 h-3.5 text-primary" />
//                       </div>
//                       <div className="flex-1 min-w-0">
//                         <p className="text-sm font-medium truncate">{job.title}</p>
//                         <p className="text-xs text-muted-foreground">{job.location ?? '—'}</p>
//                       </div>
//                       <Badge variant="outline" className="text-[10px] shrink-0 text-emerald-700 border-emerald-200 bg-emerald-50">
//                         Active
//                       </Badge>
//                     </div>
//                   ))
//                 )}
//               </CardContent>
//               <CardFooter className="pt-1">
//                 <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground gap-1" asChild>
//                   <a href="/recruiter/jobs">Manage All Jobs <ArrowRight className="w-3.5 h-3.5" /></a>
//                 </Button>
//               </CardFooter>
//             </Card>
//           </motion.div>
//         </div>
//       </div>
//     </main>
//   )
// }
