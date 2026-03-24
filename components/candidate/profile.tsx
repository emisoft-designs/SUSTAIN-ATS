// client/components/candidate/profile.tsx

'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useQueryClient } from '@tanstack/react-query'
import {
  Edit, Save, Download, Sparkles, Plus, Trash2, Pencil,
  Briefcase, GraduationCap, Award, Globe, GithubIcon, LinkedinIcon,
  Phone, MapPin, FileText, CheckCircle2, Loader2, TwitterIcon,
  Folder, Languages, Camera, CalendarIcon, X, Upload, Eye, RotateCcw,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  useMyProfile, useUpdateMyProfile, useAuth,
  useCreateSkill, useUpdateSkill, useDeleteSkill,
  useCreateExperience, useUpdateExperience, useDeleteExperience,
  useCreateEducation, useUpdateEducation, useDeleteEducation,
  useCreateProject, useUpdateProject, useDeleteProject,
  useCreateCertification, useUpdateCertification, useDeleteCertification,
  useCandidateLanguages, useCreateLanguage, useUpdateLanguage, useDeleteLanguage,
  useUploadResume, useUploadCoverLetter, useDeleteResume, useDeleteCoverLetter,
  useCVProcessingSocket, useGenerateBio,
} from '@/hooks'
import { QUERY_KEYS } from '@/constants'
import { toast } from 'sonner'
import type {
  WorkExperience, Education, CandidateSkill, Project, Certification, CandidateLanguage,
} from '@/types'

// ── Types ─────────────────────────────────────────────────────────────────────
type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert'
type Proficiency = 'native' | 'fluent' | 'advanced' | 'intermediate' | 'basic'

// ── Constants ─────────────────────────────────────────────────────────────────
const SKILL_LEVELS: SkillLevel[] = ['beginner', 'intermediate', 'advanced', 'expert']
const PROFICIENCY_LEVELS: Proficiency[] = ['native', 'fluent', 'advanced', 'intermediate', 'basic']
const QUICK_SKILLS = ['React', 'TypeScript', 'Python', 'Node.js', 'AWS', 'Docker', 'PostgreSQL', 'Figma', 'Go', 'Rust']

const MONTHS = [
  { value: '01', label: 'January' }, { value: '02', label: 'February' },
  { value: '03', label: 'March' },   { value: '04', label: 'April' },
  { value: '05', label: 'May' },     { value: '06', label: 'June' },
  { value: '07', label: 'July' },    { value: '08', label: 'August' },
  { value: '09', label: 'September' },{ value: '10', label: 'October' },
  { value: '11', label: 'November' }, { value: '12', label: 'December' },
]

// ── MonthYearPicker ───────────────────────────────────────────────────────────
// value / onChange use "YYYY-MM-DD" (ISO date, day always 01) for backend compat
function MonthYearPicker({
  value, onChange, disabled = false, placeholder = 'Pick date',
}: {
  value: string; onChange: (v: string) => void; disabled?: boolean; placeholder?: string
}) {
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 1950 + 6 }, (_, i) => currentYear + 5 - i)
  const yearPart  = value ? value.slice(0, 4) : ''
  const monthPart = value ? value.slice(5, 7) : ''
  const monthLabel = MONTHS.find(m => m.value === monthPart)?.label

  const handleMonth = (m: string) => onChange(`${yearPart || currentYear}-${m}-01`)
  const handleYear  = (y: string) => onChange(`${y}-${monthPart || '01'}-01`)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" disabled={disabled}
          className="w-full justify-start text-left font-normal h-9 text-sm">
          <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground shrink-0" />
          {value && monthLabel && yearPart
            ? <span>{monthLabel} {yearPart}</span>
            : <span className="text-muted-foreground">{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 space-y-2" align="start">
        <Select value={monthPart} onValueChange={handleMonth}>
          <SelectTrigger className="h-9"><SelectValue placeholder="Month" /></SelectTrigger>
          <SelectContent>{MONTHS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={yearPart} onValueChange={handleYear}>
          <SelectTrigger className="h-9"><SelectValue placeholder="Year" /></SelectTrigger>
          <SelectContent className="max-h-48">
            {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
      </PopoverContent>
    </Popover>
  )
}

// ── YearSelect ────────────────────────────────────────────────────────────────
function YearSelect({
  value, onChange, placeholder = 'Select year', disabled = false,
}: { value?: number; onChange: (v: number) => void; placeholder?: string; disabled?: boolean }) {
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 1950 + 6 }, (_, i) => currentYear + 5 - i)
  return (
    <Select value={value ? String(value) : ''} onValueChange={v => onChange(parseInt(v))} disabled={disabled}>
      <SelectTrigger className="h-9"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent className="max-h-48">
        {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

// ── Skeleton ──────────────────────────────────────────────────────────────────
function ProfileSkeleton() {
  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-5xl mx-auto w-full pb-12">
      <div className="flex items-center justify-between">
        <div className="space-y-2"><Skeleton className="h-8 w-32" /><Skeleton className="h-4 w-52" /></div>
        <div className="flex gap-2"><Skeleton className="h-9 w-28 rounded-md" /><Skeleton className="h-9 w-36 rounded-md" /></div>
      </div>
      <Skeleton className="h-16 w-full rounded-xl" />
      <Skeleton className="h-1.5 w-full rounded-full" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-5">
          <Skeleton className="h-72 rounded-xl" /><Skeleton className="h-36 rounded-xl" /><Skeleton className="h-44 rounded-xl" />
        </div>
        <div className="lg:col-span-2 space-y-5">
          <Skeleton className="h-28 rounded-xl" /><Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" /><Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" /><Skeleton className="h-28 rounded-xl" />
        </div>
      </div>
    </main>
  )
}

// ── Shared empty state ────────────────────────────────────────────────────────
function EmptyState({ text }: { text: string }) {
  return <p className="text-sm text-muted-foreground italic">{text}</p>
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function CandidateProfilePage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const { data: profile, isLoading } = useMyProfile()
  const updateProfile = useUpdateMyProfile()

  // Sub-resource hooks
  const createSkill  = useCreateSkill()
  const updateSkill  = useUpdateSkill()
  const deleteSkill  = useDeleteSkill()
  const createExp    = useCreateExperience()
  const updateExp    = useUpdateExperience()
  const deleteExp    = useDeleteExperience()
  const createEdu    = useCreateEducation()
  const updateEdu    = useUpdateEducation()
  const deleteEdu    = useDeleteEducation()
  const createProj   = useCreateProject()
  const updateProj   = useUpdateProject()
  const deleteProj   = useDeleteProject()
  const createCert   = useCreateCertification()
  const updateCert   = useUpdateCertification()
  const deleteCert   = useDeleteCertification()
  const { data: langsData } = useCandidateLanguages()
  const createLang   = useCreateLanguage()
  const updateLang   = useUpdateLanguage()
  const deleteLang   = useDeleteLanguage()

  // Document upload / CV processing hooks
  const uploadResume      = useUploadResume()
  const uploadCoverLetter = useUploadCoverLetter()
  const deleteResumeMut   = useDeleteResume()
  const deleteCLMut       = useDeleteCoverLetter()
  const { state: cvState, startListening: startCVSocket, reset: resetCV } = useCVProcessingSocket()
  const [resumeUploadPct, setResumeUploadPct] = useState(0)
  const [clUploadPct,     setClUploadPct]     = useState(0)
  const generateBio = useGenerateBio()

  const [isEditing, setIsEditing] = useState(false)

  // ── Main profile form data ──────────────────────────────────────────────────
  const [formData, setFormData] = useState({
    headline: '', bio: '', phone: '', location: '',
    website: '', github: '', linkedin: '', twitter: '',
    additional_statements: '',
  })

  useEffect(() => {
    if (profile && !isEditing) {
      setFormData({
        headline:   profile.headline ?? '',
        bio:        profile.bio ?? '',
        phone:      profile.phone ?? '',
        location:   profile.location ?? '',
        website:    profile.website ?? '',
        github:     profile.github ?? '',
        linkedin:   profile.linkedin ?? '',
        twitter:    profile.twitter ?? '',
        additional_statements: (profile as any).additional_statements ?? '',
      })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile])

  const handleField = (field: string, value: string) =>
    setFormData(p => ({ ...p, [field]: value }))

  // ── Modal states ───────────────────────────────────────────────────────────
  const [skillModal, setSkillModal]   = useState(false)
  const [editSkillId, setEditSkillId] = useState<string | null>(null)
  const [editSkillDraft, setEditSkillDraft] = useState({ level: 'intermediate' as SkillLevel, years_experience: 0 })
  const [expModal, setExpModal]       = useState<'add' | string | false>(false)
  const [eduModal, setEduModal]       = useState<'add' | string | false>(false)
  const [projModal, setProjModal]     = useState<'add' | string | false>(false)
  const [certModal, setCertModal]     = useState<'add' | string | false>(false)
  const [langModal, setLangModal]     = useState<'add' | string | false>(false)

  // ── New item drafts ────────────────────────────────────────────────────────
  const blankExp  = () => ({ title: '', company: '', location: '', start_date: '', end_date: null as string | null, current: false, description: '' })
  const blankEdu  = () => ({ school: '', degree: '', field_of_study: '', start_year: undefined as number|undefined, end_year: undefined as number|undefined, description: '' })
  const blankProj = () => ({ name: '', link: '', description: '' })
  const blankCert = () => ({ name: '', issuer: '', year: undefined as number|undefined })
  const blankLang = () => ({ language: '', proficiency: 'intermediate' as Proficiency })

  const [newSkill, setNewSkill] = useState({ skill_name: '', level: 'intermediate' as SkillLevel, years_experience: 0 })
  const [expDraft, setExpDraft]   = useState(blankExp())
  const [eduDraft, setEduDraft]   = useState(blankEdu())
  const [projDraft, setProjDraft] = useState(blankProj())
  const [certDraft, setCertDraft] = useState(blankCert())
  const [langDraft, setLangDraft] = useState(blankLang())

  const cvInputRef  = useRef<HTMLInputElement>(null)
  const clInputRef  = useRef<HTMLInputElement>(null)

  // ── Helpers ────────────────────────────────────────────────────────────────
  const invalidateProfile = () =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.candidates.myProfile() })

  const experiences:   WorkExperience[]     = (profile?.experiences   ?? []) as WorkExperience[]
  const educations:    Education[]          = (profile?.education      ?? []) as Education[]
  const projects:      Project[]            = (profile?.projects       ?? []) as Project[]
  const certifications: Certification[]     = (profile?.certifications ?? []) as Certification[]
  const languages:     CandidateLanguage[]  = ((langsData as any)?.results ?? langsData ?? []) as CandidateLanguage[]
  const skills:        CandidateSkill[]     = (profile?.skills         ?? []) as CandidateSkill[]

  // Find draft for edit modals
  const editingExp  = typeof expModal  === 'string' ? experiences.find(x => x.id === expModal)  : undefined
  const editingEdu  = typeof eduModal  === 'string' ? educations.find(x => x.id === eduModal)   : undefined
  const editingProj = typeof projModal === 'string' ? projects.find(x => x.id === projModal)    : undefined
  const editingCert = typeof certModal === 'string' ? certifications.find(x => x.id === certModal) : undefined
  const editingLang = typeof langModal === 'string' ? languages.find(x => x.id === langModal)   : undefined

  useEffect(() => { if (editingExp)  setExpDraft({ title: editingExp.title, company: editingExp.company, location: editingExp.location ?? '', start_date: editingExp.start_date ?? '', end_date: editingExp.end_date ?? null, current: editingExp.current ?? false, description: editingExp.description ?? '' }) }, [editingExp?.id])
  useEffect(() => { if (editingEdu)  setEduDraft({ school: editingEdu.school, degree: editingEdu.degree, field_of_study: editingEdu.field_of_study ?? '', start_year: editingEdu.start_year, end_year: editingEdu.end_year ?? undefined, description: (editingEdu as any).description ?? '' }) }, [editingEdu?.id])
  useEffect(() => { if (editingProj) setProjDraft({ name: editingProj.name, link: editingProj.link ?? '', description: editingProj.description ?? '' }) }, [editingProj?.id])
  useEffect(() => { if (editingCert) setCertDraft({ name: editingCert.name, issuer: editingCert.issuer ?? '', year: editingCert.year ?? undefined }) }, [editingCert?.id])
  useEffect(() => { if (editingLang) setLangDraft({ language: editingLang.language, proficiency: editingLang.proficiency as Proficiency }) }, [editingLang?.id])

  // ── Save Profile ──────────────────────────────────────────────────────────
  const handleSave = () => {
    updateProfile.mutate(formData as any, {
      onSuccess: async () => {
        setIsEditing(false)
        // Revalidate cache before showing success so the displayed data is fresh.
        await invalidateProfile()
        toast.success('Profile saved successfully')
      },
      onError: () => toast.error('Failed to save profile'),
    })
  }

  const handleCancel = () => {
    setIsEditing(false)
    if (profile) {
      setFormData({
        headline:   profile.headline ?? '',
        bio:        profile.bio ?? '',
        phone:      profile.phone ?? '',
        location:   profile.location ?? '',
        website:    profile.website ?? '',
        github:     profile.github ?? '',
        linkedin:   profile.linkedin ?? '',
        twitter:    profile.twitter ?? '',
        additional_statements: (profile as any).additional_statements ?? '',
      })
    }
  }

  // ── Skill handlers ────────────────────────────────────────────────────────
  const handleAddSkill = () => {
    if (!newSkill.skill_name.trim()) return
    createSkill.mutate(newSkill, {
      onSuccess: () => {
        invalidateProfile()
        setSkillModal(false)
        setNewSkill({ skill_name: '', level: 'intermediate', years_experience: 0 })
        toast.success(`Skill "${newSkill.skill_name}" added`)
      },
      onError: () => toast.error('Failed to add skill'),
    })
  }

  const handleDeleteSkill = (skill: CandidateSkill) => {
    const name = skill.skill?.name ?? (skill as any).skill_name ?? 'Skill'
    deleteSkill.mutate(skill.id, {
      onSuccess: () => { invalidateProfile(); toast.success(`"${name}" removed`) },
      onError:   () => toast.error('Failed to remove skill'),
    })
  }

  const handleOpenEditSkill = (skill: CandidateSkill) => {
    setEditSkillId(skill.id)
    setEditSkillDraft({ level: skill.level, years_experience: skill.years_experience })
  }

  const handleUpdateSkill = () => {
    if (!editSkillId) return
    updateSkill.mutate({ id: editSkillId, data: editSkillDraft }, {
      onSuccess: () => {
        invalidateProfile()
        setEditSkillId(null)
        toast.success('Skill updated')
      },
      onError: () => toast.error('Failed to update skill'),
    })
  }

  // ── Experience handlers ───────────────────────────────────────────────────
  const handleSaveExp = () => {
    if (!expDraft.title || !expDraft.company) return
    if (!expDraft.start_date) { toast.error('Please select a start date'); return }
    const payload = { ...expDraft, end_date: expDraft.end_date || null }
    if (expModal === 'add') {
      createExp.mutate(payload as any, {
        onSuccess: () => {
          invalidateProfile()
          setExpModal(false)
          setExpDraft(blankExp())
          toast.success('Experience added')
        },
        onError: () => toast.error('Failed to add experience'),
      })
    } else if (typeof expModal === 'string') {
      updateExp.mutate({ id: expModal, data: payload as any }, {
        onSuccess: () => {
          invalidateProfile()
          setExpModal(false)
          toast.success('Experience updated')
        },
        onError: () => toast.error('Failed to update experience'),
      })
    }
  }

  const handleDeleteExp = (exp: WorkExperience) => {
    deleteExp.mutate(exp.id, {
      onSuccess: () => { invalidateProfile(); toast.success(`"${exp.title}" removed`) },
      onError:   () => toast.error('Failed to delete experience'),
    })
  }

  // ── Education handlers ────────────────────────────────────────────────────
  const handleSaveEdu = () => {
    if (!eduDraft.school || !eduDraft.degree) return
    if (eduModal === 'add') {
      createEdu.mutate(eduDraft as any, {
        onSuccess: () => {
          invalidateProfile()
          setEduModal(false)
          setEduDraft(blankEdu())
          toast.success('Education added')
        },
        onError: () => toast.error('Failed to add education'),
      })
    } else if (typeof eduModal === 'string') {
      updateEdu.mutate({ id: eduModal, data: eduDraft as any }, {
        onSuccess: () => {
          invalidateProfile()
          setEduModal(false)
          toast.success('Education updated')
        },
        onError: () => toast.error('Failed to update education'),
      })
    }
  }

  const handleDeleteEdu = (edu: Education) => {
    deleteEdu.mutate(edu.id, {
      onSuccess: () => { invalidateProfile(); toast.success(`"${edu.degree}" removed`) },
      onError:   () => toast.error('Failed to delete education'),
    })
  }

  // ── Project handlers ──────────────────────────────────────────────────────
  const handleSaveProj = () => {
    if (!projDraft.name) return
    if (projModal === 'add') {
      createProj.mutate(projDraft as any, {
        onSuccess: () => {
          invalidateProfile()
          setProjModal(false)
          setProjDraft(blankProj())
          toast.success('Project added')
        },
        onError: () => toast.error('Failed to add project'),
      })
    } else if (typeof projModal === 'string') {
      updateProj.mutate({ id: projModal, data: projDraft as any }, {
        onSuccess: () => {
          invalidateProfile()
          setProjModal(false)
          toast.success('Project updated')
        },
        onError: () => toast.error('Failed to update project'),
      })
    }
  }

  const handleDeleteProj = (proj: Project) => {
    deleteProj.mutate(proj.id, {
      onSuccess: () => { invalidateProfile(); toast.success(`"${proj.name}" removed`) },
      onError:   () => toast.error('Failed to delete project'),
    })
  }

  // ── Certification handlers ─────────────────────────────────────────────────
  const handleSaveCert = () => {
    if (!certDraft.name) return
    if (certModal === 'add') {
      createCert.mutate(certDraft as any, {
        onSuccess: () => {
          invalidateProfile()
          setCertModal(false)
          setCertDraft(blankCert())
          toast.success('Certification added')
        },
        onError: () => toast.error('Failed to add certification'),
      })
    } else if (typeof certModal === 'string') {
      updateCert.mutate({ id: certModal, data: certDraft as any }, {
        onSuccess: () => {
          invalidateProfile()
          setCertModal(false)
          toast.success('Certification updated')
        },
        onError: () => toast.error('Failed to update certification'),
      })
    }
  }

  const handleDeleteCert = (cert: Certification) => {
    deleteCert.mutate(cert.id, {
      onSuccess: () => { invalidateProfile(); toast.success(`"${cert.name}" removed`) },
      onError:   () => toast.error('Failed to delete certification'),
    })
  }

  // ── Language handlers ─────────────────────────────────────────────────────
  const handleSaveLang = () => {
    if (!langDraft.language) return
    if (langModal === 'add') {
      createLang.mutate(langDraft as any, {
        onSuccess: () => {
          invalidateProfile()
          setLangModal(false)
          setLangDraft(blankLang())
          toast.success(`"${langDraft.language}" added`)
        },
        onError: () => toast.error('Failed to add language'),
      })
    } else if (typeof langModal === 'string') {
      updateLang.mutate({ id: langModal, data: langDraft as any }, {
        onSuccess: () => {
          invalidateProfile()
          setLangModal(false)
          toast.success(`"${langDraft.language}" updated`)
        },
        onError: () => toast.error('Failed to update language'),
      })
    }
  }

  const handleDeleteLang = (lang: CandidateLanguage) => {
    deleteLang.mutate(lang.id, {
      onSuccess: () => { invalidateProfile(); toast.success(`"${lang.language}" removed`) },
      onError:   () => toast.error('Failed to delete language'),
    })
  }

  // ── Document upload handlers ──────────────────────────────────────────────
  const handleResumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setResumeUploadPct(0)
    resetCV()
    uploadResume.mutate(
      { file, onProgress: (pct: number) => setResumeUploadPct(pct) },
      {
        onSuccess: () => {
          setResumeUploadPct(100)
          // Refresh profile to show new resume_url before the AI pipeline completes.
          invalidateProfile()
          toast.success('CV uploaded — analyzing with AI…')
          startCVSocket()
        },
        onError: () => {
          setResumeUploadPct(0)
          toast.error('Upload failed. Please try again.')
        },
      }
    )
    e.target.value = ''
  }

  const handleCLChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setClUploadPct(0)
    uploadCoverLetter.mutate(
      { file, onProgress: (pct: number) => setClUploadPct(pct) },
      {
        onSuccess: () => {
          setClUploadPct(100)
          toast.success('Cover letter uploaded')
        },
        onError: () => {
          setClUploadPct(0)
          toast.error('Upload failed. Please try again.')
        },
      }
    )
    e.target.value = ''
  }

  const handleDeleteResume = () => {
    deleteResumeMut.mutate(undefined, {
      onSuccess: () => {
        setResumeUploadPct(0)
        resetCV()
        invalidateProfile()
        toast.success('CV removed')
      },
      onError: () => toast.error('Failed to remove CV'),
    })
  }

  const handleDeleteCL = () => {
    deleteCLMut.mutate(undefined, {
      onSuccess: () => { setClUploadPct(0); invalidateProfile(); toast.success('Cover letter removed') },
      onError:   () => toast.error('Failed to remove cover letter'),
    })
  }

  // ── Completion ────────────────────────────────────────────────────────────
  const completionPct = profile ? [
    !!profile.bio, !!profile.headline,
    skills.length > 0, experiences.length > 0,
    educations.length > 0, !!profile.resume_url,
  ].filter(Boolean).length * Math.round(100 / 6) : 0

  // ── Format date for display ────────────────────────────────────────────────
  const formatDate = (d?: string | null) => {
    if (!d) return ''
    const [y, m] = d.split('-')
    return `${MONTHS.find(mo => mo.value === m)?.label ?? m} ${y}`
  }

  if (isLoading) return <ProfileSkeleton />



  return (
    <>
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-5xl mx-auto w-full pb-12">

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>My Profile</h1>
          <p className="text-muted-foreground text-sm mt-1">ATS-optimized candidate profile</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {isEditing ? (
            <>
              <Button variant="outline" onClick={handleCancel} className="gap-2" disabled={updateProfile.isPending}>
                <X className="w-4 h-4" />Cancel
              </Button>
              <Button onClick={handleSave} disabled={updateProfile.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
                {updateProfile.isPending
                  ? <><Loader2 className="w-4 h-4 animate-spin" />Saving...</>
                  : <><Save className="w-4 h-4" />Save Profile</>}
              </Button>
            </>
          ) : (
            <Button variant="outline" className="gap-2" onClick={() => setIsEditing(true)}>
              <Edit className="w-4 h-4" />Edit Profile
            </Button>
          )}
          <Button variant="outline" className="gap-2" onClick={() => {
            if (completionPct < 40) {
              toast.info(`Profile ${completionPct}% complete — reach 40% to generate your ATS CV.`)
            } else if (profile?.resume_url) {
              window.open(profile.resume_url, '_blank')
            } else {
              toast.info('Upload your CV first to use the ATS generator.')
            }
          }}>
            <Download className="w-4 h-4" />Download ATS CV
          </Button>
        </div>
      </motion.div>

      {/* AI ATS Banner */}
      <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-[hsl(198,89%,48%)]/5">
        <CardContent className="py-4 flex items-center gap-3">
          <div className="p-2 rounded-full bg-primary/10"><Sparkles className="w-5 h-5 text-primary" /></div>
          <div className="flex-1">
            <p className="text-sm font-semibold">AI ATS CV Generator Active</p>
            <p className="text-xs text-muted-foreground">Your profile is automatically harmonized with your uploaded CV for 100% ATS compliance.</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-2xl font-bold text-primary" style={{ fontFamily: 'Syne, sans-serif' }}>{completionPct}%</p>
            <p className="text-xs text-muted-foreground">Complete</p>
          </div>
        </CardContent>
      </Card>
      <Progress value={completionPct} className="h-1.5" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Left Column ───────────────────────────────────────────────────── */}
        <div className="space-y-5">

          {/* Personal Details */}
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Personal Details</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              {/* Avatar */}
              <div className="flex flex-col items-center gap-3">
                <div className="relative">
                  <Avatar className="h-24 w-24 ring-4 ring-background shadow-lg">
                    <AvatarImage src={profile?.avatar_url ?? (user as any)?.avatar_url} />
                    <AvatarFallback className="gradient-brand text-white text-2xl font-bold">
                      {user?.first_name?.[0]}{user?.last_name?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  {isEditing && (
                    <button className="absolute -bottom-1 -right-1 w-7 h-7 bg-primary rounded-full flex items-center justify-center shadow-md hover:bg-primary/90 transition-colors">
                      <Camera className="w-3.5 h-3.5 text-primary-foreground" />
                    </button>
                  )}
                </div>
                <div className="text-center w-full">
                  <h2 className="font-bold text-base" style={{ fontFamily: 'Syne, sans-serif' }}>
                    {user?.full_name ?? user?.email}
                  </h2>
                  <Input
                    placeholder="e.g. Senior Software Engineer"
                    className="h-7 text-sm text-center mt-1"
                    value={formData.headline}
                    onChange={e => handleField('headline', e.target.value)}
                    disabled={!isEditing}
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                {([
                  { key: 'phone',    icon: Phone,    placeholder: '+1 555 000 0000' },
                  { key: 'location', icon: MapPin,   placeholder: 'City, Country' },
                  { key: 'website',  icon: Globe,    placeholder: 'https://yoursite.com' },
                  { key: 'github',   icon: GithubIcon,   placeholder: 'github.com/username' },
                  { key: 'linkedin', icon: LinkedinIcon, placeholder: 'linkedin.com/in/name' },
                  { key: 'twitter',  icon: TwitterIcon,  placeholder: '@handle' },
                ] as const).map(({ key, icon: Icon, placeholder }) => (
                  <div key={key} className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
                    <Input
                      placeholder={placeholder}
                      className="h-7 text-sm flex-1"
                      value={(formData as any)[key]}
                      onChange={e => handleField(key, e.target.value)}
                      disabled={!isEditing}
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Languages */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Languages className="w-4 h-4" />Languages
              </CardTitle>
              {isEditing && (
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-primary"
                  onClick={() => { setLangDraft(blankLang()); setLangModal('add') }}>
                  <Plus className="w-3 h-3" />Add
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {languages.length === 0 && <EmptyState text="No languages added yet" />}
              {languages.map(lang => (
                <div key={lang.id} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Languages className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="text-sm font-medium capitalize">{lang.language}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="text-xs capitalize">{lang.proficiency}</Badge>
                    {isEditing && (
                      <>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground"
                          onClick={() => { setLangModal(lang.id) }}>
                          <Pencil className="w-3 h-3" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive"
                          onClick={() => handleDeleteLang(lang)}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Application Documents */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Application Documents</CardTitle>
              <CardDescription className="text-xs">Upload for AI harmonization</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">

              {/* ── CV / Resume ── */}
              <input type="file" accept=".pdf,.doc,.docx" className="hidden"
                ref={cvInputRef} onChange={handleResumeChange} />
              <div className="border rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="text-xs font-medium">CV / Resume</span>
                  </div>
                  {profile?.resume_url && !uploadResume.isPending && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  )}
                </div>

                {/* Upload progress bar */}
                {uploadResume.isPending && (
                  <div className="space-y-1">
                    <Progress value={resumeUploadPct} className="h-1.5" />
                    <p className="text-[10px] text-muted-foreground text-right">{resumeUploadPct}%</p>
                  </div>
                )}

                {/* CV processing pipeline status */}
                {cvState.step !== 'idle' && cvState.step !== 'complete' && cvState.step !== 'error' && (
                  <div className="rounded-lg bg-primary/5 border border-primary/20 p-2 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Loader2 className="w-3 h-3 animate-spin text-primary shrink-0" />
                      <span className="text-[10px] font-medium text-primary capitalize">{cvState.step}</span>
                    </div>
                    <Progress value={cvState.progress} className="h-1" />
                    <p className="text-[10px] text-muted-foreground">{cvState.message}</p>
                  </div>
                )}
                {cvState.step === 'complete' && (
                  <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400">{cvState.message}</span>
                  </div>
                )}
                {cvState.step === 'error' && (
                  <p className="text-[10px] text-destructive">{cvState.message}</p>
                )}

                {/* Uploaded state */}
                {profile?.resume_url && !uploadResume.isPending ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <a href={profile.resume_url} target="_blank" rel="noopener noreferrer">
                      <Button size="sm" variant="outline" className="h-6 text-[10px] gap-1 px-2">
                        <Eye className="w-2.5 h-2.5" />View
                      </Button>
                    </a>
                    {/* Download the LLM-harmonized CV if available, otherwise the uploaded one */}
                    <a href={profile.harmonized_cv_url || profile.resume_url} download>
                      <Button size="sm" variant="outline" className="h-6 text-[10px] gap-1 px-2">
                        <Download className="w-2.5 h-2.5" />{profile.harmonized_cv_url ? 'Download CV' : 'Download'}
                      </Button>
                    </a>
                    <Button size="sm" variant="outline" className="h-6 text-[10px] gap-1 px-2"
                      onClick={() => cvInputRef.current?.click()}
                      disabled={uploadResume.isPending}>
                      <RotateCcw className="w-2.5 h-2.5" />Replace
                    </Button>
                    <Button size="sm" variant="ghost" className="h-6 text-[10px] gap-1 px-2 text-destructive hover:text-destructive"
                      onClick={handleDeleteResume}
                      disabled={deleteResumeMut.isPending}>
                      {deleteResumeMut.isPending
                        ? <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        : <Trash2 className="w-2.5 h-2.5" />}
                      Remove
                    </Button>
                  </div>
                ) : !uploadResume.isPending ? (
                  <button
                    className="w-full border-2 border-dashed border-border rounded-lg py-3 flex flex-col items-center gap-1 hover:border-primary/40 hover:bg-primary/5 transition-all cursor-pointer"
                    onClick={() => cvInputRef.current?.click()}>
                    <Upload className="w-4 h-4 text-muted-foreground" />
                    <span className="text-[10px] text-muted-foreground">PDF or DOCX · max 10 MB</span>
                  </button>
                ) : null}
              </div>

              {/* ── Cover Letter ── */}
              <input type="file" accept=".pdf,.doc,.docx" className="hidden"
                ref={clInputRef} onChange={handleCLChange} />
              <div className="border rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="text-xs font-medium">Cover Letter</span>
                  </div>
                  {profile?.cover_letter_url && !uploadCoverLetter.isPending && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  )}
                </div>

                {/* Upload progress bar */}
                {uploadCoverLetter.isPending && (
                  <div className="space-y-1">
                    <Progress value={clUploadPct} className="h-1.5" />
                    <p className="text-[10px] text-muted-foreground text-right">{clUploadPct}%</p>
                  </div>
                )}

                {/* Uploaded state */}
                {profile?.cover_letter_url && !uploadCoverLetter.isPending ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <a href={profile.cover_letter_url} target="_blank" rel="noopener noreferrer">
                      <Button size="sm" variant="outline" className="h-6 text-[10px] gap-1 px-2">
                        <Eye className="w-2.5 h-2.5" />View
                      </Button>
                    </a>
                    <a href={profile.cover_letter_url} download>
                      <Button size="sm" variant="outline" className="h-6 text-[10px] gap-1 px-2">
                        <Download className="w-2.5 h-2.5" />Download
                      </Button>
                    </a>
                    <Button size="sm" variant="outline" className="h-6 text-[10px] gap-1 px-2"
                      onClick={() => clInputRef.current?.click()}
                      disabled={uploadCoverLetter.isPending}>
                      <RotateCcw className="w-2.5 h-2.5" />Replace
                    </Button>
                    <Button size="sm" variant="ghost" className="h-6 text-[10px] gap-1 px-2 text-destructive hover:text-destructive"
                      onClick={handleDeleteCL}
                      disabled={deleteCLMut.isPending}>
                      {deleteCLMut.isPending
                        ? <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        : <Trash2 className="w-2.5 h-2.5" />}
                      Remove
                    </Button>
                  </div>
                ) : !uploadCoverLetter.isPending ? (
                  <button
                    className="w-full border-2 border-dashed border-border rounded-lg py-3 flex flex-col items-center gap-1 hover:border-primary/40 hover:bg-primary/5 transition-all cursor-pointer"
                    onClick={() => clInputRef.current?.click()}>
                    <Upload className="w-4 h-4 text-muted-foreground" />
                    <span className="text-[10px] text-muted-foreground">PDF or DOCX · max 10 MB</span>
                  </button>
                ) : null}
              </div>

            </CardContent>
          </Card>
        </div>

        {/* ── Right Column ──────────────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Professional Summary */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">Professional Summary</CardTitle>
              <Button
                size="sm" variant="outline"
                className="h-7 gap-1.5 text-xs text-primary border-primary/30 hover:bg-primary/5"
                disabled={generateBio.isPending}
                onClick={() => {
                  if (!isEditing) setIsEditing(true)
                  generateBio.mutate(undefined, {
                    onSuccess: (resp) => {
                      if (resp?.data?.bio) handleField('bio', resp.data.bio)
                      toast.success('Professional summary generated!')
                    },
                    onError: (err: any) => toast.error(
                      err?.message || 'Failed to generate summary. Please try again.'
                    ),
                  })
                }}
              >
                {generateBio.isPending
                  ? <><Loader2 className="w-3 h-3 animate-spin" />Generating…</>
                  : <><Sparkles className="w-3 h-3" />Generate with AI</>}
              </Button>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Write a compelling professional summary..."
                className="min-h-[100px]"
                value={formData.bio}
                onChange={e => handleField('bio', e.target.value)}
                disabled={!isEditing}
              />
            </CardContent>
          </Card>

          {/* Skills */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">Skills</CardTitle>
              {isEditing && (
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-primary"
                  onClick={() => { setNewSkill({ skill_name: '', level: 'intermediate', years_experience: 0 }); setSkillModal(true) }}>
                  <Plus className="w-3 h-3" />Add Skill
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {skills.length === 0 && <EmptyState text="No skills added yet" />}
                {skills.map((s: CandidateSkill) => (
                  <Badge key={s.id} variant="secondary" className="gap-1 text-xs">
                    {s.skill?.name ?? (s as any).skill_name ?? 'Skill'}
                    <span className="text-muted-foreground/70 capitalize ml-0.5">· {s.level}</span>
                    {isEditing && (
                      <>
                        <button onClick={() => handleOpenEditSkill(s)}
                          className="ml-1 hover:text-primary transition-colors">
                          <Pencil className="w-2.5 h-2.5" />
                        </button>
                        <button onClick={() => handleDeleteSkill(s)}
                          className="hover:text-destructive transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Work Experience */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Briefcase className="w-4 h-4" />Work Experience
              </CardTitle>
              {isEditing && (
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-primary"
                  onClick={() => { setExpDraft(blankExp()); setExpModal('add') }}>
                  <Plus className="w-3 h-3" />Add
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-6">
              {experiences.length === 0 && <EmptyState text="No work experience added yet." />}
              {experiences.map((exp: WorkExperience) => (
                <div key={exp.id} className="relative pl-5 border-l-2 border-border">
                  <div className="absolute -left-1.5 top-1 w-3 h-3 rounded-full bg-primary" />
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-semibold text-sm">{exp.title}</h4>
                      <p className="text-xs text-muted-foreground">{exp.company}{exp.location ? ` · ${exp.location}` : ''}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(exp.start_date)} — {exp.current ? 'Present' : formatDate(exp.end_date)}
                      </p>
                    </div>
                    {isEditing && (
                      <div className="flex gap-1 shrink-0">
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground"
                          onClick={() => { setExpModal(exp.id) }}><Pencil className="w-3 h-3" /></Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive"
                          onClick={() => handleDeleteExp(exp)}><Trash2 className="w-3 h-3" /></Button>
                      </div>
                    )}
                  </div>
                  {exp.description && (
                    <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{exp.description}</p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Education */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <GraduationCap className="w-4 h-4" />Education
              </CardTitle>
              {isEditing && (
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-primary"
                  onClick={() => { setEduDraft(blankEdu()); setEduModal('add') }}>
                  <Plus className="w-3 h-3" />Add
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {educations.length === 0 && <EmptyState text="No education added yet." />}
              {educations.map((edu: Education) => (
                <div key={edu.id} className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-muted shrink-0">
                    <GraduationCap className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-sm">{edu.degree}</h4>
                    <p className="text-xs text-muted-foreground">
                      {edu.school}{edu.field_of_study ? ` · ${edu.field_of_study}` : ''} · {edu.start_year} — {edu.end_year ?? 'Present'}
                    </p>
                  </div>
                  {isEditing && (
                    <div className="flex gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground"
                        onClick={() => setEduModal(edu.id)}><Pencil className="w-3 h-3" /></Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive"
                        onClick={() => handleDeleteEdu(edu)}><Trash2 className="w-3 h-3" /></Button>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Portfolio Projects */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Folder className="w-4 h-4" />Portfolio Projects
              </CardTitle>
              {isEditing && (
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-primary"
                  onClick={() => { setProjDraft(blankProj()); setProjModal('add') }}>
                  <Plus className="w-3 h-3" />Add
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {projects.length === 0 && <EmptyState text="No projects added yet." />}
              {projects.map((proj: Project) => (
                <div key={proj.id} className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/30 transition-colors">
                  <div className="p-1.5 rounded bg-muted shrink-0 mt-0.5">
                    <Folder className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-sm">{proj.name}</h4>
                    {proj.link && (
                      <a href={proj.link} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline truncate block">{proj.link}</a>
                    )}
                    {proj.description && (
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{proj.description}</p>
                    )}
                  </div>
                  {isEditing && (
                    <div className="flex gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground"
                        onClick={() => setProjModal(proj.id)}><Pencil className="w-3 h-3" /></Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive"
                        onClick={() => handleDeleteProj(proj)}><Trash2 className="w-3 h-3" /></Button>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Certifications */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="w-4 h-4" />Certifications
              </CardTitle>
              {isEditing && (
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-primary"
                  onClick={() => { setCertDraft(blankCert()); setCertModal('add') }}>
                  <Plus className="w-3 h-3" />Add
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {certifications.length === 0 && <EmptyState text="No certifications added yet." />}
              {certifications.map((cert: Certification) => (
                <div key={cert.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <Award className="w-5 h-5 text-amber-500 shrink-0" />
                    <div>
                      <p className="text-sm font-medium">{cert.name}</p>
                      <p className="text-xs text-muted-foreground">{cert.issuer}{cert.year ? ` · ${cert.year}` : ''}</p>
                    </div>
                  </div>
                  {isEditing && (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground"
                        onClick={() => setCertModal(cert.id)}><Pencil className="w-3.5 h-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                        onClick={() => handleDeleteCert(cert)}><Trash2 className="w-3.5 h-3.5" /></Button>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Additional Statements */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Additional Statements</CardTitle>
              <CardDescription className="text-xs">Optional cover letter snippets or extra information</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Any additional information you'd like to share with recruiters..."
                className="min-h-[120px]"
                value={formData.additional_statements}
                onChange={e => handleField('additional_statements', e.target.value)}
                disabled={!isEditing}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </main>

    {/* ═══════════════════════════════ MODALS ════════════════════════════════ */}

    {/* ── Add Skill ──────────────────────────────────────────────────────── */}
    <Dialog open={skillModal} onOpenChange={setSkillModal}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Add Skill</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Skill Name *</Label>
            <Input value={newSkill.skill_name}
              onChange={e => setNewSkill(p => ({ ...p, skill_name: e.target.value }))}
              placeholder="e.g. React, Python, Figma" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Proficiency</Label>
              <Select value={newSkill.level} onValueChange={v => setNewSkill(p => ({ ...p, level: v as SkillLevel }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SKILL_LEVELS.map(l => <SelectItem key={l} value={l} className="capitalize">{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Years Exp.</Label>
              <Input type="number" min={0} max={40} value={newSkill.years_experience}
                onChange={e => setNewSkill(p => ({ ...p, years_experience: parseInt(e.target.value) || 0 }))} />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_SKILLS.map(s => (
              <Badge key={s} variant="outline"
                className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors text-xs"
                onClick={() => setNewSkill(p => ({ ...p, skill_name: s }))}>
                {s}
              </Badge>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setSkillModal(false)}>Cancel</Button>
          <Button onClick={handleAddSkill} disabled={createSkill.isPending} className="gradient-brand text-white">
            {createSkill.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Add Skill'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* ── Edit Skill ─────────────────────────────────────────────────────── */}
    <Dialog open={!!editSkillId} onOpenChange={open => !open && setEditSkillId(null)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Edit Skill</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Proficiency</Label>
              <Select value={editSkillDraft.level} onValueChange={v => setEditSkillDraft(p => ({ ...p, level: v as SkillLevel }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SKILL_LEVELS.map(l => <SelectItem key={l} value={l} className="capitalize">{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Years Exp.</Label>
              <Input type="number" min={0} max={40} value={editSkillDraft.years_experience}
                onChange={e => setEditSkillDraft(p => ({ ...p, years_experience: parseInt(e.target.value) || 0 }))} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setEditSkillId(null)}>Cancel</Button>
          <Button onClick={handleUpdateSkill} disabled={updateSkill.isPending} className="gradient-brand text-white">
            {updateSkill.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* ── Experience Dialog (Add / Edit) ─────────────────────────────────── */}
    <Dialog open={!!expModal} onOpenChange={open => !open && setExpModal(false)}>
      <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{expModal === 'add' ? 'Add Work Experience' : 'Edit Work Experience'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label>Job Title *</Label>
            <Input value={expDraft.title}
              onChange={e => setExpDraft(p => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Senior Engineer" />
          </div>
          <div className="space-y-1.5">
            <Label>Company *</Label>
            <Input value={expDraft.company}
              onChange={e => setExpDraft(p => ({ ...p, company: e.target.value }))}
              placeholder="e.g. TechCorp" />
          </div>
          <div className="space-y-1.5">
            <Label>Location</Label>
            <Input value={expDraft.location}
              onChange={e => setExpDraft(p => ({ ...p, location: e.target.value }))}
              placeholder="e.g. Berlin or Remote" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Start Date</Label>
              <MonthYearPicker value={expDraft.start_date}
                onChange={v => setExpDraft(p => ({ ...p, start_date: v }))}
                placeholder="Start date" />
            </div>
            <div className="space-y-1.5">
              <Label>End Date</Label>
              <MonthYearPicker value={expDraft.end_date ?? ''}
                onChange={v => setExpDraft(p => ({ ...p, end_date: v || null }))}
                disabled={expDraft.current}
                placeholder="End date" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="exp-current" checked={expDraft.current}
              onCheckedChange={v => setExpDraft(p => ({ ...p, current: !!v, end_date: v ? null : p.end_date }))} />
            <Label htmlFor="exp-current" className="cursor-pointer font-normal">Currently working here</Label>
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea value={expDraft.description}
              onChange={e => setExpDraft(p => ({ ...p, description: e.target.value }))}
              className="min-h-[80px]" placeholder="Key responsibilities and achievements..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setExpModal(false)}>Cancel</Button>
          <Button onClick={handleSaveExp}
            disabled={createExp.isPending || updateExp.isPending}
            className="gradient-brand text-white">
            {(createExp.isPending || updateExp.isPending)
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : expModal === 'add' ? 'Add' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* ── Education Dialog (Add / Edit) ──────────────────────────────────── */}
    <Dialog open={!!eduModal} onOpenChange={open => !open && setEduModal(false)}>
      <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{eduModal === 'add' ? 'Add Education' : 'Edit Education'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label>Degree / Certificate *</Label>
            <Input value={eduDraft.degree}
              onChange={e => setEduDraft(p => ({ ...p, degree: e.target.value }))}
              placeholder="e.g. B.Sc. Computer Science" />
          </div>
          <div className="space-y-1.5">
            <Label>School / Institution *</Label>
            <Input value={eduDraft.school}
              onChange={e => setEduDraft(p => ({ ...p, school: e.target.value }))}
              placeholder="e.g. University of Lagos" />
          </div>
          <div className="space-y-1.5">
            <Label>Field of Study</Label>
            <Input value={eduDraft.field_of_study}
              onChange={e => setEduDraft(p => ({ ...p, field_of_study: e.target.value }))}
              placeholder="e.g. Software Engineering" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Start Year</Label>
              <YearSelect value={eduDraft.start_year}
                onChange={v => setEduDraft(p => ({ ...p, start_year: v }))}
                placeholder="Start year" />
            </div>
            <div className="space-y-1.5">
              <Label>End Year</Label>
              <YearSelect value={eduDraft.end_year}
                onChange={v => setEduDraft(p => ({ ...p, end_year: v }))}
                placeholder="End year" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea value={eduDraft.description}
              onChange={e => setEduDraft(p => ({ ...p, description: e.target.value }))}
              className="min-h-[60px]" placeholder="Additional details..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setEduModal(false)}>Cancel</Button>
          <Button onClick={handleSaveEdu}
            disabled={createEdu.isPending || updateEdu.isPending}
            className="gradient-brand text-white">
            {(createEdu.isPending || updateEdu.isPending)
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : eduModal === 'add' ? 'Add' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* ── Project Dialog (Add / Edit) ────────────────────────────────────── */}
    <Dialog open={!!projModal} onOpenChange={open => !open && setProjModal(false)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{projModal === 'add' ? 'Add Project' : 'Edit Project'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label>Project Name *</Label>
            <Input value={projDraft.name}
              onChange={e => setProjDraft(p => ({ ...p, name: e.target.value }))}
              placeholder="e.g. E-commerce Platform" />
          </div>
          <div className="space-y-1.5">
            <Label>Link / URL</Label>
            <Input value={projDraft.link}
              onChange={e => setProjDraft(p => ({ ...p, link: e.target.value }))}
              placeholder="https://github.com/..." />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea value={projDraft.description}
              onChange={e => setProjDraft(p => ({ ...p, description: e.target.value }))}
              className="min-h-[80px]" placeholder="Describe the project..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setProjModal(false)}>Cancel</Button>
          <Button onClick={handleSaveProj}
            disabled={createProj.isPending || updateProj.isPending}
            className="gradient-brand text-white">
            {(createProj.isPending || updateProj.isPending)
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : projModal === 'add' ? 'Add' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* ── Certification Dialog (Add / Edit) ─────────────────────────────── */}
    <Dialog open={!!certModal} onOpenChange={open => !open && setCertModal(false)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{certModal === 'add' ? 'Add Certification' : 'Edit Certification'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label>Certification Name *</Label>
            <Input value={certDraft.name}
              onChange={e => setCertDraft(p => ({ ...p, name: e.target.value }))}
              placeholder="e.g. AWS Certified Solutions Architect" />
          </div>
          <div className="space-y-1.5">
            <Label>Issuing Organization</Label>
            <Input value={certDraft.issuer}
              onChange={e => setCertDraft(p => ({ ...p, issuer: e.target.value }))}
              placeholder="e.g. Amazon Web Services" />
          </div>
          <div className="space-y-1.5">
            <Label>Year</Label>
            <YearSelect value={certDraft.year}
              onChange={v => setCertDraft(p => ({ ...p, year: v }))}
              placeholder="Select year" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setCertModal(false)}>Cancel</Button>
          <Button onClick={handleSaveCert}
            disabled={createCert.isPending || updateCert.isPending}
            className="gradient-brand text-white">
            {(createCert.isPending || updateCert.isPending)
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : certModal === 'add' ? 'Add' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* ── Language Dialog (Add / Edit) ──────────────────────────────────── */}
    <Dialog open={!!langModal} onOpenChange={open => !open && setLangModal(false)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{langModal === 'add' ? 'Add Language' : 'Edit Language'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label>Language *</Label>
            <Input value={langDraft.language}
              onChange={e => setLangDraft(p => ({ ...p, language: e.target.value }))}
              placeholder="e.g. English, French, German"
              disabled={langModal !== 'add'} />
          </div>
          <div className="space-y-1.5">
            <Label>Proficiency Level</Label>
            <Select value={langDraft.proficiency}
              onValueChange={v => setLangDraft(p => ({ ...p, proficiency: v as Proficiency }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PROFICIENCY_LEVELS.map(l => (
                  <SelectItem key={l} value={l} className="capitalize">{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setLangModal(false)}>Cancel</Button>
          <Button onClick={handleSaveLang}
            disabled={createLang.isPending || updateLang.isPending}
            className="gradient-brand text-white">
            {(createLang.isPending || updateLang.isPending)
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : langModal === 'add' ? 'Add' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  )
}
