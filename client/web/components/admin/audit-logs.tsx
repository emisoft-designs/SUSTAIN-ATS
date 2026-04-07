'use client'

import { useState, useCallback } from 'react'
import { useAuditLogs, useAuditLog } from '@/hooks'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Shield,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  Eye,
  Clock,
  User,
  Server,
  Hash,
  Globe,
} from 'lucide-react'
import type { AuditLogEntry, AuditLogFilters } from '@/services/analytics.service'

// ─── Constants ────────────────────────────────────────────────────────────────

const RESOURCE_TYPES = [
  { value: 'all', label: 'All Types' },
  { value: 'user', label: 'User' },
  { value: 'job', label: 'Job' },
  { value: 'application', label: 'Application' },
  { value: 'candidate', label: 'Candidate' },
  { value: 'interview', label: 'Interview' },
]

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTimestamp(ts: string): string {
  return new Date(ts).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function truncate(str: string, len = 18): string {
  if (!str) return '—'
  return str.length > len ? `${str.slice(0, len)}…` : str
}

// ─── Action Badge ─────────────────────────────────────────────────────────────

const ACTION_STYLES: Record<string, string> = {
  create: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  update: 'bg-blue-100 text-blue-700 border-blue-200',
  delete: 'bg-red-100 text-red-700 border-red-200',
  login:  'bg-slate-100 text-slate-600 border-slate-200',
  logout: 'bg-slate-100 text-slate-500 border-slate-200',
}

function ActionBadge({ action }: { action: string }) {
  const key = Object.keys(ACTION_STYLES).find((k) => action.toLowerCase().includes(k)) ?? 'other'
  const style = ACTION_STYLES[key] ?? 'bg-amber-100 text-amber-700 border-amber-200'
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${style}`}>
      {action}
    </span>
  )
}

// ─── Detail Dialog ────────────────────────────────────────────────────────────

interface DetailDialogProps {
  entryId: string | null
  onClose: () => void
}

function DetailDialog({ entryId, onClose }: DetailDialogProps) {
  const logQuery = useAuditLog(entryId ?? '')
  const entry = logQuery.data as AuditLogEntry | undefined

  return (
    <Dialog open={!!entryId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <Shield className="h-4 w-4 text-primary" />
            Audit Log Detail
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Complete record of the system event
          </DialogDescription>
        </DialogHeader>

        {logQuery.isLoading ? (
          <div className="space-y-4 py-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-5 w-full" />
              </div>
            ))}
          </div>
        ) : !entry ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Entry not found or failed to load.
          </div>
        ) : (
          <div className="space-y-5 py-2">
            {/* Core fields */}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ID" icon={Hash} value={<code className="text-xs font-mono break-all">{entry.id}</code>} />
              <Field
                label="Timestamp"
                icon={Clock}
                value={formatTimestamp(entry.created_at)}
              />
              <Field
                label="Actor"
                icon={User}
                value={
                  <div>
                    <p className="text-sm font-medium text-foreground">{entry.actor?.email ?? '—'}</p>
                    <p className="text-xs text-muted-foreground">{entry.actor?.id ?? ''}</p>
                  </div>
                }
              />
              <Field label="Action" icon={Shield} value={<ActionBadge action={entry.action} />} />
              <Field label="Resource Type" icon={Server} value={
                <Badge variant="outline" className="capitalize text-xs">{entry.resource_type}</Badge>
              } />
              <Field
                label="Resource ID"
                icon={Hash}
                value={<code className="text-xs font-mono break-all">{entry.resource_id || '—'}</code>}
              />
              <Field label="Category" icon={Globe} value={entry.category || '—'} />
            </div>

            {/* Details JSON */}
            {entry.details && Object.keys(entry.details).length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Server className="h-3.5 w-3.5" />
                  Details
                </p>
                <pre className="overflow-x-auto rounded-lg bg-muted/60 p-4 text-xs font-mono leading-relaxed text-foreground">
                  {JSON.stringify(entry.details, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

interface FieldProps {
  label: string
  icon: React.ElementType
  value: React.ReactNode
}

function Field({ label, icon: Icon, value }: FieldProps) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </p>
      <div className="text-sm text-foreground">{value}</div>
    </div>
  )
}

// ─── Skeleton Rows ────────────────────────────────────────────────────────────

function TableSkeletonRows() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <tr key={i} className="border-b last:border-0">
          {Array.from({ length: 7 }).map((_, j) => (
            <td key={j} className="px-4 py-3">
              <Skeleton className="h-4 w-full" />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AdminAuditLogsPage() {
  // Filter state
  const [actionSearch, setActionSearch] = useState('')
  const [resourceType, setResourceType] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)

  // Detail dialog
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // Build filter params
  const filters: AuditLogFilters = {
    page,
    ...(actionSearch.trim() && { action: actionSearch.trim() }),
    ...(resourceType && resourceType !== 'all' && { resource_type: resourceType }),
    ...(dateFrom && { date_from: dateFrom }),
    ...(dateTo && { date_to: dateTo }),
  }

  const logsQuery = useAuditLogs(filters)
  const logs = (logsQuery.data?.results ?? []) as AuditLogEntry[]
  const totalCount = logsQuery.data?.count ?? 0
  const hasNext = !!logsQuery.data?.next
  const hasPrev = !!logsQuery.data?.previous

  // Handlers
  const handleClear = useCallback(() => {
    setActionSearch('')
    setResourceType('all')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }, [])

  const hasActiveFilters =
    actionSearch || (resourceType && resourceType !== 'all') || dateFrom || dateTo

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
            <Shield className="h-6 w-6 text-primary" />
            Audit Logs
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Complete trail of all system actions
          </p>
        </div>
        {totalCount > 0 && (
          <Badge variant="secondary" className="mt-1 shrink-0 text-xs">
            {totalCount.toLocaleString()} entries
          </Badge>
        )}
      </div>

      {/* ── Filter Bar ─────────────────────────────────────────────────── */}
      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-end gap-3">
            {/* Action search */}
            <div className="min-w-[180px] flex-1">
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Search Action
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="e.g. create, login, delete..."
                  value={actionSearch}
                  onChange={(e) => { setActionSearch(e.target.value); setPage(1) }}
                  className="pl-9 text-sm"
                />
              </div>
            </div>

            {/* Resource type select */}
            <div className="min-w-[160px]">
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Resource Type
              </label>
              <Select
                value={resourceType}
                onValueChange={(v) => { setResourceType(v); setPage(1) }}
              >
                <SelectTrigger className="text-sm">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  {RESOURCE_TYPES.map((rt) => (
                    <SelectItem key={rt.value} value={rt.value}>
                      {rt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Date from */}
            <div className="min-w-[140px]">
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                From Date
              </label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setPage(1) }}
                className="text-sm"
              />
            </div>

            {/* Date to */}
            <div className="min-w-[140px]">
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                To Date
              </label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setPage(1) }}
                className="text-sm"
              />
            </div>

            {/* Clear */}
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="mb-0.5 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
                Clear filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── Table ──────────────────────────────────────────────────────── */}
      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-border/50">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                {[
                  'Timestamp',
                  'Actor',
                  'Action',
                  'Resource Type',
                  'Resource ID',
                  'Category',
                  'Actions',
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {logsQuery.isLoading ? (
                <TableSkeletonRows />
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <Shield className="h-8 w-8 opacity-30" />
                      <p className="text-sm font-medium">No audit logs found</p>
                      {hasActiveFilters && (
                        <p className="text-xs">Try adjusting or clearing your filters.</p>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                logs.map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-b last:border-0 hover:bg-muted/30 transition-colors"
                  >
                    {/* Timestamp */}
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 opacity-50" />
                        {formatTimestamp(entry.created_at)}
                      </div>
                    </td>

                    {/* Actor */}
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-1.5">
                        <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <div>
                          <p className="text-xs font-medium text-foreground leading-tight">
                            {entry.actor?.email ?? '—'}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                            {truncate(entry.actor?.id ?? '', 12)}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Action */}
                    <td className="px-4 py-3">
                      <ActionBadge action={entry.action} />
                    </td>

                    {/* Resource Type */}
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="capitalize text-xs">
                        {entry.resource_type || '—'}
                      </Badge>
                    </td>

                    {/* Resource ID */}
                    <td className="px-4 py-3">
                      <code className="font-mono text-xs text-muted-foreground">
                        {truncate(entry.resource_id, 16)}
                      </code>
                    </td>

                    {/* Category */}
                    <td className="px-4 py-3 text-xs text-muted-foreground capitalize">
                      {entry.category || '—'}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 gap-1.5 px-2 text-xs"
                        onClick={() => setSelectedId(entry.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ── Pagination ────────────────────────────────────────────────── */}
        {(hasNext || hasPrev || totalCount > 0) && (
          <div className="flex items-center justify-between border-t bg-muted/20 px-4 py-3">
            <p className="text-xs text-muted-foreground">
              Showing page <span className="font-medium text-foreground">{page}</span>
              {totalCount > 0 && (
                <>
                  {' '}of{' '}
                  <span className="font-medium text-foreground">
                    {Math.ceil(totalCount / 20)}
                  </span>{' '}
                  ({totalCount.toLocaleString()} total)
                </>
              )}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-3 text-xs"
                disabled={!hasPrev || logsQuery.isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-3 text-xs"
                disabled={!hasNext || logsQuery.isLoading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* ── Detail Dialog ──────────────────────────────────────────────── */}
      <DetailDialog entryId={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  )
}
