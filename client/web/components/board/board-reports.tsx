'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useBoardReports, useGenerateBoardReport, useDeleteBoardReport } from '@/hooks'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from '@/components/ui/dialog'
import { SectionSpinner } from '@/components/ui/spinner'
import { FileText, Plus, Trash2, Download, RefreshCw, Clock, CheckCircle2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import type { BoardReportPayload } from '@/services/analytics.service'
import type { BoardReport } from '@/types/analytics.types'

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } } }

const REPORT_TYPES = [
  { value: 'hiring',    label: 'Hiring Report'    },
  { value: 'workforce', label: 'Workforce Report'  },
  { value: 'diversity', label: 'Diversity Report'  },
  { value: 'financial', label: 'Financial Report'  },
  { value: 'full',      label: 'Full Report'       },
] as const

function statusBadge(status: BoardReport['status']) {
  if (status === 'ready')
    return <Badge className="bg-emerald-100 text-emerald-700 border-0 gap-1"><CheckCircle2 className="w-3 h-3" />Ready</Badge>
  if (status === 'generating')
    return <Badge className="bg-amber-100 text-amber-700 border-0 gap-1"><RefreshCw className="w-3 h-3 animate-spin" />Generating</Badge>
  return <Badge className="bg-red-100 text-red-700 border-0 gap-1"><AlertCircle className="w-3 h-3" />Failed</Badge>
}

function GenerateDialog({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState<BoardReportPayload>({ title: '', period: '', report_type: 'full' })
  const { mutate, isPending } = useGenerateBoardReport()

  function submit() {
    if (!form.title || !form.period) {
      toast.error('Title and period are required.')
      return
    }
    mutate(form, {
      onSuccess: () => {
        toast.success('Report generation queued.')
        onClose()
      },
      onError: () => toast.error('Failed to queue report generation.'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="rep-title">Report Title</Label>
        <Input
          id="rep-title"
          placeholder="e.g. Q1 2026 Board Pack"
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rep-period">Period</Label>
        <Input
          id="rep-period"
          placeholder="e.g. 2026-Q1"
          value={form.period}
          onChange={(e) => setForm((f) => ({ ...f, period: e.target.value }))}
        />
      </div>
      <div className="space-y-1.5">
        <Label>Report Type</Label>
        <Select value={form.report_type} onValueChange={(v) => setForm((f) => ({ ...f, report_type: v as BoardReportPayload['report_type'] }))}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {REPORT_TYPES.map((t) => (
              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
        <Button onClick={submit} disabled={isPending}>
          {isPending ? <RefreshCw className="w-3.5 h-3.5 mr-2 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-2" />}
          Generate
        </Button>
      </DialogFooter>
    </div>
  )
}

export default function BoardReportsPage() {
  const [open, setOpen] = useState(false)
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const { data, isLoading, refetch } = useBoardReports(
    typeFilter !== 'all' ? { report_type: typeFilter } : undefined
  )
  const { mutate: deleteReport } = useDeleteBoardReport()

  const reports: BoardReport[] = (data as any)?.results ?? data ?? []

  function handleDelete(id: string) {
    deleteReport(id, {
      onSuccess: () => toast.success('Report deleted.'),
      onError: () => toast.error('Failed to delete report.'),
    })
  }

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Board Reports</h1>
          <p className="text-sm text-muted-foreground mt-1">Generate and manage executive-level board packs</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Filter by type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {REPORT_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4" />
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                Generate Report
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Generate Board Report</DialogTitle>
              </DialogHeader>
              <GenerateDialog onClose={() => setOpen(false)} />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <SectionSpinner message="Loading reports…" />
      ) : reports.length === 0 ? (
        <Card className="border-border/60 border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
            <div className="p-4 rounded-full bg-muted">
              <FileText className="w-8 h-8 text-muted-foreground" />
            </div>
            <div className="text-center">
              <p className="font-medium">No reports yet</p>
              <p className="text-sm text-muted-foreground mt-1">Generate your first board report to get started.</p>
            </div>
            <Button onClick={() => setOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              Generate Report
            </Button>
          </CardContent>
        </Card>
      ) : (
        <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {reports.map((report) => (
            <motion.div key={report.id} variants={item}>
              <Card className="border-border/60 hover:border-primary/40 transition-colors group">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-2 rounded-lg bg-primary/10 shrink-0">
                        <FileText className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{report.title}</p>
                        <p className="text-xs text-muted-foreground">{report.period}</p>
                      </div>
                    </div>
                    {statusBadge(report.status)}
                  </div>
                  {report.summary && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{report.summary}</p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {new Date(report.generated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {report.status === 'ready' && (
                        <Button variant="ghost" size="icon" className="h-7 w-7">
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(report.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  )
}
