'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Settings, Plus, Pencil, Trash2, Eye, EyeOff, Lock, ShieldAlert,
} from 'lucide-react'
import { toast } from 'sonner'

import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

import {
  useSystemConfig,
  useCreateSystemConfig,
  useUpdateSystemConfig,
  useDeleteSystemConfig,
} from '@/hooks'

// ─── Types ───────────────────────────────────────────────────────────────────

interface SystemConfig {
  id: string
  key: string
  value: string
  description: string
  is_secret: boolean
  updated_by: { full_name: string }
  updated_at: string
}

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

// ─── Config Dialog ────────────────────────────────────────────────────────────

interface ConfigDialogProps {
  open: boolean
  onClose: () => void
  config?: SystemConfig | null
}

function ConfigDialog({ open, onClose, config }: ConfigDialogProps) {
  const isEdit = !!config
  const createMutation = useCreateSystemConfig()
  const updateMutation = useUpdateSystemConfig()

  const [key, setKey] = useState(config?.key ?? '')
  const [value, setValue] = useState(config?.value ?? '')
  const [description, setDescription] = useState(config?.description ?? '')
  const [isSecret, setIsSecret] = useState(config?.is_secret ?? false)

  const resetForm = (c: SystemConfig | null | undefined) => {
    setKey(c?.key ?? '')
    setValue(c?.value ?? '')
    setDescription(c?.description ?? '')
    setIsSecret(c?.is_secret ?? false)
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  function handleSave() {
    if (!key.trim() || !value.trim()) {
      toast.error('Key and value are required.')
      return
    }
    if (isEdit && config) {
      updateMutation.mutate(
        { id: config.id, data: { key, value, description, is_secret: isSecret } },
        {
          onSuccess: () => { toast.success('Config updated.'); onClose() },
          onError: () => toast.error('Failed to update config.'),
        }
      )
    } else {
      createMutation.mutate(
        { key, value, description, is_secret: isSecret },
        {
          onSuccess: () => { toast.success('Config created.'); onClose() },
          onError: () => toast.error('Failed to create config.'),
        }
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { resetForm(config); onClose() } }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Config' : 'Add Config'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update the system configuration entry.'
              : 'Create a new platform configuration entry.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cfg-key">Key</Label>
            <Input
              id="cfg-key"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="FEATURE_FLAG_NAME"
              className="font-mono"
              disabled={isEdit}
            />
            {isEdit && (
              <p className="text-xs text-muted-foreground">Keys cannot be changed after creation.</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cfg-value">Value</Label>
            <Textarea
              id="cfg-value"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Config value…"
              className="min-h-[80px] font-mono text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cfg-desc">Description</Label>
            <Input
              id="cfg-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this config control?"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="cfg-secret">Secret</Label>
              <p className="text-xs text-muted-foreground">Value will be masked in the UI.</p>
            </div>
            <Switch id="cfg-secret" checked={isSecret} onCheckedChange={setIsSecret} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Config'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Secret Value Cell ────────────────────────────────────────────────────────

function SecretValueCell({ value }: { value: string }) {
  const [revealed, setRevealed] = useState(false)
  return (
    <div className="flex items-center gap-1.5">
      <span className="font-mono text-xs">
        {revealed ? truncate(value, 80) : '••••••••'}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-6 text-muted-foreground"
        onClick={() => setRevealed((r) => !r)}
      >
        {revealed ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
        <span className="sr-only">{revealed ? 'Hide' : 'Reveal'} value</span>
      </Button>
    </div>
  )
}

// ─── Loading Skeleton ─────────────────────────────────────────────────────────

function TableSkeleton() {
  return (
    <>
      {[...Array(5)].map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-4 w-40 font-mono" /></TableCell>
          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
          <TableCell><Skeleton className="h-4 w-48" /></TableCell>
          <TableCell><Skeleton className="h-4 w-8" /></TableCell>
          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
          <TableCell><Skeleton className="h-4 w-32" /></TableCell>
          <TableCell><Skeleton className="h-4 w-16" /></TableCell>
        </TableRow>
      ))}
    </>
  )
}

// ─── Page Root ────────────────────────────────────────────────────────────────

export default function AdminSystemConfigPage() {
  const { data: configs, isLoading } = useSystemConfig()
  const deleteMutation = useDeleteSystemConfig()

  const [createOpen, setCreateOpen] = useState(false)
  const [editConfig, setEditConfig] = useState<SystemConfig | null>(null)

  const list = (configs as SystemConfig[] | undefined) ?? []

  return (
    <div className="flex flex-col gap-6 py-4 px-4 md:px-6 md:py-6">
      {/* Page header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <Settings className="size-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-semibold">System Configuration</h1>
            <p className="text-sm text-muted-foreground">Manage platform-wide settings and feature flags.</p>
          </div>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="shrink-0">
          <Plus className="size-4 mr-1.5" /> Add Config
        </Button>
      </div>

      {/* Warning */}
      <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400">
        <ShieldAlert className="size-4 shrink-0" />
        <span>Changing system configuration may affect platform behaviour. Proceed with caution.</span>
      </div>

      {/* Table */}
      <AnimatePresence mode="wait">
        {!isLoading && list.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center rounded-xl border border-dashed py-20 text-center text-muted-foreground"
          >
            <Settings className="size-10 mb-3 opacity-40" />
            <p className="font-medium">No configuration entries</p>
            <p className="text-sm">Add your first config entry to get started.</p>
          </motion.div>
        ) : (
          <motion.div
            key="table"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="rounded-lg border overflow-hidden"
          >
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="w-52">Key</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="w-20">Secret</TableHead>
                  <TableHead>Updated By</TableHead>
                  <TableHead>Updated At</TableHead>
                  <TableHead className="w-24">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableSkeleton />
                ) : (
                  list.map((cfg) => (
                    <TableRow key={cfg.id}>
                      <TableCell>
                        <span className="font-mono text-sm font-semibold">{cfg.key}</span>
                      </TableCell>
                      <TableCell>
                        {cfg.is_secret ? (
                          <SecretValueCell value={cfg.value} />
                        ) : (
                          <span className="font-mono text-xs text-muted-foreground">
                            {truncate(cfg.value, 80)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{cfg.description || '—'}</span>
                      </TableCell>
                      <TableCell>
                        {cfg.is_secret && (
                          <Badge variant="outline" className="border-amber-400 text-amber-600 dark:text-amber-400 gap-1">
                            <Lock className="size-3" /> Secret
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{cfg.updated_by?.full_name ?? '—'}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground whitespace-nowrap">{formatDate(cfg.updated_at)}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() => setEditConfig(cfg)}
                          >
                            <Pencil className="size-3.5" />
                            <span className="sr-only">Edit {cfg.key}</span>
                          </Button>

                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-destructive hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                                <span className="sr-only">Delete {cfg.key}</span>
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Config Key</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Delete config key <strong>&quot;{cfg.key}&quot;</strong>? This may break platform functionality.
                                  This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  onClick={() => {
                                    deleteMutation.mutate(cfg.id, {
                                      onSuccess: () => toast.success('Config deleted.'),
                                      onError: () => toast.error('Failed to delete config.'),
                                    })
                                  }}
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dialogs */}
      <ConfigDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <ConfigDialog open={!!editConfig} config={editConfig} onClose={() => setEditConfig(null)} />
    </div>
  )
}
