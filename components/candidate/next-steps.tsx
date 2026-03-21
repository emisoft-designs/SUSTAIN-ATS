// src/components/candidate/next-steps.tsx

'use client'

import React, { useState } from 'react'
import { IconChecklist, IconVideo, IconUpload, IconBulb, IconCheck } from '@tabler/icons-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import type { CandidateProfile } from '@/types'

interface NextStepsProps {
  profile?: CandidateProfile | null
}

export function NextSteps({ profile }: NextStepsProps) {
  const [activeModal, setActiveModal] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isStarting, setIsStarting] = useState(false)

  // Derive steps dynamically from profile completeness
  const steps = [
    {
      key: 'Start Now',
      title: 'Complete AI Interview',
      description: 'Pending AI interview — Due in 2 days',
      urgent: true,
      action: 'Start Now',
      show: true,
    },
    {
      key: 'Upload',
      title: 'Upload Certificates',
      description: 'Complete your profile to 100%',
      urgent: false,
      action: 'Upload',
      show: !profile?.profile_completed,
    },
    {
      key: 'View Tips',
      title: 'Prepare for Interview',
      description: 'Review preparation tips for upcoming interviews',
      urgent: false,
      action: 'View Tips',
      show: true,
    },
  ].filter(s => s.show)

  const handleUpload = () => {
    setIsUploading(true)
    setTimeout(() => {
      setIsUploading(false)
      setActiveModal(null)
      toast.success('Certificate uploaded successfully!')
    }, 1500)
  }

  const handleStartInterview = () => {
    setIsStarting(true)
    setTimeout(() => {
      setIsStarting(false)
      setActiveModal(null)
      toast.success('Redirecting to AI interview environment...')
    }, 1500)
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <IconChecklist className="w-4 h-4" />Next Steps
          </CardTitle>
          <CardDescription>Recommended actions</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {steps.map((step) => (
            <div
              key={step.key}
              className={`border rounded-xl p-3 transition-all ${step.urgent ? 'border-amber-300/60 bg-amber-50/50 dark:bg-amber-950/10' : 'border-border'}`}
            >
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-sm flex items-center gap-2">
                    {step.title}
                    {step.urgent && (
                      <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Urgent</Badge>
                    )}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
                </div>
                <Button
                  size="sm"
                  variant={step.urgent ? 'default' : 'outline'}
                  className={`h-7 text-xs shrink-0 ${step.urgent ? 'gradient-brand text-white' : ''}`}
                  onClick={() => setActiveModal(step.key)}
                >
                  {step.action}
                </Button>
              </div>
            </div>
          ))}
          {steps.length === 0 && (
            <div className="py-4 text-center">
              <IconCheck className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">All caught up! Great work.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Start Now (AI Interview Setup) */}
      <Dialog open={activeModal === 'Start Now'} onOpenChange={(v) => !v && setActiveModal(null)}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>AI Interview Setup</DialogTitle>
            <DialogDescription>Prepare for your AI-powered video interview</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="bg-muted/50 p-4 rounded-xl space-y-3">
              {[
                { icon: IconVideo, title: 'Camera & Microphone', desc: 'Ensure your devices are working properly.' },
                { icon: IconChecklist, title: 'Quiet Environment', desc: 'Find a quiet space with good lighting.' },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="flex items-center gap-3">
                  <div className="p-2 bg-background rounded-full border"><Icon className="w-4 h-4 text-primary" /></div>
                  <div><h4 className="text-sm font-medium">{title}</h4><p className="text-xs text-muted-foreground">{desc}</p></div>
                </div>
              ))}
            </div>
            <div>
              <p className="text-sm font-semibold mb-2">What to expect:</p>
              <ul className="space-y-1.5">
                {['~30 minutes', '5 behavioral + technical questions', '2 minutes per answer', 'Cannot pause once started'].map(item => (
                  <li key={item} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActiveModal(null)} disabled={isStarting}>Cancel</Button>
            <Button className="gradient-brand text-white" onClick={handleStartInterview} disabled={isStarting}>
              {isStarting ? 'Starting...' : 'Begin Interview'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upload Certificates */}
      <Dialog open={activeModal === 'Upload'} onOpenChange={(v) => !v && setActiveModal(null)}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Upload Certificates</DialogTitle>
            <DialogDescription>Add certifications to boost your profile visibility.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Certificate Name</Label>
              <Input placeholder="e.g. AWS Certified Solutions Architect" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Issuing Organization</Label>
              <Input placeholder="e.g. Amazon Web Services" />
            </div>
            <div className="border-2 border-dashed border-border rounded-xl p-8 flex flex-col items-center gap-2 hover:border-primary/40 hover:bg-primary/5 transition-all cursor-pointer">
              <IconUpload className="w-8 h-8 text-muted-foreground" />
              <p className="text-sm font-medium">Click to upload or drag & drop</p>
              <p className="text-xs text-muted-foreground">PDF, JPG, PNG (max 5MB)</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActiveModal(null)} disabled={isUploading}>Cancel</Button>
            <Button className="gradient-brand text-white" onClick={handleUpload} disabled={isUploading}>
              {isUploading ? 'Uploading...' : 'Upload Certificate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Tips */}
      <Dialog open={activeModal === 'View Tips'} onOpenChange={(v) => !v && setActiveModal(null)}>
        <DialogContent className="sm:max-w-[480px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Interview Preparation Tips</DialogTitle>
            <DialogDescription>AI-tailored advice for your upcoming interviews</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-xl p-4 flex items-start gap-3">
              <IconBulb className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-400">AI Insight</p>
                <p className="text-xs text-amber-700/80 dark:text-amber-400/70 mt-1">Focus on concrete examples from past projects. Interviewers value specificity over generality.</p>
              </div>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-2.5">Common Questions</h4>
              <ul className="space-y-2.5">
                {['Tell me about your most challenging project and how you handled it.', 'How do you prioritize tasks when you have multiple deadlines?', 'Describe a time you disagreed with a colleague — how was it resolved?'].map((q, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="font-bold text-foreground shrink-0">{i + 1}.</span>{q}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-2.5">Behavioral Prep (STAR Method)</h4>
              <ul className="space-y-1.5">
                {['Prepare Situation, Task, Action, Result for 5+ scenarios', 'Have examples of cross-team collaboration', 'Prepare 2–3 questions that show genuine interest'].map((tip) => (
                  <li key={tip} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <IconCheck className="w-4 h-4 text-emerald-500 shrink-0" />{tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full gradient-brand text-white" onClick={() => setActiveModal(null)}>Got it!</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}