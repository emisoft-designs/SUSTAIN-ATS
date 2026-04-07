'use client'

import { useCallback, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  BookOpen, Upload, Link2, Plus, Trash2, Zap, CheckCircle2,
  AlertCircle, Loader2, Clock, RefreshCw, ExternalLink, ChevronDown,
  FileText, Globe,
} from 'lucide-react'
import { toast } from 'sonner'

import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'

import {
  useKnowledgeDocuments,
  useCreateKnowledgeDocument,
  useDeleteKnowledgeDocument,
  useActivateKnowledgeDocument,
  useUploadKnowledgeFile,
  useOpenEscalations,
  useUpdateEscalation,
} from '@/hooks'
import {
  KnowledgeDocument,
  KnowledgeSourceType,
  EscalationTicket,
} from '@/services/knowledge.service'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

const EMBED_STATUS_CONFIG = {
  pending: {
    label: 'Pending',
    icon: Clock,
    className: 'text-muted-foreground border-border',
  },
  embedding: {
    label: 'Embedding',
    icon: Loader2,
    className: 'text-blue-600 border-blue-300 dark:text-blue-400 dark:border-blue-700 animate-pulse',
  },
  ready: {
    label: 'Ready',
    icon: CheckCircle2,
    className: 'text-emerald-600 border-emerald-300 dark:text-emerald-400 dark:border-emerald-700',
  },
  failed: {
    label: 'Failed',
    icon: AlertCircle,
    className: 'text-destructive border-destructive/40',
  },
} as const

function EmbedStatusBadge({ status }: { status: KnowledgeDocument['embed_status'] }) {
  const cfg = EMBED_STATUS_CONFIG[status] ?? EMBED_STATUS_CONFIG.pending
  const Icon = cfg.icon
  return (
    <Badge variant="outline" className={`gap-1.5 ${cfg.className}`}>
      <Icon className="size-3" />
      {cfg.label}
    </Badge>
  )
}

// ─── Add Document Dialog ──────────────────────────────────────────────────────

interface AddDocDialogProps {
  open: boolean
  onClose: () => void
}

function AddDocDialog({ open, onClose }: AddDocDialogProps) {
  const [sourceType, setSourceType] = useState<KnowledgeSourceType>('url')
  const [title, setTitle]           = useState('')
  const [version, setVersion]       = useState('1.0')
  const [notes, setNotes]           = useState('')
  const [url, setUrl]               = useState('')
  const [file, setFile]             = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const uploadMutation = useUploadKnowledgeFile()
  const createMutation = useCreateKnowledgeDocument()

  const isPending = uploadMutation.isPending || createMutation.isPending

  function resetForm() {
    setSourceType('url')
    setTitle('')
    setVersion('1.0')
    setNotes('')
    setUrl('')
    setFile(null)
  }

  async function handleSave() {
    if (!title.trim()) {
      toast.error('Title is required.')
      return
    }

    let documentUrl = url.trim()

    if (sourceType === 'url' && file) {
      try {
        documentUrl = await uploadMutation.mutateAsync(file)
      } catch {
        toast.error('File upload failed. Check storage configuration.')
        return
      }
    }

    if (!documentUrl) {
      toast.error('A URL or file is required.')
      return
    }

    createMutation.mutate(
      { title, version, source_type: sourceType, document_url: documentUrl, notes },
      {
        onSuccess: () => { toast.success('Document added.'); resetForm(); onClose() },
        onError: () => toast.error('Failed to add document.'),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { resetForm(); onClose() } }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Knowledge Document</DialogTitle>
          <DialogDescription>
            Upload a file or link a Google Drive folder/document to the knowledge base.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          {/* Source type */}
          <div className="flex flex-col gap-1.5">
            <Label>Source Type</Label>
            <Select
              value={sourceType}
              onValueChange={(v) => {
                setSourceType(v as KnowledgeSourceType)
                setUrl('')
                setFile(null)
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="url">
                  <div className="flex items-center gap-2">
                    <FileText className="size-3.5 text-muted-foreground" />
                    File Upload / URL (Markdown, PDF, DOCX)
                  </div>
                </SelectItem>
                <SelectItem value="gdrive">
                  <div className="flex items-center gap-2">
                    <Globe className="size-3.5 text-muted-foreground" />
                    Google Drive (folder or document)
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Title */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kd-title">Title</Label>
            <Input
              id="kd-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Company Handbook v2"
            />
          </div>

          {/* Version */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kd-version">Version</Label>
            <Input
              id="kd-version"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="1.0"
              className="w-28"
            />
          </div>

          {/* Source input — file or URL */}
          {sourceType === 'url' ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>Upload File</Label>
                <div
                  className="flex items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 bg-muted/30 px-4 py-6 cursor-pointer hover:border-primary/40 hover:bg-muted/50 transition-colors"
                  onClick={() => fileRef.current?.click()}
                >
                  {file ? (
                    <div className="flex items-center gap-2 text-sm">
                      <FileText className="size-4 text-primary" />
                      <span className="font-medium">{file.name}</span>
                      <span className="text-muted-foreground">
                        ({(file.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
                      <Upload className="size-6" />
                      <span className="text-sm font-medium">Click to select a file</span>
                      <span className="text-xs">PDF, DOCX, or Markdown — max 50 MB</span>
                    </div>
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.md,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/markdown,text/plain"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] ?? null)
                    setUrl('')
                  }}
                />
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" />
                <span>or paste a URL</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <Input
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value)
                  if (e.target.value) setFile(null)
                }}
                placeholder="https://storage.supabase.co/…/document.pdf"
                disabled={!!file}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kd-gdrive-url">
                <span className="flex items-center gap-1.5">
                  <Globe className="size-3.5" /> Google Drive URL
                </span>
              </Label>
              <Input
                id="kd-gdrive-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/…"
              />
              <p className="text-xs text-muted-foreground">
                Paste a folder, document, or file URL. The service account must have Viewer access.
              </p>
            </div>
          )}

          {/* Notes */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kd-notes">Notes (optional)</Label>
            <Textarea
              id="kd-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What does this document cover?"
              className="min-h-[60px] text-sm"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => { resetForm(); onClose() }}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                {uploadMutation.isPending ? 'Uploading…' : 'Saving…'}
              </>
            ) : (
              'Add Document'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Document Card ────────────────────────────────────────────────────────────

interface DocCardProps {
  doc: KnowledgeDocument
  onActivate: (id: string) => void
  onDelete: (id: string) => void
  activating: boolean
  deleting: boolean
}

function DocCard({ doc, onActivate, onDelete, activating, deleting }: DocCardProps) {
  const isGDrive = doc.source_type === 'gdrive'

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
    >
      <Card className={`transition-colors ${doc.is_active ? 'border-primary/40 bg-primary/5' : ''}`}>
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3">
            {/* Left */}
            <div className="flex items-start gap-3 min-w-0">
              <div className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md ${doc.is_active ? 'bg-primary/15' : 'bg-muted'}`}>
                {isGDrive
                  ? <Globe className={`size-4 ${doc.is_active ? 'text-primary' : 'text-muted-foreground'}`} />
                  : <FileText className={`size-4 ${doc.is_active ? 'text-primary' : 'text-muted-foreground'}`} />
                }
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm">{doc.title}</span>
                  <span className="text-xs text-muted-foreground">v{doc.version}</span>
                  {doc.is_active && (
                    <Badge className="text-xs h-5 px-1.5 bg-primary/15 text-primary border-primary/30 hover:bg-primary/15">
                      Active
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                  <EmbedStatusBadge status={doc.embed_status} />
                  {doc.embed_status === 'ready' && (
                    <span className="text-xs text-muted-foreground">{doc.chunk_count} chunks</span>
                  )}
                  <a
                    href={doc.document_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ExternalLink className="size-3" />
                    {isGDrive ? 'Open Drive' : 'View file'}
                  </a>
                </div>

                {doc.embed_status === 'failed' && doc.embed_error && (
                  <p className="mt-1.5 text-xs text-destructive line-clamp-2">{doc.embed_error}</p>
                )}
                {doc.notes && (
                  <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">{doc.notes}</p>
                )}
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Added {formatDate(doc.created_at)}
                  {doc.uploaded_by_email && ` · ${doc.uploaded_by_email}`}
                </p>
              </div>
            </div>

            {/* Right actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              {!doc.is_active && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onActivate(doc.id)}
                  disabled={activating}
                  className="gap-1.5 h-8"
                >
                  {activating
                    ? <Loader2 className="size-3.5 animate-spin" />
                    : <Zap className="size-3.5" />
                  }
                  Activate
                </Button>
              )}

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    disabled={deleting}
                  >
                    <Trash2 className="size-3.5" />
                    <span className="sr-only">Delete {doc.title}</span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete Document</AlertDialogTitle>
                    <AlertDialogDescription>
                      Delete <strong>&quot;{doc.title}&quot;</strong> and all its embedded chunks?
                      This cannot be undone.
                      {doc.is_active && (
                        <span className="mt-1 block text-destructive font-medium">
                          This is the currently active document — the assistant will fall back to built-in knowledge.
                        </span>
                      )}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={() => onDelete(doc.id)}
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ─── Escalation Row ───────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  open:      'text-amber-600 border-amber-300 dark:text-amber-400',
  in_review: 'text-blue-600 border-blue-300 dark:text-blue-400',
  resolved:  'text-emerald-600 border-emerald-300 dark:text-emerald-400',
  closed:    'text-muted-foreground',
}

function EscalationRow({ ticket }: { ticket: EscalationTicket }) {
  const updateMutation = useUpdateEscalation()
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className={`h-5 text-xs ${STATUS_COLORS[ticket.status] ?? ''}`}>
              {ticket.status.replace('_', ' ')}
            </Badge>
            <span className="text-xs text-muted-foreground">{ticket.user_email || 'visitor'}</span>
            <span className="text-xs text-muted-foreground">·</span>
            <span className="text-xs text-muted-foreground">{formatDate(ticket.created_at)}</span>
          </div>
          <button
            onClick={() => setExpanded((e) => !e)}
            className="mt-1 flex items-center gap-1 text-left text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronDown className={`size-3.5 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
            <span className="line-clamp-1">{ticket.original_question}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {ticket.status === 'open' && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() =>
                updateMutation.mutate(
                  { id: ticket.id, data: { status: 'in_review' } },
                  { onSuccess: () => toast.success('Ticket marked in review.') },
                )
              }
              disabled={updateMutation.isPending}
            >
              Mark In Review
            </Button>
          )}
          {ticket.status === 'in_review' && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs text-emerald-600 gap-1"
              onClick={() =>
                updateMutation.mutate(
                  { id: ticket.id, data: { status: 'resolved' } },
                  { onSuccess: () => toast.success('Ticket resolved.') },
                )
              }
              disabled={updateMutation.isPending}
            >
              <CheckCircle2 className="size-3" /> Resolve
            </Button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <p className="mt-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
              {ticket.original_question}
            </p>
            {ticket.resolution_notes && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                <span className="font-medium">Notes:</span> {ticket.resolution_notes}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Page Root ────────────────────────────────────────────────────────────────

export default function AdminKnowledgePage() {
  const { data: docs,    isLoading: docsLoading,    refetch: refetchDocs } = useKnowledgeDocuments()
  const { data: tickets, isLoading: ticketsLoading }                       = useOpenEscalations()

  const activateMutation = useActivateKnowledgeDocument()
  const deleteMutation   = useDeleteKnowledgeDocument()

  const [addOpen,      setAddOpen]      = useState(false)
  const [activatingId, setActivatingId] = useState<string | null>(null)
  const [deletingId,   setDeletingId]   = useState<string | null>(null)

  const list  = docs    ?? []
  const tList = tickets ?? []

  const handleActivate = useCallback((id: string) => {
    setActivatingId(id)
    activateMutation.mutate(id, {
      onSuccess: (doc) =>
        toast.success(`"${doc.title}" activated — embedding started.`),
      onError: () => toast.error('Failed to activate document.'),
      onSettled: () => setActivatingId(null),
    })
  }, [activateMutation])

  const handleDelete = useCallback((id: string) => {
    setDeletingId(id)
    deleteMutation.mutate(id, {
      onSuccess: () => toast.success('Document deleted.'),
      onError:   () => toast.error('Failed to delete document.'),
      onSettled: () => setDeletingId(null),
    })
  }, [deleteMutation])

  return (
    <div className="flex flex-col gap-6 py-4 px-4 md:px-6 md:py-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <BookOpen className="size-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Knowledge Base</h1>
            <p className="text-sm text-muted-foreground">
              Manage documents used by the AI assistant (RAG).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchDocs()}
            disabled={docsLoading}
            className="gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${docsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)} className="gap-1.5">
            <Plus className="size-4" /> Add Document
          </Button>
        </div>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-400">
        <Link2 className="size-4 shrink-0 mt-0.5" />
        <p>
          Only one document is <strong>Active</strong> at a time. Activating a document
          deactivates the current one and starts background embedding. The assistant falls
          back to built-in knowledge until embedding is <strong>Ready</strong>.
        </p>
      </div>

      {/* Documents */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Documents
        </h2>

        {docsLoading ? (
          <div className="flex flex-col gap-3">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-lg" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-center text-muted-foreground">
            <BookOpen className="mb-3 size-10 opacity-40" />
            <p className="font-medium">No knowledge documents yet</p>
            <p className="mb-4 text-sm">
              Upload a PDF, DOCX, Markdown file, or link a Google Drive folder.
            </p>
            <Button onClick={() => setAddOpen(true)} variant="outline" className="gap-1.5">
              <Plus className="size-4" /> Add First Document
            </Button>
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            <div className="flex flex-col gap-3">
              {list.map((doc) => (
                <DocCard
                  key={doc.id}
                  doc={doc}
                  onActivate={handleActivate}
                  onDelete={handleDelete}
                  activating={activatingId === doc.id}
                  deleting={deletingId === doc.id}
                />
              ))}
            </div>
          </AnimatePresence>
        )}
      </section>

      {/* Open Escalations */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Open Escalations
          {tList.length > 0 && (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-destructive/15 text-xs text-destructive">
              {tList.length}
            </span>
          )}
        </h2>

        {ticketsLoading ? (
          <div className="flex flex-col gap-2">
            {[...Array(2)].map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        ) : tList.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed px-4 py-5 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 text-emerald-500" />
            No open escalation tickets.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {tList.map((t) => (
              <EscalationRow key={t.id} ticket={t} />
            ))}
          </div>
        )}
      </section>

      <AddDocDialog open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  )
}
