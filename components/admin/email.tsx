'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mail, Plus, Pencil, Trash2, Eye, Send, RefreshCw, X,
  ChevronLeft, ChevronRight, CheckCircle2, AlertCircle, Clock, Ban,
} from 'lucide-react'
import { toast } from 'sonner'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/tabs'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

import {
  useAdminEmailTemplates,
  useCreateEmailTemplate,
  useUpdateEmailTemplate,
  useDeleteEmailTemplate,
  useSendEmail,
  useSendBulkEmail,
  useEmailLogs,
} from '@/hooks'

// ─── Types ───────────────────────────────────────────────────────────────────

interface EmailTemplate {
  id: string
  name: string
  subject: string
  body: string
  notification_type: string
  is_active: boolean
  created_at: string
  updated_at: string
}

interface EmailLog {
  id: string
  sent_by: { id: string; email: string }
  recipient_email: string
  subject: string
  status: 'queued' | 'sent' | 'failed' | 'bounced'
  bulk_send_id: string | null
  created_at: string
}

type PaginatedResponse<T> = {
  results: T[]
  count: number
  next: string | null
  previous: string | null
}

// ─── Constants ───────────────────────────────────────────────────────────────

const NOTIFICATION_TYPES = [
  'welcome',
  'password_reset',
  'application_update',
  'interview_scheduled',
  'offer_extended',
  'offer_accepted',
  'rejection',
  'general',
] as const

const ROLES = ['candidate', 'recruiter', 'interviewer', 'admin', 'board'] as const

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function truncate(str: string, n: number) {
  return str.length > n ? str.slice(0, n) + '…' : str
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: EmailLog['status'] }) {
  const map: Record<EmailLog['status'], { label: string; className: string; icon: React.ReactNode }> = {
    queued:  { label: 'Queued',  className: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300', icon: <Clock className="size-3" /> },
    sent:    { label: 'Sent',    className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400', icon: <CheckCircle2 className="size-3" /> },
    failed:  { label: 'Failed',  className: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400', icon: <AlertCircle className="size-3" /> },
    bounced: { label: 'Bounced', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400', icon: <Ban className="size-3" /> },
  }
  const { label, className, icon } = map[status]
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>
      {icon}{label}
    </span>
  )
}

// ─── Template Dialog ──────────────────────────────────────────────────────────

interface TemplateDialogProps {
  open: boolean
  onClose: () => void
  template?: EmailTemplate | null
}

function TemplateDialog({ open, onClose, template }: TemplateDialogProps) {
  const isEdit = !!template
  const createMutation = useCreateEmailTemplate()
  const updateMutation = useUpdateEmailTemplate()

  const [name, setName] = useState(template?.name ?? '')
  const [notificationType, setNotificationType] = useState(template?.notification_type ?? 'general')
  const [subject, setSubject] = useState(template?.subject ?? '')
  const [body, setBody] = useState(template?.body ?? '')
  const [isActive, setIsActive] = useState(template?.is_active ?? true)

  // Sync fields when template prop changes
  const resetForTemplate = (t: EmailTemplate | null | undefined) => {
    setName(t?.name ?? '')
    setNotificationType(t?.notification_type ?? 'general')
    setSubject(t?.subject ?? '')
    setBody(t?.body ?? '')
    setIsActive(t?.is_active ?? true)
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  async function handleSave() {
    if (!name.trim() || !subject.trim() || !body.trim()) {
      toast.error('Name, subject and body are required.')
      return
    }
    if (isEdit && template) {
      updateMutation.mutate(
        { id: template.id, data: { name, subject, body, notification_type: notificationType, is_active: isActive } },
        {
          onSuccess: () => { toast.success('Template updated.'); onClose() },
          onError: () => toast.error('Failed to update template.'),
        }
      )
    } else {
      createMutation.mutate(
        { name, subject, body, notification_type: notificationType, is_active: isActive },
        {
          onSuccess: () => { toast.success('Template created.'); onClose() },
          onError: () => toast.error('Failed to create template.'),
        }
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { resetForTemplate(template); onClose() } }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Template' : 'Create Template'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update the email template details.' : 'Fill in the details to create a new email template.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tpl-name">Name</Label>
            <Input id="tpl-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Welcome Email" />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tpl-type">Notification Type</Label>
            <Select value={notificationType} onValueChange={setNotificationType}>
              <SelectTrigger id="tpl-type">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {NOTIFICATION_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{t.replace(/_/g, ' ')}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tpl-subject">Subject</Label>
            <Input id="tpl-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Email subject line" />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tpl-body">Body</Label>
            <Textarea
              id="tpl-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Use {{name}}, {{job_title}}, etc. as placeholders"
              className="min-h-[200px] font-mono text-sm"
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="tpl-active">Active</Label>
            <Switch id="tpl-active" checked={isActive} onCheckedChange={setIsActive} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Template'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Log Detail Dialog ────────────────────────────────────────────────────────

function LogDetailDialog({ log, onClose }: { log: EmailLog | null; onClose: () => void }) {
  return (
    <Dialog open={!!log} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Email Log Detail</DialogTitle>
          <DialogDescription>Full details for this email log entry.</DialogDescription>
        </DialogHeader>
        {log && (
          <div className="flex flex-col gap-3 text-sm">
            <div className="grid grid-cols-[130px_1fr] gap-x-2 gap-y-2">
              <span className="text-muted-foreground font-medium">ID</span>
              <span className="font-mono text-xs break-all">{log.id}</span>
              <span className="text-muted-foreground font-medium">Sent At</span>
              <span>{formatDate(log.created_at)}</span>
              <span className="text-muted-foreground font-medium">Sent By</span>
              <span>{log.sent_by.email}</span>
              <span className="text-muted-foreground font-medium">Recipient</span>
              <span>{log.recipient_email}</span>
              <span className="text-muted-foreground font-medium">Subject</span>
              <span>{log.subject}</span>
              <span className="text-muted-foreground font-medium">Status</span>
              <StatusBadge status={log.status} />
              <span className="text-muted-foreground font-medium">Bulk Send ID</span>
              <span className="font-mono text-xs break-all">{log.bulk_send_id ?? '—'}</span>
            </div>
          </div>
        )}
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  )
}

// ─── Tab 1: Templates ─────────────────────────────────────────────────────────

function TemplatesTab() {
  const { data: templates, isLoading } = useAdminEmailTemplates()
  const updateMutation = useUpdateEmailTemplate()
  const deleteMutation = useDeleteEmailTemplate()

  const [createOpen, setCreateOpen] = useState(false)
  const [editTemplate, setEditTemplate] = useState<EmailTemplate | null>(null)

  const list = (templates as EmailTemplate[] | undefined) ?? []

  if (isLoading) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-24 mt-1" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4 mt-2" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Email Templates</h2>
          <p className="text-sm text-muted-foreground">{list.length} template{list.length !== 1 ? 's' : ''}</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="size-4 mr-1.5" /> Create Template
        </Button>
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-20 text-center text-muted-foreground">
          <Mail className="size-10 mb-3 opacity-40" />
          <p className="font-medium">No templates yet</p>
          <p className="text-sm">Create your first email template to get started.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <AnimatePresence initial={false}>
            {list.map((tpl) => (
              <motion.div
                key={tpl.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18 }}
              >
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col gap-1">
                        <CardTitle className="text-base">{tpl.name}</CardTitle>
                        <Badge variant="outline" className="w-fit capitalize">
                          {tpl.notification_type.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          variant="ghost" size="icon"
                          className="size-8"
                          onClick={() => setEditTemplate(tpl)}
                        >
                          <Pencil className="size-3.5" />
                          <span className="sr-only">Edit</span>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive">
                              <Trash2 className="size-3.5" />
                              <span className="sr-only">Delete</span>
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Template</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete &quot;{tpl.name}&quot;? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={() => {
                                  deleteMutation.mutate(tpl.id, {
                                    onSuccess: () => toast.success('Template deleted.'),
                                    onError: () => toast.error('Failed to delete template.'),
                                  })
                                }}
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <p className="text-sm text-muted-foreground truncate">{tpl.subject}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Active</span>
                      <Switch
                        checked={tpl.is_active}
                        onCheckedChange={(checked) => {
                          updateMutation.mutate(
                            { id: tpl.id, data: { is_active: checked } },
                            {
                              onSuccess: () => toast.success(`Template ${checked ? 'activated' : 'deactivated'}.`),
                              onError: () => toast.error('Failed to update template.'),
                            }
                          )
                        }}
                      />
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      <TemplateDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />
      <TemplateDialog
        open={!!editTemplate}
        template={editTemplate}
        onClose={() => setEditTemplate(null)}
      />
    </>
  )
}

// ─── Tab 2: Compose & Send ────────────────────────────────────────────────────

function ComposeTab() {
  const { data: templates } = useAdminEmailTemplates()
  const sendEmail = useSendEmail()
  const sendBulkEmail = useSendBulkEmail()

  const activeTemplates = ((templates as EmailTemplate[] | undefined) ?? []).filter((t) => t.is_active)

  // Single email state
  const [singleRecipient, setSingleRecipient] = useState('')
  const [singleSubject, setSingleSubject] = useState('')
  const [singleBody, setSingleBody] = useState('')
  const [singleTemplate, setSingleTemplate] = useState<string>('')

  // Bulk email state
  const [bulkMode, setBulkMode] = useState<'role' | 'users'>('role')
  const [bulkRole, setBulkRole] = useState<string>('')
  const [bulkUserIds, setBulkUserIds] = useState('')
  const [bulkSubject, setBulkSubject] = useState('')
  const [bulkBody, setBulkBody] = useState('')

  function handleSendSingle() {
    if (!singleRecipient.trim() || !singleSubject.trim() || !singleBody.trim()) {
      toast.error('Recipient, subject and body are required.')
      return
    }
    sendEmail.mutate(
      {
        recipient_email: singleRecipient,
        subject: singleSubject,
        body: singleBody,
        ...(singleTemplate && singleTemplate !== '_none' ? { template_id: singleTemplate } : {}),
      },
      {
        onSuccess: () => {
          toast.success('Email sent.')
          setSingleRecipient(''); setSingleSubject(''); setSingleBody(''); setSingleTemplate('')
        },
        onError: () => toast.error('Failed to send email.'),
      }
    )
  }

  function handleSendBulk() {
    if (!bulkSubject.trim() || !bulkBody.trim()) {
      toast.error('Subject and body are required.')
      return
    }
    const payload =
      bulkMode === 'role'
        ? { role: bulkRole, subject: bulkSubject, body: bulkBody }
        : {
            user_ids: bulkUserIds.split('\n').map((s) => s.trim()).filter(Boolean),
            subject: bulkSubject,
            body: bulkBody,
          }

    if (bulkMode === 'role' && !bulkRole) {
      toast.error('Please select a role.')
      return
    }
    if (bulkMode === 'users' && (payload as { user_ids: string[] }).user_ids.length === 0) {
      toast.error('Enter at least one user ID.')
      return
    }

    sendBulkEmail.mutate(payload as Parameters<typeof sendBulkEmail.mutate>[0], {
      onSuccess: () => {
        toast.success('Bulk email queued. Check logs for status.')
        setBulkSubject(''); setBulkBody(''); setBulkUserIds(''); setBulkRole('')
      },
      onError: () => toast.error('Failed to queue bulk email.'),
    })
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Single Email */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Send className="size-4" /> Send Single Email
          </CardTitle>
          <CardDescription>Send an email to one recipient.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="s-recipient">Recipient Email</Label>
            <Input
              id="s-recipient"
              type="email"
              placeholder="user@example.com"
              value={singleRecipient}
              onChange={(e) => setSingleRecipient(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="s-template">Template (optional)</Label>
            <Select value={singleTemplate} onValueChange={setSingleTemplate}>
              <SelectTrigger id="s-template">
                <SelectValue placeholder="No template" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_none">No template</SelectItem>
                {activeTemplates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="s-subject">Subject</Label>
            <Input id="s-subject" placeholder="Subject line" value={singleSubject} onChange={(e) => setSingleSubject(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="s-body">Body</Label>
            <Textarea id="s-body" placeholder="Email body…" className="min-h-[120px]" value={singleBody} onChange={(e) => setSingleBody(e.target.value)} />
          </div>
          <Button onClick={handleSendSingle} disabled={sendEmail.isPending} className="w-full">
            {sendEmail.isPending ? 'Sending…' : 'Send Email'}
          </Button>
        </CardContent>
      </Card>

      {/* Bulk Email */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Mail className="size-4" /> Send Bulk Email
          </CardTitle>
          <CardDescription>Send to multiple users at once.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex gap-2">
            <Button
              variant={bulkMode === 'role' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setBulkMode('role')}
            >
              By Role
            </Button>
            <Button
              variant={bulkMode === 'users' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setBulkMode('users')}
            >
              By User IDs
            </Button>
          </div>

          {bulkMode === 'role' ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="b-role">Role</Label>
              <Select value={bulkRole} onValueChange={setBulkRole}>
                <SelectTrigger id="b-role">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="b-userids">User IDs (one per line)</Label>
              <Textarea
                id="b-userids"
                placeholder="uuid-1&#10;uuid-2&#10;uuid-3"
                className="min-h-[80px] font-mono text-xs"
                value={bulkUserIds}
                onChange={(e) => setBulkUserIds(e.target.value)}
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-subject">Subject</Label>
            <Input id="b-subject" placeholder="Subject line" value={bulkSubject} onChange={(e) => setBulkSubject(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-body">Body</Label>
            <Textarea id="b-body" placeholder="Email body…" className="min-h-[120px]" value={bulkBody} onChange={(e) => setBulkBody(e.target.value)} />
          </div>
          <Button onClick={handleSendBulk} disabled={sendBulkEmail.isPending} className="w-full">
            {sendBulkEmail.isPending ? 'Queueing…' : 'Send Bulk Email'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Tab 3: Logs ──────────────────────────────────────────────────────────────

function LogsTab() {
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [recipientFilter, setRecipientFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [viewLog, setViewLog] = useState<EmailLog | null>(null)

  const params = {
    page,
    ...(statusFilter && statusFilter !== '_all' ? { status: statusFilter } : {}),
    ...(recipientFilter ? { recipient_email: recipientFilter } : {}),
    ...(dateFrom ? { date_from: dateFrom } : {}),
    ...(dateTo ? { date_to: dateTo } : {}),
  }

  const { data, isLoading } = useEmailLogs(params as any)
  const paginated = data as PaginatedResponse<EmailLog> | undefined
  const logs = paginated?.results ?? []
  const totalCount = paginated?.count ?? 0
  const pageSize = 20
  const totalPages = Math.ceil(totalCount / pageSize)

  function handleClear() {
    setStatusFilter('')
    setRecipientFilter('')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  return (
    <>
      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex flex-col gap-1">
              <Label className="text-xs">Status</Label>
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">All</SelectItem>
                  <SelectItem value="queued">Queued</SelectItem>
                  <SelectItem value="sent">Sent</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="bounced">Bounced</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs">Recipient Email</Label>
              <Input
                className="w-52"
                placeholder="Search recipient…"
                value={recipientFilter}
                onChange={(e) => { setRecipientFilter(e.target.value); setPage(1) }}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs">Date From</Label>
              <Input type="date" className="w-40" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1) }} />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs">Date To</Label>
              <Input type="date" className="w-40" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1) }} />
            </div>
            <Button variant="outline" size="sm" onClick={handleClear} className="shrink-0">
              <X className="size-3.5 mr-1" /> Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <div className="rounded-lg border overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Sent At</TableHead>
              <TableHead>Recipient</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent By</TableHead>
              <TableHead>Bulk?</TableHead>
              <TableHead className="w-16">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              [...Array(6)].map((_, i) => (
                <TableRow key={i}>
                  {[...Array(7)].map((__, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                  No email logs found.
                </TableCell>
              </TableRow>
            ) : (
              logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{formatDate(log.created_at)}</TableCell>
                  <TableCell className="text-sm">{log.recipient_email}</TableCell>
                  <TableCell className="text-sm">{truncate(log.subject, 60)}</TableCell>
                  <TableCell><StatusBadge status={log.status} /></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{log.sent_by.email}</TableCell>
                  <TableCell>
                    {log.bulk_send_id && (
                      <Badge variant="secondary" className="text-xs">Bulk</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => setViewLog(log)}>
                      <Eye className="size-3.5" />
                      <span className="sr-only">View log</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Page {page} of {totalPages} ({totalCount} total)</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" className="size-8" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="outline" size="icon" className="size-8" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <LogDetailDialog log={viewLog} onClose={() => setViewLog(null)} />
    </>
  )
}

// ─── Page Root ────────────────────────────────────────────────────────────────

export default function AdminEmailPage() {
  return (
    <div className="flex flex-col gap-6 py-4 px-4 md:px-6 md:py-6">
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10">
          <Mail className="size-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-semibold">Email Management</h1>
          <p className="text-sm text-muted-foreground">Manage templates, send emails, and review logs.</p>
        </div>
      </div>

      <Tabs defaultValue="templates" className="w-full">
        <TabsList className="mb-2">
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="compose">Compose & Send</TabsTrigger>
          <TabsTrigger value="logs">Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="templates" className="flex flex-col gap-6">
          <TemplatesTab />
        </TabsContent>

        <TabsContent value="compose" className="flex flex-col gap-6">
          <ComposeTab />
        </TabsContent>

        <TabsContent value="logs" className="flex flex-col gap-6">
          <LogsTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
