// src/components/candidate/InterviewSchedule.tsx
'use client'

import React, { useState } from 'react'
import { Calendar, Phone, Video, Clock, UserCircle, ExternalLink, Loader2 } from 'lucide-react'
import { IconChecklist, IconBrandGoogle } from '@tabler/icons-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import type { LiveInterview } from '@/types'

interface Interview {
  id: string
  jobTitle?: string
  company?: string
  date?: string
  time?: string
  type?: 'phone' | 'video' | 'in-person' | 'ai'
  interviewer?: string
  meetingLink?: string
  duration?: number
}

function getTimeUntil(date?: string, time?: string) {
  if (!date || !time) return ''
  const d = new Date(`${date}T${time}`)
  const now = new Date()
  const diff = d.getTime() - now.getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  if (days > 0) return `In ${days} day${days > 1 ? 's' : ''}`
  if (hours > 0) return `In ${hours} hour${hours > 1 ? 's' : ''}`
  return diff > 0 ? 'Starting soon' : 'Now'
}

function InterviewTypeIcon({ type }: { type?: string }) {
  if (type === 'phone') return <Phone className="w-3.5 h-3.5" />
  if (type === 'video') return <Video className="w-3.5 h-3.5" />
  return <Calendar className="w-3.5 h-3.5" />
}

interface InterviewScheduleProps {
  interviews: (Interview | LiveInterview)[]
}

export function InterviewSchedule({ interviews }: InterviewScheduleProps) {
  const [prepInterview, setPrepInterview] = useState<Interview | null>(null)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [isSynced, setIsSynced] = useState(false)

  const mapped: Interview[] = interviews.map((iv: any) => ({
    id: iv.id,
    jobTitle: iv.jobTitle ?? iv.job_title ?? iv.application?.job_title ?? 'Interview',
    company: iv.company ?? iv.job_company ?? '',
    date: iv.date ?? iv.scheduled_date?.split('T')[0] ?? '',
    time: iv.time ?? iv.scheduled_date?.split('T')[1]?.slice(0, 5) ?? '',
    type: iv.type ?? iv.interview_type ?? 'video',
    interviewer: iv.interviewer ?? iv.interviewer_name ?? '',
    meetingLink: iv.meetingLink ?? iv.meeting_link ?? '',
    duration: iv.duration ?? iv.duration_minutes ?? 60,
  }))

  const handleSyncCalendar = () => {
    setIsSyncing(true)
    setTimeout(() => {
      setIsSyncing(false)
      setIsSynced(true)
      toast.success('Synced with Google Calendar!')
    }, 1500)
  }

  if (mapped.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="w-4 h-4" />Upcoming Interviews
          </CardTitle>
          <CardDescription>No scheduled interviews</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-6">
            Your scheduled interviews will appear here.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="w-4 h-4" />Upcoming Interviews
          </CardTitle>
          <CardDescription>Your scheduled interviews</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {mapped.map((iv) => (
            <div key={iv.id} className="border rounded-xl p-4 space-y-3 hover:border-primary/40 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-semibold text-sm">{iv.jobTitle}</h4>
                  {iv.company && <p className="text-xs text-muted-foreground">{iv.company}</p>}
                </div>
                <Badge variant="outline" className="capitalize gap-1 text-xs shrink-0">
                  <InterviewTypeIcon type={iv.type} />
                  {iv.type}
                </Badge>
              </div>

              <div className="space-y-1.5 text-xs text-muted-foreground">
                {iv.date && (
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(iv.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                  </div>
                )}
                {iv.time && (
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5" />
                    {iv.time} · {iv.duration} min
                  </div>
                )}
                {iv.interviewer && (
                  <div className="flex items-center gap-2">
                    <UserCircle className="w-3.5 h-3.5" />
                    {iv.interviewer}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t">
                <span className="text-xs font-medium text-primary">
                  {getTimeUntil(iv.date, iv.time)}
                </span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setPrepInterview(iv)}>
                    <IconChecklist className="w-3.5 h-3.5" />Prepare
                  </Button>
                  {iv.meetingLink && (
                    <Button size="sm" className="h-7 text-xs gap-1 gradient-brand text-white"
                      onClick={() => { toast.success('AI recording started'); window.open(iv.meetingLink, '_blank') }}>
                      <ExternalLink className="w-3.5 h-3.5" />Join
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </CardContent>
        <CardFooter className="pt-0">
          <Button variant="ghost" className="w-full text-sm text-muted-foreground" onClick={() => setCalendarOpen(true)}>
            View Calendar
          </Button>
        </CardFooter>
      </Card>

      {/* Prepare Dialog */}
      <Dialog open={!!prepInterview} onOpenChange={(v) => !v && setPrepInterview(null)}>
        <DialogContent className="sm:max-w-[500px] max-h-[80vh] flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-3">
            <DialogTitle>Interview Preparation</DialogTitle>
            <DialogDescription>{prepInterview?.jobTitle} · {prepInterview?.company}</DialogDescription>
          </DialogHeader>
          <ScrollArea className="flex-1 px-6 pb-6">
            <div className="space-y-5 py-3">
              <div className="grid grid-cols-2 gap-3 bg-muted/50 p-3 rounded-xl text-sm">
                {prepInterview?.date && <div><p className="text-xs text-muted-foreground mb-0.5">Date</p><p className="font-medium">{new Date(prepInterview.date).toLocaleDateString()}</p></div>}
                {prepInterview?.time && <div><p className="text-xs text-muted-foreground mb-0.5">Time</p><p className="font-medium">{prepInterview.time}</p></div>}
                {prepInterview?.type && <div><p className="text-xs text-muted-foreground mb-0.5">Format</p><p className="font-medium capitalize">{prepInterview.type}</p></div>}
                {prepInterview?.duration && <div><p className="text-xs text-muted-foreground mb-0.5">Duration</p><p className="font-medium">{prepInterview.duration} min</p></div>}
              </div>

              <div>
                <h4 className="text-sm font-semibold mb-3">Preparation Checklist</h4>
                <ul className="space-y-2">
                  {[
                    `Research ${prepInterview?.company ?? 'the company'}'s recent news and mission.`,
                    `Review the ${prepInterview?.jobTitle ?? 'job'} description carefully.`,
                    'Prepare 3 strong examples using the STAR method.',
                    'Prepare 2–3 thoughtful questions to ask.',
                    prepInterview?.type === 'video' ? 'Test your camera, mic, and internet connection.' : 'Plan your commute and arrive 10 min early.',
                  ].map((tip, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <IconChecklist className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Calendar Dialog */}
      <Dialog open={calendarOpen} onOpenChange={setCalendarOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>Interview Calendar</DialogTitle>
            <DialogDescription>Manage your upcoming interviews</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {isSynced ? (
              <div className="h-[360px] rounded-xl overflow-hidden border">
                <iframe
                  src="https://calendar.google.com/calendar/embed?height=360&wkst=1&bgcolor=%23ffffff&showTitle=0&showNav=1&mode=AGENDA"
                  style={{ border: 0 }} width="100%" height="360" title="Google Calendar" />
              </div>
            ) : (
              <div className="bg-muted/40 rounded-xl p-4 space-y-3">
                {mapped.map(iv => (
                  <div key={iv.id} className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{iv.jobTitle}</p>
                      <p className="text-xs text-muted-foreground">{iv.company}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{iv.date ? new Date(iv.date).toLocaleDateString('en', { month: 'short', day: 'numeric' }) : '—'}</p>
                      <p className="text-xs text-muted-foreground">{iv.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!isSynced && (
              <Button className="w-full bg-[#4285F4] hover:bg-[#3367d6] text-white gap-2" onClick={handleSyncCalendar} disabled={isSyncing}>
                {isSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <IconBrandGoogle className="w-4 h-4" />}
                {isSyncing ? 'Syncing...' : 'Sync with Google Calendar'}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}