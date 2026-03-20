'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  User, Building2, Phone, Linkedin, Edit, Save, X,
  Loader2, Camera, Briefcase, Globe,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { useAuth, useMyRecruiterProfile, useUpdateMyRecruiterProfile } from '@/hooks'
import { toast } from 'sonner'
import type { RecruiterProfile } from '@/types/recruiter.types'

// ── Tag input ─────────────────────────────────────────────────────────────────
function TagInput({
  label,
  value,
  onChange,
  disabled,
  placeholder,
}: {
  label: string
  value: string[]
  onChange: (tags: string[]) => void
  disabled: boolean
  placeholder?: string
}) {
  const [input, setInput] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  function addTag() {
    const trimmed = input.trim()
    if (trimmed && !value.includes(trimmed)) onChange([...value, trimmed])
    setInput('')
  }

  function removeTag(tag: string) {
    onChange(value.filter(t => t !== tag))
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag() }
    if (e.key === 'Backspace' && !input && value.length) onChange(value.slice(0, -1))
  }

  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</Label>
      <div
        className={`min-h-10 flex flex-wrap gap-1.5 p-2 rounded-md border bg-background transition-colors ${
          disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-text'
        }`}
        onClick={() => !disabled && inputRef.current?.focus()}
      >
        {value.map(tag => (
          <Badge key={tag} variant="secondary" className="gap-1 pr-1 text-xs">
            {tag}
            {!disabled && (
              <button
                type="button"
                onClick={e => { e.stopPropagation(); removeTag(tag) }}
                className="ml-0.5 hover:text-destructive transition-colors"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            )}
          </Badge>
        ))}
        {!disabled && (
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={addTag}
            placeholder={value.length === 0 ? (placeholder ?? 'Type and press Enter…') : ''}
            className="flex-1 min-w-24 text-sm outline-none bg-transparent placeholder:text-muted-foreground"
          />
        )}
      </div>
    </div>
  )
}

// ── Skeleton ──────────────────────────────────────────────────────────────────
function ProfileSkeleton() {
  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-4 w-52" />
        </div>
        <Skeleton className="h-9 w-28 rounded-md" />
      </div>
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </main>
  )
}

// ── Form state ────────────────────────────────────────────────────────────────
type FormState = {
  job_title: string
  department: string
  bio: string
  phone: string
  linkedin: string
  specializations: string[]
}

function toForm(profile: RecruiterProfile): FormState {
  return {
    job_title:       profile.job_title       ?? '',
    department:      profile.department      ?? '',
    bio:             profile.bio             ?? '',
    phone:           profile.phone           ?? '',
    linkedin:        profile.linkedin        ?? '',
    specializations: profile.specializations ?? [],
  }
}

// ── Main component ────────────────────────────────────────────────────────────
export default function RecruiterProfilePage() {
  const { user } = useAuth()
  const { data: profile, isLoading, error } = useMyRecruiterProfile()
  const updateProfile = useUpdateMyRecruiterProfile()

  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData]   = useState<FormState | null>(null)

  useEffect(() => {
    if (profile && !isEditing) setFormData(toForm(profile as RecruiterProfile))
  }, [profile, isEditing])

  useEffect(() => {
    if (error) toast.error('Failed to load profile')
  }, [error])

  function handleEdit() { setIsEditing(true) }

  function handleCancel() {
    if (profile) setFormData(toForm(profile as RecruiterProfile))
    setIsEditing(false)
  }

  function handleSave() {
    if (!formData) return
    updateProfile.mutate(formData, {
      onSuccess: () => {
        toast.success('Profile updated successfully')
        setIsEditing(false)
      },
      onError: () => toast.error('Failed to update profile'),
    })
  }

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setFormData(prev => prev ? { ...prev, [key]: value } : prev)
  }

  if (isLoading) return <ProfileSkeleton />

  if (!profile || !formData) return (
    <main className="p-4 md:p-6 max-w-4xl mx-auto w-full">
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
        <User className="w-12 h-12 text-muted-foreground/30" />
        <p className="font-medium text-muted-foreground">Profile not found</p>
        <p className="text-sm text-muted-foreground">Your recruiter profile hasn't been set up yet.</p>
      </div>
    </main>
  )

  const p        = profile as RecruiterProfile
  const fullName = `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim() || 'Recruiter'
  const initials = fullName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const company  = p.company

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto w-full">

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-start justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>My Profile</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage your recruiter profile and contact details</p>
        </div>

        <div className="flex gap-2 shrink-0">
          {isEditing ? (
            <>
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={handleCancel}
                disabled={updateProfile.isPending}
              >
                <X className="w-4 h-4" />Cancel
              </Button>
              <Button
                size="sm"
                className="gap-1 gradient-brand text-white"
                onClick={handleSave}
                disabled={updateProfile.isPending}
              >
                {updateProfile.isPending
                  ? <><Loader2 className="w-4 h-4 animate-spin" />Saving…</>
                  : <><Save className="w-4 h-4" />Save Changes</>
                }
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" className="gap-1" onClick={handleEdit}>
              <Edit className="w-4 h-4" />Edit Profile
            </Button>
          )}
        </div>
      </motion.div>

      {/* Profile Hero */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
              {/* Avatar */}
              <div className="relative shrink-0">
                <Avatar className="h-20 w-20 ring-4 ring-background shadow-md">
                  <AvatarImage src={p.avatar} />
                  <AvatarFallback className="bg-primary/10 text-primary font-bold text-2xl">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                {isEditing && (
                  <button className="absolute -bottom-1 -right-1 w-7 h-7 bg-primary rounded-full flex items-center justify-center shadow-md hover:bg-primary/90 transition-colors">
                    <Camera className="w-3.5 h-3.5 text-primary-foreground" />
                  </button>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 text-center sm:text-left">
                <h2 className="text-xl font-bold">{fullName}</h2>
                <p className="text-muted-foreground text-sm mt-0.5">{user?.email}</p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
                  {formData.job_title && (
                    <Badge variant="secondary" className="gap-1">
                      <Briefcase className="w-3 h-3" />{formData.job_title}
                    </Badge>
                  )}
                  {company?.name && (
                    <Badge variant="outline" className="gap-1">
                      <Building2 className="w-3 h-3" />{company.name}
                    </Badge>
                  )}
                  {p.is_hiring_admin && (
                    <Badge className="bg-amber-100 text-amber-700 border-amber-200 border text-xs">
                      Hiring Admin
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Company Info (read-only) */}
      {company && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.13 }}>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="w-4 h-4 text-primary" />Company
              </CardTitle>
              <CardDescription>Your organization details</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Company Name</p>
                  <p className="text-sm font-medium">{company.name}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Industry</p>
                  <p className="text-sm font-medium capitalize">{company.industry ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Location</p>
                  <p className="text-sm font-medium">{company.location ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Company Size</p>
                  <p className="text-sm font-medium">{company.company_size ?? '—'}</p>
                </div>
                {company.website && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-muted-foreground mb-1">Website</p>
                    <a
                      href={company.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline inline-flex items-center gap-1"
                    >
                      <Globe className="w-3.5 h-3.5" />{company.website}
                    </a>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Profile Details */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="w-4 h-4 text-primary" />Profile Details
            </CardTitle>
            <CardDescription>Your professional info visible to candidates and teams</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">

            {/* Read-only account fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">First Name</Label>
                <Input value={user?.first_name ?? ''} disabled className="bg-muted/50" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Last Name</Label>
                <Input value={user?.last_name ?? ''} disabled className="bg-muted/50" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Email</Label>
                <Input value={user?.email ?? ''} disabled className="bg-muted/50" />
              </div>
            </div>

            <Separator />

            {/* Bio */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Bio</Label>
              <Textarea
                value={formData.bio}
                onChange={e => set('bio', e.target.value)}
                disabled={!isEditing}
                placeholder="Tell candidates and colleagues about your background and expertise…"
                className="min-h-24 resize-none"
              />
            </div>

            {/* Editable fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Job Title</Label>
                <div className="relative">
                  <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={formData.job_title}
                    onChange={e => set('job_title', e.target.value)}
                    disabled={!isEditing}
                    placeholder="e.g. Senior Technical Recruiter"
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Department</Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={formData.department}
                    onChange={e => set('department', e.target.value)}
                    disabled={!isEditing}
                    placeholder="e.g. Human Resources"
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Phone</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="tel"
                    value={formData.phone}
                    onChange={e => set('phone', e.target.value)}
                    disabled={!isEditing}
                    placeholder="+1 (555) 000-0000"
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">LinkedIn URL</Label>
                <div className="relative">
                  <Linkedin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={formData.linkedin}
                    onChange={e => set('linkedin', e.target.value)}
                    disabled={!isEditing}
                    placeholder="https://linkedin.com/in/username"
                    className="pl-9"
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Specializations */}
            <TagInput
              label="Specializations"
              value={formData.specializations}
              onChange={tags => set('specializations', tags)}
              disabled={!isEditing}
              placeholder="e.g. Technical Recruiting, Executive Search, Campus Hiring…"
            />

          </CardContent>
        </Card>
      </motion.div>

      {/* LinkedIn quick-link (read mode only) */}
      {!isEditing && formData.linkedin && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.22 }}>
          <Button asChild variant="outline" size="sm" className="gap-2 w-fit">
            <a href={formData.linkedin} target="_blank" rel="noopener noreferrer">
              <Linkedin className="w-4 h-4 text-blue-600" />
              View LinkedIn Profile
            </a>
          </Button>
        </motion.div>
      )}

    </main>
  )
}
