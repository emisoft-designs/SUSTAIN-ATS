'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Building2, Globe, MapPin, Plus, Pencil, Trash2, Search,
  Loader2, X, CheckCircle, Users, ExternalLink, ChevronLeft, ChevronRight,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  useInterviewerCompanies,
  useCreateInterviewerCompany,
  useUpdateInterviewerCompany,
  useDeleteInterviewerCompany,
} from '@/hooks'
import type { InterviewerCompany, InterviewerCompanyWritePayload } from '@/types/interview.types'

// ── Blank form ─────────────────────────────────────────────────────────────────
const BLANK: InterviewerCompanyWritePayload = {
  name: '', location: '', website: '', description: '', industry: '', company_size: '', logo_url: '',
}

// ── Form modal ─────────────────────────────────────────────────────────────────
interface CompanyFormProps {
  open: boolean
  initial?: InterviewerCompany | null
  onClose: () => void
}

function CompanyFormModal({ open, initial, onClose }: CompanyFormProps) {
  const isEdit = !!initial
  const createMutation = useCreateInterviewerCompany()
  const updateMutation = useUpdateInterviewerCompany()

  const [form, setForm] = useState<InterviewerCompanyWritePayload>(
    initial ? {
      name:         initial.name,
      location:     initial.location,
      website:      initial.website      ?? '',
      description:  initial.description  ?? '',
      industry:     initial.industry     ?? '',
      company_size: initial.company_size ?? '',
      logo_url:     initial.logo_url     ?? '',
    } : BLANK
  )

  function set<K extends keyof InterviewerCompanyWritePayload>(k: K, v: string) {
    setForm(p => ({ ...p, [k]: v }))
  }

  const saving = createMutation.isPending || updateMutation.isPending

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim() || !form.location.trim()) {
      toast.error('Name and location are required.')
      return
    }
    const payload: InterviewerCompanyWritePayload = {
      name:         form.name.trim(),
      location:     form.location.trim(),
      website:      form.website?.trim()      || undefined,
      description:  form.description?.trim()  || undefined,
      industry:     form.industry?.trim()      || undefined,
      company_size: form.company_size?.trim()  || undefined,
      logo_url:     form.logo_url?.trim()      || undefined,
    }
    if (isEdit && initial) {
      updateMutation.mutate(
        { id: initial.id, data: payload },
        {
          onSuccess: () => { toast.success('Company updated'); onClose() },
          onError:   () => toast.error('Failed to update company'),
        }
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => { toast.success('Company created'); onClose() },
        onError:   () => toast.error('Failed to create company'),
      })
    }
  }

  const field = (label: string, key: keyof InterviewerCompanyWritePayload, placeholder: string, required = false) => (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}{required && <span className="text-destructive ml-0.5">*</span>}
      </Label>
      <Input
        value={form[key] as string}
        onChange={e => set(key, e.target.value)}
        placeholder={placeholder}
        disabled={saving}
      />
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Company' : 'New Interviewer Company'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {field('Company Name', 'name', 'e.g. InterviewPro Ltd.', true)}
          {field('Location', 'location', 'e.g. Lagos, Nigeria', true)}
          <div className="grid grid-cols-2 gap-3">
            {field('Industry', 'industry', 'e.g. Staffing & Recruiting')}
            {field('Company Size', 'company_size', 'e.g. 11-50')}
          </div>
          {field('Website', 'website', 'https://example.com')}
          {field('Logo URL', 'logo_url', 'https://cdn.example.com/logo.png')}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Description</Label>
            <textarea
              value={form.description ?? ''}
              onChange={e => set('description', e.target.value)}
              placeholder="Brief description of the company…"
              disabled={saving}
              rows={3}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="sm" disabled={saving}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" size="sm" className="gradient-brand text-white" disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle className="w-4 h-4 mr-2" />}
              {isEdit ? 'Save Changes' : 'Create Company'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ── Company card ───────────────────────────────────────────────────────────────
interface CompanyCardProps {
  company: InterviewerCompany
  onEdit: (c: InterviewerCompany) => void
  onDelete: (c: InterviewerCompany) => void
}

function CompanyCard({ company: c, onEdit, onDelete }: CompanyCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      layout
    >
      <Card className="hover:shadow-md transition-shadow">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {c.logo_url ? (
                <img
                  src={c.logo_url}
                  alt={c.name}
                  className="w-10 h-10 rounded-lg object-cover border flex-shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-violet-100 flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-5 h-5 text-violet-600" />
                </div>
              )}
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{c.name}</p>
                <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                  <MapPin className="w-3 h-3 flex-shrink-0" />
                  {c.location}
                </div>
              </div>
            </div>
            <div className="flex gap-1 shrink-0">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(c)}>
                <Pencil className="w-3.5 h-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => onDelete(c)}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {c.industry && (
              <Badge variant="secondary" className="text-xs">{c.industry}</Badge>
            )}
            {c.company_size && (
              <Badge variant="outline" className="text-xs">{c.company_size} employees</Badge>
            )}
            <Badge variant="outline" className="text-xs gap-1">
              <Users className="w-3 h-3" />{c.interviewer_count} interviewer{c.interviewer_count !== 1 ? 's' : ''}
            </Badge>
          </div>

          {c.description && (
            <p className="mt-2 text-xs text-muted-foreground line-clamp-2">{c.description}</p>
          )}

          {c.website && (
            <a
              href={c.website}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex items-center gap-1 text-xs text-primary hover:underline w-fit"
            >
              <Globe className="w-3 h-3" />
              {c.website.replace(/^https?:\/\//, '')}
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ── Main page component ────────────────────────────────────────────────────────
export default function AdminInterviewerCompaniesPage() {
  const [search,      setSearch]      = useState('')
  const [page,        setPage]        = useState(1)
  const [formOpen,    setFormOpen]    = useState(false)
  const [editTarget,  setEditTarget]  = useState<InterviewerCompany | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<InterviewerCompany | null>(null)

  const params = { page, ...(search ? { search } : {}) }
  const { data, isLoading } = useInterviewerCompanies(params)
  const deleteMutation = useDeleteInterviewerCompany()

  const companies: InterviewerCompany[] = (data as any)?.results ?? []
  const total: number  = (data as any)?.count ?? 0
  const pageSize = 12
  const totalPages = Math.ceil(total / pageSize)

  function openCreate() { setEditTarget(null); setFormOpen(true) }
  function openEdit(c: InterviewerCompany) { setEditTarget(c); setFormOpen(true) }

  function handleDelete() {
    if (!deleteTarget) return
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => { toast.success('Company deleted'); setDeleteTarget(null) },
      onError:   () => toast.error('Failed to delete company'),
    })
  }

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-6xl mx-auto w-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
            Interviewer Companies
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage consulting and staffing firms linked to interviewer profiles
          </p>
        </div>
        <Button className="gradient-brand text-white gap-2 shrink-0" onClick={openCreate}>
          <Plus className="w-4 h-4" />
          New Company
        </Button>
      </motion.div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search companies…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1) }}
          className="pl-9"
        />
        {search && (
          <button
            onClick={() => { setSearch(''); setPage(1) }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Stats */}
      {!isLoading && (
        <p className="text-sm text-muted-foreground">
          {total} compan{total !== 1 ? 'ies' : 'y'} registered
        </p>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center">
            <Building2 className="w-7 h-7 text-muted-foreground" />
          </div>
          <p className="font-medium text-muted-foreground">
            {search ? 'No companies match your search' : 'No companies yet'}
          </p>
          {!search && (
            <Button variant="outline" size="sm" onClick={openCreate}>
              <Plus className="w-4 h-4 mr-2" />Add First Company
            </Button>
          )}
        </div>
      ) : (
        <AnimatePresence mode="popLayout">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {companies.map(c => (
              <CompanyCard
                key={c.id}
                company={c}
                onEdit={openEdit}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
        </AnimatePresence>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Create / Edit modal */}
      {formOpen && (
        <CompanyFormModal
          open={formOpen}
          initial={editTarget}
          onClose={() => setFormOpen(false)}
        />
      )}

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={v => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{deleteTarget?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the company record. Interviewer profiles linked to
              this company will be unlinked. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              Delete Company
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}
