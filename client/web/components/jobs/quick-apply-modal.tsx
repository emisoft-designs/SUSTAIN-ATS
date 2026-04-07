'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FileText, Sparkles, CheckCircle2, RotateCcw, X,
  Loader2, Info, Briefcase, MapPin, DollarSign,
} from 'lucide-react'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import type { UIJobPost } from '@/types/jobs.types'

interface QuickApplyModalProps {
  job: UIJobPost | null
  isOpen: boolean
  onClose: () => void
  isApplied: boolean
  isSynced: boolean
  isSyncing: boolean
  onSyncGoogleDocs: () => void
  onSendApplication: (notes?: string) => void
  isLoading?: boolean
}

export function QuickApplyModal({
  job,
  isOpen,
  onClose,
  isApplied,
  isSynced,
  isSyncing,
  onSyncGoogleDocs,
  onSendApplication,
  isLoading,
}: QuickApplyModalProps) {
  const [notes, setNotes] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')

  if (!job) return null

  const handleSubmit = () => onSendApplication(notes || undefined)

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      {/*
        Root fix: the DialogContent from shadcn sets its own overflow and
        doesn't pass a bounded height into children, so ScrollArea can never
        activate. The correct pattern is:

          DialogContent  →  p-0, no overflow, fixed max-height, flex col
          ├── header     →  shrink-0 (never squashes)
          ├── body       →  overflow-y-auto flex-1 min-h-0  ← native scroll
          └── footer     →  shrink-0 (never squashes)

        Using a plain overflow-y-auto div instead of <ScrollArea> avoids the
        extra Radix viewport wrapper that breaks when the parent has no
        explicit pixel height.
      */}
      <DialogContent className="sm:max-w-[540px] w-full p-0 gap-0 flex flex-col max-h-[90dvh] overflow-hidden rounded-2xl border-border/60 shadow-2xl bg-card">

        {/* ── Header — always visible, never scrolls ── */}
        <DialogHeader className="px-5 sm:px-6 pt-5 pb-4 border-b border-border/50 bg-muted/20 shrink-0">
          <div className="flex items-start gap-3 pr-6">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
              <Briefcase className="w-4.5 h-4.5 text-primary" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base sm:text-lg font-bold text-foreground leading-snug">
                Apply for{' '}
                <span className="text-primary">{job.title}</span>
              </DialogTitle>
              <DialogDescription asChild>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1">
                  {job.company_name && (
                    <span className="text-xs text-muted-foreground">{job.company_name}</span>
                  )}
                  {job.location && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="w-3 h-3 opacity-60" aria-hidden="true" />{job.location}
                    </span>
                  )}
                  {job.salary && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <DollarSign className="w-3 h-3 opacity-60" aria-hidden="true" />{job.salary}
                    </span>
                  )}
                </div>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/*
          ── Scrollable body ──
          overflow-y-auto on a plain div is more reliable than ScrollArea
          here because it doesn't need the parent to have an explicit pixel
          height — flex-1 + min-h-0 is enough for the browser to compute
          the available space and scroll within it.
        */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="px-5 sm:px-6 py-5 space-y-5">
            <AnimatePresence mode="wait">
              {isApplied ? (
                /* ── Success state ── */
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.93 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="py-12 flex flex-col items-center justify-center gap-5 text-center"
                >
                  <motion.div
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.08 }}
                    className="w-20 h-20 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-full flex items-center justify-center"
                  >
                    <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  </motion.div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground mb-1.5">Application Sent!</h3>
                    <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
                      Your AI-tailored application has been submitted. We'll notify you of any updates.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onClose}
                    className="gap-2 rounded-xl text-xs h-9"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Close
                  </Button>
                </motion.div>
              ) : (
                /* ── Form state ── */
                <motion.div
                  key="form"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-5"
                >
                  {/* AI banner */}
                  <div className="bg-primary/5 border border-primary/15 rounded-xl p-3.5 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-primary uppercase tracking-widest mb-0.5">
                        AI-Powered Application
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Claude will analyse this job and your resume to craft a tailored cover letter
                        highlighting your most relevant experience.
                      </p>
                    </div>
                  </div>

                  {/* Contact info */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                        Email Address
                      </Label>
                      <Input
                        type="email"
                        placeholder="you@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-9 text-sm rounded-xl border-border/60 focus:border-primary/40 transition-colors"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                        Phone Number
                      </Label>
                      <Input
                        type="tel"
                        placeholder="+1 (555) 000-0000"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="h-9 text-sm rounded-xl border-border/60 focus:border-primary/40 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="space-y-1.5">
                    <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      Notes for AI
                      <Info className="w-3 h-3 opacity-60" aria-hidden="true" />
                    </Label>
                    <Textarea
                      placeholder="Mention specific projects, achievements, or anything you want highlighted in your cover letter…"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="resize-none h-24 text-sm rounded-xl border-border/60 focus:border-primary/40 transition-colors"
                    />
                  </div>

                  {/* Documents */}
                  <div className="space-y-1.5">
                    <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                      Application Documents
                    </Label>
                    <div className="border border-border/50 rounded-xl p-3.5 flex items-center justify-between bg-muted/30">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-card border border-border/50 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4 text-muted-foreground/70" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground leading-snug">Resume / CV</p>
                          <p className="text-xs text-muted-foreground">
                            {isSynced ? 'Synced from Google Docs' : 'From your profile'}
                          </p>
                        </div>
                      </div>
                      {!isSynced ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={onSyncGoogleDocs}
                          disabled={isSyncing}
                          className="gap-1.5 text-xs h-8 shrink-0 rounded-lg border-border/60"
                        >
                          {isSyncing
                            ? <><Loader2 className="w-3 h-3 animate-spin" />Syncing…</>
                            : <><RotateCcw className="w-3 h-3" />Sync Docs</>}
                        </Button>
                      ) : (
                        <Badge className="gap-1 text-[11px] shrink-0 bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          Synced
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Bottom padding so last field clears the footer */}
                  <div className="h-1" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* ── Footer — always visible, never scrolls, never overlaps ── */}
        {!isApplied && (
          <div className="px-5 sm:px-6 py-4 border-t border-border/50 bg-muted/20 shrink-0 flex items-center justify-between gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-muted-foreground text-xs rounded-xl h-9 transition-all duration-150"
            >
              Cancel
            </Button>
            <Button
              className="min-w-[160px] gap-2 rounded-xl text-xs font-medium h-9 shadow-sm hover:shadow-md transition-all duration-200"
              onClick={handleSubmit}
              disabled={isLoading || isSyncing}
            >
              {isLoading
                ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Submitting…</>
                : <><Sparkles className="w-3.5 h-3.5" />Submit Application</>}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}