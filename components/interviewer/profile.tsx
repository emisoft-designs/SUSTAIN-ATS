'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  User, Mail, Building2, Briefcase, Star, Calendar, Edit2, Save, X,
  Plus, Linkedin, Clock, CheckCircle2, Award, ToggleLeft, ToggleRight,
  Globe, MapPin,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useMyInterviewerProfile, useUpdateMyInterviewerProfile, useInterviewerCompanies } from '@/hooks'
import type { InterviewerProfile, InterviewerProfileUpdatePayload } from '@/services/interviewer.service'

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
    if (trimmed && !value.includes(trimmed)) {
      onChange([...value, trimmed])
    }
    setInput('')
  }

  function removeTag(tag: string) {
    onChange(value.filter(t => t !== tag))
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addTag()
    }
    if (e.key === 'Backspace' && !input && value.length) {
      onChange(value.slice(0, -1))
    }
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

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatTile({
  label, value, icon: Icon, color,
}: {
  label: string; value: string | number; icon: React.ElementType; color: string
}) {
  return (
    <div className="flex items-center gap-3 p-4 rounded-xl border bg-muted/30">
      <div className={`p-2 rounded-lg ${color}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <p className="text-xl font-bold leading-tight">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  )
}

// ── Skeleton ──────────────────────────────────────────────────────────────────
function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Skeleton className="h-20 w-20 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-36" />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[1,2,3,4].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  )
}

// ── Form state ────────────────────────────────────────────────────────────────
type FormState = Required<InterviewerProfileUpdatePayload>

function toForm(profile: InterviewerProfile): FormState {
  return {
    department:             profile.department ?? '',
    expertise_areas:        profile.expertise_areas ?? [],
    specialisations:        profile.specialisations ?? [],
    years_of_experience:    profile.years_of_experience ?? 0,
    max_interviews_per_week: profile.max_interviews_per_week ?? 5,
    is_available:           profile.is_available ?? true,
    bio:                    profile.bio ?? '',
    linkedin:               profile.linkedin ?? '',
    company:                profile.company ?? ''
  }
}

// ── Main component ────────────────────────────────────────────────────────────
export default function InterviewerProfilePage() {
  const { data: profile, isLoading, error } = useMyInterviewerProfile()
  const updateMutation = useUpdateMyInterviewerProfile()
  const { data: companiesData } = useInterviewerCompanies()

  const [isEditing, setIsEditing]   = useState(false)
  const [formData, setFormData]     = useState<FormState | null>(null)

  // Sync form when profile loads (and not in edit mode)
  useEffect(() => {
    if (profile && !isEditing) {
      setFormData(toForm(profile as InterviewerProfile))
    }
  }, [profile, isEditing])

  useEffect(() => {
    if (error) toast.error('Failed to load profile')
  }, [error])

  function handleEdit() { setIsEditing(true) }

  function handleCancel() {
    if (profile) setFormData(toForm(profile as InterviewerProfile))
    setIsEditing(false)
  }

  function handleSave() {
    if (!formData) return
    updateMutation.mutate(formData, {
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

  if (isLoading) return (
    <main className="p-4 md:p-6 max-w-4xl mx-auto w-full">
      <ProfileSkeleton />
    </main>
  )

  if (!profile || !formData) return (
    <main className="p-4 md:p-6 max-w-4xl mx-auto w-full">
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
        <User className="w-12 h-12 text-muted-foreground/30" />
        <p className="font-medium text-muted-foreground">Profile not found</p>
        <p className="text-sm text-muted-foreground">Your interviewer profile hasn't been set up yet.</p>
      </div>
    </main>
  )

  const p = profile as InterviewerProfile
  const initials = (p.user_name ?? '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const avgScore = p.avg_score_given ?? 0
  const scoreColor = avgScore >= 7 ? 'text-emerald-600' : avgScore >= 5 ? 'text-amber-600' : 'text-red-500'

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto w-full">

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-start justify-between gap-4"
      >
        {/* Avatar + name */}
        <div className="flex items-center gap-4">
          <Avatar className="h-20 w-20 border-4 border-background shadow-md">
            <AvatarFallback className="text-xl font-bold bg-primary/10 text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
              {p.user_name}
            </h1>
            <div className="flex items-center gap-2 text-muted-foreground text-sm mt-0.5">
              <Mail className="w-3.5 h-3.5" />
              {p.user_email}
            </div>
            {p.department && (
              <div className="flex items-center gap-2 text-muted-foreground text-sm mt-0.5">
                <Building2 className="w-3.5 h-3.5" />
                {p.department}
              </div>
            )}
            {p.company && (
              <div className="flex items-center gap-2 text-muted-foreground text-sm mt-0.5">
                <Globe className="w-3.5 h-3.5 text-violet-500" />
                <span className="text-violet-700 dark:text-violet-400 font-medium">{p.company.name}</span>
                {p.company.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3" />{p.company.location}
                  </span>
                )}
              </div>
            )}
            <div className="mt-2">
              {formData.is_available ? (
                <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 border text-xs gap-1">
                  <CheckCircle2 className="w-3 h-3" />Available
                </Badge>
              ) : (
                <Badge variant="outline" className="text-muted-foreground text-xs gap-1">
                  <X className="w-3 h-3" />Unavailable
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 shrink-0">
          {isEditing ? (
            <>
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={handleCancel}
                disabled={updateMutation.isPending}
              >
                <X className="w-4 h-4" />Cancel
              </Button>
              <Button
                size="sm"
                className="gap-1 gradient-brand text-white"
                onClick={handleSave}
                disabled={updateMutation.isPending}
              >
                <Save className="w-4 h-4" />
                {updateMutation.isPending ? 'Saving…' : 'Save Changes'}
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" className="gap-1" onClick={handleEdit}>
              <Edit2 className="w-4 h-4" />Edit Profile
            </Button>
          )}
        </div>
      </motion.div>

      {/* Stats row */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <StatTile
          label="Interviews Conducted"
          value={p.total_interviews_conducted ?? 0}
          icon={Calendar}
          color="bg-blue-100 text-blue-600"
        />
        <StatTile
          label="Avg Score Given"
          value={avgScore > 0 ? `${avgScore.toFixed(1)}/10` : '—'}
          icon={Star}
          color="bg-amber-100 text-amber-600"
        />
        <StatTile
          label="Years of Experience"
          value={formData.years_of_experience}
          icon={Briefcase}
          color="bg-violet-100 text-violet-600"
        />
        <StatTile
          label="Max / Week"
          value={`${formData.max_interviews_per_week} interviews`}
          icon={Clock}
          color="bg-emerald-100 text-emerald-600"
        />
      </motion.div>

      {/* Score progress (only if scored before) */}
      {avgScore > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Average Score Given</span>
                <span className={`text-sm font-bold ${scoreColor}`}>{avgScore.toFixed(1)}/10</span>
              </div>
              <Progress value={avgScore * 10} className="h-2" />
              <p className="text-xs text-muted-foreground mt-1">
                Based on {p.total_interviews_conducted} interview{p.total_interviews_conducted !== 1 ? 's' : ''} conducted
              </p>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Profile details */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12 }}
      >
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="w-4 h-4" />Profile Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">

            {/* Bio */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Bio</Label>
              <Textarea
                value={formData.bio}
                onChange={e => set('bio', e.target.value)}
                disabled={!isEditing}
                placeholder="Tell candidates and colleagues about your background…"
                className="min-h-24 resize-none"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {/* Department */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Department</Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={formData.department}
                    onChange={e => set('department', e.target.value)}
                    disabled={!isEditing}
                    placeholder="e.g. Engineering"
                    className="pl-9"
                  />
                </div>
              </div>

              {/* LinkedIn */}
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

              {/* Years of Experience */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Years of Experience</Label>
                <Input
                  type="number"
                  min={0}
                  max={50}
                  value={formData.years_of_experience}
                  onChange={e => set('years_of_experience', Number(e.target.value))}
                  disabled={!isEditing}
                />
              </div>

              {/* Max interviews/week */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Max Interviews / Week</Label>
                <Input
                  type="number"
                  min={1}
                  max={40}
                  value={formData.max_interviews_per_week}
                  onChange={e => set('max_interviews_per_week', Number(e.target.value))}
                  disabled={!isEditing}
                />
              </div>
            </div>

            {/* Company link (editing) */}
            {isEditing && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Consulting Company
                </Label>
                <Select
                  value={(formData as any).company ?? 'none'}
                  onValueChange={v => set('company' as any, v === 'none' ? null : v)}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="None (internal interviewer)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None — internal interviewer</SelectItem>
                    {((companiesData as any)?.results ?? []).map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} — {c.location}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Link your profile to a consulting/staffing firm
                </p>
              </div>
            )}

            <Separator />

            {/* Expertise Areas */}
            <TagInput
              label="Expertise Areas"
              value={formData.expertise_areas}
              onChange={tags => set('expertise_areas', tags)}
              disabled={!isEditing}
              placeholder="e.g. React, System Design, Leadership…"
            />

            {/* Specialisations */}
            <TagInput
              label="Specialisations"
              value={formData.specialisations}
              onChange={tags => set('specialisations', tags)}
              disabled={!isEditing}
              placeholder="e.g. Frontend, Data Engineering, Product…"
            />

            <Separator />

            {/* Availability toggle */}
            <div className="flex items-center justify-between py-1">
              <div>
                <p className="text-sm font-medium">Available for Interviews</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Toggle off to pause new interview assignments
                </p>
              </div>
              <div className="flex items-center gap-2">
                {isEditing ? (
                  <Switch
                    checked={formData.is_available}
                    onCheckedChange={v => set('is_available', v)}
                  />
                ) : (
                  formData.is_available
                    ? <ToggleRight className="w-8 h-8 text-emerald-600" />
                    : <ToggleLeft className="w-8 h-8 text-muted-foreground" />
                )}
              </div>
            </div>

          </CardContent>
        </Card>
      </motion.div>

      {/* Expertise & Specialisation display (read-only chips when not editing) */}
      {!isEditing && (formData.expertise_areas.length > 0 || formData.specialisations.length > 0) && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
        >
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="w-4 h-4" />Skills & Specialisations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {formData.expertise_areas.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Expertise</p>
                  <div className="flex flex-wrap gap-1.5">
                    {formData.expertise_areas.map(tag => (
                      <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                    ))}
                  </div>
                </div>
              )}
              {formData.specialisations.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Specialisations</p>
                  <div className="flex flex-wrap gap-1.5">
                    {formData.specialisations.map(tag => (
                      <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* LinkedIn quick-link */}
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
