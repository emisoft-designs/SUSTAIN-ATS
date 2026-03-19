'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FileText, Sparkles, CheckCircle2, RotateCcw, X,
  Loader2, Info, Briefcase, MapPin, DollarSign,
} from 'lucide-react'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import type { UIJobPost } from '@/types/jobs.types'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface QuickApplyModalProps {
  /** The job the candidate is applying to */
  job: UIJobPost | null
  isOpen: boolean
  onClose: () => void
  /** Whether this candidate has already applied */
  isApplied: boolean
  /** Whether the candidate's resume has been synced from Google Docs */
  isSynced: boolean
  isSyncing: boolean
  onSyncGoogleDocs: () => void
  /** Called with optional cover-letter notes when the candidate submits */
  onSendApplication: (notes?: string) => void
  isLoading?: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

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
      <DialogContent className="sm:max-w-[560px] w-full max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl shadow-2xl border-border">

        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Briefcase className="w-5 h-5 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">
                Apply for{' '}
                <span className="text-primary">{job.title}</span>
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground flex flex-wrap items-center gap-3 mt-0.5">
                {job.company_name && <span>{job.company_name}</span>}
                {job.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3" />{job.location}
                  </span>
                )}
                {job.salary && (
                  <span className="flex items-center gap-1">
                    <DollarSign className="w-3 h-3" />{job.salary}
                  </span>
                )}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        <ScrollArea className="flex-1">
          <div className="px-6 py-5 space-y-6">
            <AnimatePresence mode="wait">
              {isApplied ? (
                /* Success state */
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="py-10 flex flex-col items-center justify-center gap-5 text-center"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                    className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center"
                  >
                    <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                  </motion.div>
                  <div>
                    <h3 className="text-xl font-bold text-foreground mb-2">Application Sent!</h3>
                    <p className="text-muted-foreground text-sm max-w-xs">
                      Your AI-tailored application has been submitted. We&apos;ll notify you of any updates.
                    </p>
                  </div>
                  <Button variant="outline" onClick={onClose} className="gap-2">
                    <X className="w-4 h-4" />Close
                  </Button>
                </motion.div>
              ) : (
                /* Form state */
                <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">

                  {/* AI banner */}
                  <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-primary uppercase tracking-wider mb-0.5">
                        AI-Powered Application
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        AI will analyse this job and your resume to craft a tailored cover letter
                        highlighting your most relevant experience.
                      </p>
                    </div>
                  </div>

                  {/* Contact info */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        Email Address
                      </Label>
                      <Input
                        type="email"
                        placeholder="you@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        Phone Number
                      </Label>
                      <Input
                        type="tel"
                        placeholder="+1 (555) 000-0000"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                      Notes for AI <Info className="w-3 h-3 text-muted-foreground" />
                    </Label>
                    <Textarea
                      placeholder="Mention specific projects, achievements, or anything you want highlighted in your cover letter..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="resize-none h-24 text-sm"
                    />
                  </div>

                  {/* Documents */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Application Documents
                    </Label>
                    <div className="border border-border rounded-xl p-3.5 flex items-center justify-between bg-muted/30">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-card border border-border flex items-center justify-center">
                          <FileText className="w-4 h-4 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground">Resume / CV</p>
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
                          className="gap-2 text-xs h-8"
                        >
                          {isSyncing
                            ? <><Loader2 className="w-3 h-3 animate-spin" />Syncing...</>
                            : <><RotateCcw className="w-3 h-3" />Sync Docs</>}
                        </Button>
                      ) : (
                        <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1 text-xs">
                          <CheckCircle2 className="w-3 h-3" />Synced
                        </Badge>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </ScrollArea>

        {/* Footer — hidden after submission */}
        {!isApplied && (
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted/30 flex items-center justify-between">
            <Button variant="ghost" onClick={onClose} className="text-muted-foreground">
              Cancel
            </Button>
            <Button
              className="min-w-[160px] gap-2 shadow-md"
              onClick={handleSubmit}
              disabled={isLoading || isSyncing}
            >
              {isLoading
                ? <><Loader2 className="w-4 h-4 animate-spin" />Submitting...</>
                : <><Sparkles className="w-4 h-4" />Submit Application</>}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}






// 'use client'

// import { useState } from 'react'
// import { motion, AnimatePresence } from 'framer-motion'
// import {
//   FileText, Sparkles, CheckCircle2, RotateCcw, X,
//   Loader2, Info, Briefcase, MapPin, DollarSign,
// } from 'lucide-react'
// import {
//   Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
// } from '@/components/ui/dialog'
// import { ScrollArea } from '@/components/ui/scroll-area'
// import { Button } from '@/components/ui/button'
// import { Input } from '@/components/ui/input'
// import { Textarea } from '@/components/ui/textarea'
// import { Label } from '@/components/ui/label'
// import { Badge } from '@/components/ui/badge'
// import type { Job } from '@/types/jobs'

// interface QuickApplyModalProps {
//   job: Job | null
//   isOpen: boolean
//   onClose: () => void
//   isApplied: boolean
//   isSynced: boolean
//   isSyncing: boolean
//   onSyncGoogleDocs: () => void
//   onSendApplication: (notes?: string) => void
//   isLoading?: boolean
// }

// export function QuickApplyModal({
//   job,
//   isOpen,
//   onClose,
//   isApplied,
//   isSynced,
//   isSyncing,
//   onSyncGoogleDocs,
//   onSendApplication,
//   isLoading,
// }: QuickApplyModalProps) {
//   const [notes, setNotes] = useState('')
//   const [email, setEmail] = useState('')
//   const [phone, setPhone] = useState('')

//   if (!job) return null

//   const handleSubmit = () => onSendApplication(notes)

//   return (
//     <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
//       <DialogContent className="sm:max-w-[560px] w-full max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl shadow-2xl border-border">

//         {/* Header */}
//         <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
//           <div className="flex items-start gap-3">
//             <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
//               <Briefcase className="w-5 h-5 text-primary" />
//             </div>
//             <div>
//               <DialogTitle className="text-lg font-bold text-foreground">
//                 Apply for{' '}
//                 <span className="text-primary">{job.title}</span>
//               </DialogTitle>
//               <DialogDescription className="text-sm text-muted-foreground flex items-center gap-3 mt-0.5">
//                 {job.company && <span>{job.company}</span>}
//                 <span className="flex items-center gap-1">
//                   <MapPin className="w-3 h-3" />{job.location}
//                 </span>
//                 {job.salary && (
//                   <span className="flex items-center gap-1">
//                     <DollarSign className="w-3 h-3" />{job.salary}
//                   </span>
//                 )}
//               </DialogDescription>
//             </div>
//           </div>
//         </DialogHeader>

//         {/* Body */}
//         <ScrollArea className="flex-1">
//           <div className="px-6 py-5 space-y-6">
//             <AnimatePresence mode="wait">
//               {isApplied ? (
//                 <motion.div
//                   key="success"
//                   initial={{ opacity: 0, scale: 0.9 }}
//                   animate={{ opacity: 1, scale: 1 }}
//                   className="py-10 flex flex-col items-center justify-center gap-5 text-center"
//                 >
//                   <motion.div
//                     initial={{ scale: 0 }}
//                     animate={{ scale: 1 }}
//                     transition={{ type: 'spring', stiffness: 200, damping: 15 }}
//                     className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center"
//                   >
//                     <CheckCircle2 className="w-10 h-10 text-emerald-600" />
//                   </motion.div>
//                   <div>
//                     <h3 className="text-xl font-bold text-foreground mb-2">Application Sent!</h3>
//                     <p className="text-muted-foreground text-sm max-w-xs">
//                       Your AI-tailored application has been submitted. We&apos;ll notify you of any updates.
//                     </p>
//                   </div>
//                   <Button variant="outline" onClick={onClose} className="gap-2">
//                     <X className="w-4 h-4" />
//                     Close
//                   </Button>
//                 </motion.div>
//               ) : (
//                 <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
//                   {/* AI Banner */}
//                   <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-start gap-3">
//                     <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
//                       <Sparkles className="w-4 h-4 text-primary" />
//                     </div>
//                     <div>
//                       <div className="text-xs font-bold text-primary uppercase tracking-wider mb-0.5">
//                         AI-Powered Application
//                       </div>
//                       <p className="text-xs text-muted-foreground leading-relaxed">
//                         AI will analyze this job and your resume to craft a tailored cover letter highlighting your most relevant experience.
//                       </p>
//                     </div>
//                   </div>

//                   {/* Contact Info */}
//                   <div className="grid grid-cols-2 gap-3">
//                     <div className="space-y-1.5">
//                       <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
//                         Email Address
//                       </Label>
//                       <Input
//                         type="email"
//                         placeholder="you@email.com"
//                         value={email}
//                         onChange={(e) => setEmail(e.target.value)}
//                         className="h-9 text-sm"
//                       />
//                     </div>
//                     <div className="space-y-1.5">
//                       <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
//                         Phone Number
//                       </Label>
//                       <Input
//                         type="tel"
//                         placeholder="+1 (555) 000-0000"
//                         value={phone}
//                         onChange={(e) => setPhone(e.target.value)}
//                         className="h-9 text-sm"
//                       />
//                     </div>
//                   </div>

//                   {/* Notes */}
//                   <div className="space-y-1.5">
//                     <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
//                       Notes for AI
//                       <Info className="w-3 h-3 text-muted-foreground" />
//                     </Label>
//                     <Textarea
//                       placeholder="Mention specific projects, achievements, or anything you want highlighted in your cover letter..."
//                       value={notes}
//                       onChange={(e) => setNotes(e.target.value)}
//                       className="resize-none h-24 text-sm"
//                     />
//                   </div>

//                   {/* Documents */}
//                   <div className="space-y-2">
//                     <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
//                       Application Documents
//                     </Label>
//                     <div className="border border-border rounded-xl p-3.5 flex items-center justify-between bg-muted/30">
//                       <div className="flex items-center gap-3">
//                         <div className="w-9 h-9 rounded-lg bg-card border border-border flex items-center justify-center">
//                           <FileText className="w-4 h-4 text-muted-foreground" />
//                         </div>
//                         <div>
//                           <p className="text-sm font-medium text-foreground">Resume / CV</p>
//                           <p className="text-xs text-muted-foreground">
//                             {isSynced ? 'Synced from Google Docs' : 'From your profile'}
//                           </p>
//                         </div>
//                       </div>

//                       {!isSynced ? (
//                         <Button variant="outline" size="sm" onClick={onSyncGoogleDocs} disabled={isSyncing} className="gap-2 text-xs h-8">
//                           {isSyncing ? (
//                             <><Loader2 className="w-3 h-3 animate-spin" />Syncing...</>
//                           ) : (
//                             <><RotateCcw className="w-3 h-3" />Sync Docs</>
//                           )}
//                         </Button>
//                       ) : (
//                         <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1 text-xs">
//                           <CheckCircle2 className="w-3 h-3" />
//                           Synced
//                         </Badge>
//                       )}
//                     </div>
//                   </div>
//                 </motion.div>
//               )}
//             </AnimatePresence>
//           </div>
//         </ScrollArea>

//         {/* Footer */}
//         {!isApplied && (
//           <DialogFooter className="px-6 py-4 border-t border-border bg-muted/30 flex items-center justify-between">
//             <Button variant="ghost" onClick={onClose} className="text-muted-foreground">
//               Cancel
//             </Button>
//             <Button className="min-w-[160px] gap-2 shadow-md" onClick={handleSubmit} disabled={isLoading || isSyncing}>
//               {isLoading ? (
//                 <><Loader2 className="w-4 h-4 animate-spin" />Submitting...</>
//               ) : (
//                 <><Sparkles className="w-4 h-4" />Submit Application</>
//               )}
//             </Button>
//           </DialogFooter>
//         )}
//       </DialogContent>
//     </Dialog>
//   )
// }
