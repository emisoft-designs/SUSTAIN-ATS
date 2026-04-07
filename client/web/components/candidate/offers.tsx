// client/components/candidate/offers.tsx


'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  Trophy, Star, CheckCircle2, Clock, ClipboardList, Loader2,
  Briefcase, MapPin, Calendar, ArrowRight, PartyPopper, Building,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose,
} from '@/components/ui/dialog'
import { useApplications, useOnboardingProcesses, useMarkTaskComplete } from '@/hooks'
import { toast } from 'sonner'
import type { Application } from '@/types'

// ── Offer Card ────────────────────────────────────────────────────────────────
function OfferCard({ app, onView }: { app: Application; onView: () => void }) {
  const params = useParams<{ id: string }>()
  const candidateId = params?.id ?? ''
  const isHired   = app.stage === 'hired'
  const isOffer   = app.stage === 'offer'

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="border rounded-xl p-4 hover:border-primary/30 hover:shadow-sm transition-all bg-card"
    >
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg shrink-0 ${isHired ? 'bg-emerald-100 dark:bg-emerald-950' : 'bg-amber-100 dark:bg-amber-950'}`}>
          {isHired
            ? <Trophy className="w-4 h-4 text-emerald-600" />
            : <Star className="w-4 h-4 text-amber-600" />
          }
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h3 className="font-semibold text-sm">{(app as any).job_title ?? 'Position'}</h3>
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                <Building className="w-3 h-3" />
                {(app as any).job_company ?? 'Company'}
              </div>
            </div>
            <Badge className={`text-xs shrink-0 ${
              isHired
                ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                : 'bg-amber-100 text-amber-700 border-amber-200'
            }`}>
              {isHired ? 'Hired' : 'Offer Received'}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
            {(app as any).job_location && (
              <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{(app as any).job_location}</span>
            )}
            {(app as any).job_salary && <span className="font-medium text-foreground">{(app as any).job_salary}</span>}
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              Updated {new Date(app.updated_at).toLocaleDateString()}
            </span>
          </div>

          {/* Scores */}
          {(app.final_score > 0 || app.match_score > 0) && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {app.match_score > 0 && (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Match</span>
                    <span className="font-medium">{Math.round(app.match_score)}%</span>
                  </div>
                  <Progress value={app.match_score} className="h-1.5" />
                </div>
              )}
              {app.final_score > 0 && (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Final</span>
                    <span className="font-medium">{Math.round(app.final_score)}%</span>
                  </div>
                  <Progress value={app.final_score} className="h-1.5" />
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 mt-3">
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={onView}>
              <ArrowRight className="w-3 h-3" />View Details
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" asChild>
              <a href={`/candidate/${candidateId}/messages`}><Briefcase className="w-3 h-3" />Contact Recruiter</a>
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ── Onboarding Task Item ──────────────────────────────────────────────────────
function OnboardingTask({ task, onComplete }: { task: any; onComplete: () => void }) {
  const params = useParams<{ id: string }>()
  const candidateId = params?.id ?? ''

  const done    = task.status === 'completed'
  const blocked = task.status === 'blocked'

  return (
    <div className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${
      done    ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200/60'
      : blocked ? 'bg-red-50 dark:bg-red-950/20 border-red-200/60'
      : 'hover:bg-muted/30'
    }`}>
      <button
        onClick={onComplete}
        disabled={done || blocked}
        className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
          done    ? 'bg-emerald-500 border-emerald-500 text-white'
          : blocked ? 'bg-red-200 border-red-300 cursor-not-allowed'
          : 'border-muted-foreground/40 hover:border-primary hover:bg-primary/10'
        }`}
      >
        {done && <CheckCircle2 className="w-3 h-3" />}
      </button>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium ${done ? 'line-through text-muted-foreground' : ''}`}>
          {task.title}
        </p>
        {task.description && (
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{task.description}</p>
        )}
        {task.due_date && (
          <p className={`text-xs mt-1 flex items-center gap-1 ${
            new Date(task.due_date) < new Date() && !done ? 'text-red-500' : 'text-muted-foreground'
          }`}>
            <Clock className="w-3 h-3" />Due {new Date(task.due_date).toLocaleDateString()}
          </p>
        )}
      </div>
      {blocked && <Badge className="text-[10px] bg-red-100 text-red-700 shrink-0">Blocked</Badge>}
    </div>
  )
}

// ── Offer Details Dialog ──────────────────────────────────────────────────────
function OfferDetailsDialog({ app, open, onClose }: { app: Application | null; open: boolean; onClose: () => void }) {
  if (!app) return null
  const params = useParams<{ id: string }>()
  const candidateId = params?.id ?? ''

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-lg p-0 max-h-[90vh] flex flex-col">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle>{(app as any).job_title ?? 'Offer Details'}</DialogTitle>
          <DialogDescription>{(app as any).job_company} · {(app as any).job_location}</DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-3 bg-muted/50 p-4 rounded-xl">
            {[
              { label: 'Stage',    value: app.stage },
              { label: 'Status',   value: app.status },
              { label: 'Salary',   value: (app as any).job_salary ?? '—' },
              { label: 'Contract', value: (app as any).job_type ?? '—' },
              { label: 'Match',    value: `${Math.round(app.match_score ?? 0)}%` },
              { label: 'Final',    value: `${Math.round(app.final_score ?? 0)}%` },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-sm font-medium capitalize mt-0.5">{String(value)}</p>
              </div>
            ))}
          </div>
          {app.feedback && (
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
              <p className="text-xs font-semibold text-primary mb-1">Recruiter Message</p>
              <p className="text-sm text-muted-foreground leading-relaxed">{app.feedback}</p>
            </div>
          )}
        </div>
        <div className="px-6 pb-5 border-t pt-4 flex gap-2 shrink-0">
          <DialogClose asChild>
            <Button variant="outline" className="flex-1">Close</Button>
          </DialogClose>
          <Button className="flex-1 gradient-brand text-white gap-2" asChild>
            <a href={`/candidate/${candidateId}/messages`}><Briefcase className="w-4 h-4" />Contact Recruiter</a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function CandidateOffersPage() {
  const params = useParams<{ id: string }>()
  const candidateId = params?.id ?? ''

  const [selectedOffer, setSelectedOffer] = useState<Application | null>(null)

  const { data: offerData, isLoading: offersLoading }        = useApplications({ stage: 'offer' })
  const { data: hiredData, isLoading: hiredLoading }         = useApplications({ stage: 'hired' })
  const { data: onboardingData, isLoading: onboardingLoading } = useOnboardingProcesses()
  const markComplete = useMarkTaskComplete()

  const offers = offerData?.results ?? []
  const hired  = hiredData?.results ?? []
  // Deduplicate by id: an application moving from 'offer' → 'hired' can briefly
  // appear in both separate query caches before they both revalidate, producing
  // duplicate React keys.  Map preserves insertion order; hired entries win so
  // the latest stage is always shown.
  const allOfferStage = Array.from(
    new Map([...offers, ...hired].map(app => [app.id, app])).values()
  )

  const onboardingProcesses: any[] = (onboardingData as any)?.results ?? onboardingData ?? []
  const allTasks = onboardingProcesses.flatMap((p: any) => p.tasks ?? [])
  const tasksDone   = allTasks.filter(t => t.status === 'completed').length
  const tasksPct    = allTasks.length > 0 ? Math.round((tasksDone / allTasks.length) * 100) : 0

  const isLoading = offersLoading || hiredLoading

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-5xl mx-auto w-full">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" style={{ fontFamily: 'Syne, sans-serif' }}>
            <Trophy className="w-6 h-6 text-amber-500" />
            Offers & Onboarding
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Track your offers and onboarding progress
          </p>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Active Offers', value: String(offers.length),        color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-950',   icon: Star },
          { label: 'Hired',         value: String(hired.length),          color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950', icon: Trophy },
          { label: 'Onboarding',    value: String(onboardingProcesses.length), color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-950', icon: ClipboardList },
          { label: 'Tasks Done',    value: `${tasksDone}/${allTasks.length}`, color: 'text-violet-600', bg: 'bg-violet-50 dark:bg-violet-950', icon: CheckCircle2 },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="p-3 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${s.bg} shrink-0`}>
                <s.icon className={`w-4 h-4 ${s.color}`} />
              </div>
              <div>
                <p className="text-xl font-bold leading-tight" style={{ fontFamily: 'Syne, sans-serif' }}>{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Offers */}
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500" />Offers
              </CardTitle>
              <CardDescription className="text-xs">
                {allOfferStage.length} total · {offers.length} pending decision
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoading ? (
                [1, 2].map(i => <Skeleton key={i} className="h-36 w-full rounded-xl" />)
              ) : allOfferStage.length === 0 ? (
                <div className="py-10 flex flex-col items-center gap-3 text-center">
                  <Trophy className="w-10 h-10 text-muted-foreground/20" />
                  <p className="text-sm font-medium text-muted-foreground">No offers yet</p>
                  <p className="text-xs text-muted-foreground">Keep applying — your first offer is on the way!</p>
                  <Button size="sm" className="gradient-brand text-white mt-1 gap-2" asChild>
                    <a href={`/candidate/${candidateId}/jobs`}><Briefcase className="w-3.5 h-3.5" />Browse Jobs</a>
                  </Button>
                </div>
              ) : (
                allOfferStage.map(app => (
                  <OfferCard key={app.id} app={app} onView={() => setSelectedOffer(app)} />
                ))
              )}
            </CardContent>
          </Card>

          {/* Congratulations banner if hired */}
          {hired.length > 0 && (
            <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30">
              <CardContent className="py-5 flex items-center gap-4">
                <div className="p-3 bg-emerald-100 dark:bg-emerald-900 rounded-xl">
                  <PartyPopper className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <p className="font-bold text-emerald-800 dark:text-emerald-200">Congratulations!</p>
                  <p className="text-sm text-emerald-700 dark:text-emerald-300 mt-0.5">
                    You've been hired! Complete your onboarding tasks to get started.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Onboarding Tasks */}
        <div>
          <Card className="sticky top-4">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-blue-500" />Onboarding
                </CardTitle>
                <span className="text-xs font-semibold text-muted-foreground">{tasksPct}%</span>
              </div>
              <Progress value={tasksPct} className="h-1.5 mt-2" />
            </CardHeader>
            <CardContent className="space-y-2">
              {onboardingLoading ? (
                [1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full rounded-lg" />)
              ) : allTasks.length === 0 ? (
                <div className="py-8 text-center">
                  <CheckCircle2 className="w-8 h-8 text-muted-foreground/20 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">
                    {hired.length > 0
                      ? 'Awaiting onboarding tasks from your employer'
                      : 'Onboarding tasks will appear once you receive an offer'
                    }
                  </p>
                </div>
              ) : (
                allTasks.map((task: any) => (
                  <OnboardingTask
                    key={task.id}
                    task={task}
                    onComplete={() =>
                      markComplete.mutate(task.id, {
                        onSuccess: () => toast.success(`"${task.title}" marked complete`),
                      })
                    }
                  />
                ))
              )}
            </CardContent>
            {allTasks.length > 0 && tasksDone === allTasks.length && (
              <CardFooter className="pt-0">
                <div className="w-full text-center text-sm text-emerald-600 font-medium flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />All tasks complete!
                </div>
              </CardFooter>
            )}
          </Card>
        </div>
      </div>

      <OfferDetailsDialog
        app={selectedOffer}
        open={!!selectedOffer}
        onClose={() => setSelectedOffer(null)}
      />
    </main>
  )
}
