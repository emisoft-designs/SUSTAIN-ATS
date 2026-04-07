'use client'

import { useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { Loader2, Plus, Edit } from 'lucide-react'
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from '@/components/ui/sheet'
import {
  Field, FieldLabel, FieldDescription, FieldError, FieldGroup,
} from '@/components/ui/field'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { useCreateJob, useUpdateJob } from '@/hooks/use-jobs'
import type { JobPost } from '@/types/jobs.types'
import type { JobCreatePayload } from '@/services/jobs.service'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const JOB_TYPES  = ['full_time', 'part_time', 'contract', 'temporary', 'internship'] as const
const EXP_LEVELS = ['entry', 'mid', 'senior', 'lead', 'executive']                   as const
const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NGN', 'GHS', 'ZAR']         as const

// ─────────────────────────────────────────────────────────────────────────────
// Schema
// ─────────────────────────────────────────────────────────────────────────────

const jobSchema = z.object({
  title:            z.string().min(2, 'Job title must be at least 2 characters'),
  company_name:     z.string().min(1, 'Company name is required'),
  department:       z.string().min(1, 'Department is required'),
  location:         z.string().min(2, 'Location is required'),
  job_type:         z.enum(JOB_TYPES),
  experience_level: z.enum(EXP_LEVELS),
  remote:           z.boolean().default(false),
  salary_min:       z.string().optional(),
  salary_max:       z.string().optional(),
  currency:         z.string().default('EUR'),
  deadline:         z.string().optional(),
  description:      z.string().min(20, 'Description must be at least 20 characters'),
  responsibilities: z.string().optional(),
  requirements:     z.string().min(10, 'Requirements must be at least 10 characters'),
  required_skills:  z.string().optional(),
  benefits:         z.string().optional(),
})

type JobFormValues = z.infer<typeof jobSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface CreateJobSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  /**
   * Raw JobPost from the API — used when editing an existing post.
   * The form only accepts `JobPost` (never `UIJobPost`) because it reads raw
   * field names: `required_skills`, not `skills_required`.
   */
  initialData?: JobPost | null
  isEditing?: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const splitLines = (text: string): string[] =>
  text.split('\n').map((s) => s.trim()).filter(Boolean)

const arrayToText = (arr: string[] | null | undefined): string =>
  Array.isArray(arr) ? arr.join('\n') : ''

const DEFAULT_VALUES: JobFormValues = {
  title:            '',
  company_name:     '',
  department:       '',
  location:         '',
  job_type:         'full_time',
  experience_level: 'mid',
  remote:           false,
  salary_min:       '',
  salary_max:       '',
  currency:         'EUR',
  deadline:         '',
  description:      '',
  responsibilities: '',
  requirements:     '',
  required_skills:  '',
  benefits:         '',
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function CreateJobSheet({
  open,
  onOpenChange,
  onSuccess,
  initialData,
  isEditing = false,
}: CreateJobSheetProps) {
  const createJob = useCreateJob()
  const updateJob = useUpdateJob()
  const isPending = createJob.isPending || updateJob.isPending

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<JobFormValues>({
    resolver: zodResolver(jobSchema) as any,
    defaultValues: DEFAULT_VALUES,
  })

  // Populate form when opening for editing
  useEffect(() => {
    if (isEditing && initialData) {
      reset({
        title:            initialData.title ?? '',
        company_name:     initialData.company_name ?? '',
        department:       initialData.department ?? '',
        location:         initialData.location ?? '',
        job_type:         (initialData.job_type as JobFormValues['job_type']) ?? 'full_time',
        experience_level: (initialData.experience_level as JobFormValues['experience_level']) ?? 'mid',
        remote:           initialData.remote ?? false,
        salary_min:       initialData.salary_min != null ? String(initialData.salary_min) : '',
        salary_max:       initialData.salary_max != null ? String(initialData.salary_max) : '',
        currency:         initialData.currency ?? 'EUR',
        deadline:         initialData.deadline ? initialData.deadline.split('T')[0] : '',
        description:      initialData.description ?? '',
        responsibilities: arrayToText(initialData.responsibilities),
        requirements:     arrayToText(initialData.requirements),
        required_skills:  arrayToText(initialData.required_skills),
        benefits:         arrayToText(initialData.benefits),
      })
    } else if (!isEditing) {
      reset(DEFAULT_VALUES)
    }
  }, [initialData, isEditing, reset])

  const onSubmit = (values: JobFormValues) => {
    const payload: JobCreatePayload = {
      title:            values.title,
      company_name:     values.company_name,
      department:       values.department,
      location:         values.location,
      job_type:         values.job_type,
      experience_level: values.experience_level,
      remote:           values.remote,
      currency:         values.currency,
      description:      values.description,
      responsibilities: values.responsibilities ? splitLines(values.responsibilities) : [],
      requirements:     splitLines(values.requirements),
      required_skills:  values.required_skills ? splitLines(values.required_skills) : [],
      benefits:         values.benefits ? splitLines(values.benefits) : [],
      ...(values.salary_min ? { salary_min: Number(values.salary_min) } : {}),
      ...(values.salary_max ? { salary_max: Number(values.salary_max) } : {}),
      ...(values.deadline   ? { deadline:   `${values.deadline}T00:00:00Z` } : {}),
    }

    if (isEditing && initialData?.id) {
      updateJob.mutate(
        { id: initialData.id, data: payload },
        { onSuccess: () => { onSuccess?.(); onOpenChange(false) } },
      )
    } else {
      createJob.mutate(payload, {
        onSuccess: () => { onSuccess?.(); onOpenChange(false); reset(DEFAULT_VALUES) },
      })
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-[620px] overflow-y-auto p-0" side="right">
        <SheetHeader className="px-6 py-5 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              {isEditing
                ? <Edit className="w-4 h-4 text-primary" />
                : <Plus className="w-4 h-4 text-primary" />}
            </div>
            <div>
              <SheetTitle className="text-lg font-bold">
                {isEditing ? 'Edit Job Posting' : 'Create New Job'}
              </SheetTitle>
              <SheetDescription className="text-xs">
                {isEditing
                  ? 'Update the job details below'
                  : 'Fill in the details to post a new position'}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="px-6 py-5 space-y-5">

            {/* Title + Company ─────────────────────────────────────────────── */}
            <div className="grid grid-cols-2 gap-4">
              {/* Title */}
              <Controller
                control={control}
                name="title"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Job Title *
                    </FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      placeholder="e.g. Senior Python Developer"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              {/* Company Name */}
              <Controller
                control={control}
                name="company_name"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Company Name *
                    </FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      placeholder="Acme Corp"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </div>

            {/* Department + Job Type ───────────────────────────────────────── */}
            <div className="grid grid-cols-2 gap-4">
              {/* Department */}
              <Controller
                control={control}
                name="department"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Department *
                    </FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      placeholder="e.g. Engineering"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              {/* Job Type */}
              <Controller
                control={control}
                name="job_type"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="job_type" className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Job Type *
                    </FieldLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger id="job_type" aria-invalid={fieldState.invalid}>
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="full_time">Full-time</SelectItem>
                        <SelectItem value="part_time">Part-time</SelectItem>
                        <SelectItem value="contract">Contract</SelectItem>
                        <SelectItem value="temporary">Temporary</SelectItem>
                        <SelectItem value="internship">Internship</SelectItem>
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </div>

            {/* Experience Level + Location ─────────────────────────────────── */}
            <div className="grid grid-cols-2 gap-4">
              {/* Experience Level */}
              <Controller
                control={control}
                name="experience_level"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="experience_level" className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Experience Level *
                    </FieldLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger id="experience_level" aria-invalid={fieldState.invalid}>
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="entry">Entry Level</SelectItem>
                        <SelectItem value="mid">Mid Level</SelectItem>
                        <SelectItem value="senior">Senior</SelectItem>
                        <SelectItem value="lead">Lead</SelectItem>
                        <SelectItem value="executive">Executive</SelectItem>
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              {/* Location */}
              <Controller
                control={control}
                name="location"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Location *
                    </FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      placeholder="e.g. Berlin or Remote"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </div>

            {/* Remote toggle ───────────────────────────────────────────────── */}
            <Controller
              control={control}
              name="remote"
              render={({ field }) => (
                <Field>
                  <div className="flex items-center gap-3 py-1">
                    <Switch
                      id="remote-toggle"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                    <Label htmlFor="remote-toggle" className="text-sm font-medium cursor-pointer">
                      Remote position
                    </Label>
                  </div>
                </Field>
              )}
            />

            {/* Salary range + currency ─────────────────────────────────────── */}
            <div className="grid grid-cols-3 gap-3">
              {/* Min Salary — no required validation, no FieldError needed */}
              <Field>
                <FieldLabel htmlFor="salary_min" className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Min Salary
                </FieldLabel>
                <Input
                  id="salary_min"
                  type="number"
                  min={0}
                  placeholder="60000"
                  {...register('salary_min')}
                />
              </Field>

              {/* Max Salary */}
              <Field>
                <FieldLabel htmlFor="salary_max" className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Max Salary
                </FieldLabel>
                <Input
                  id="salary_max"
                  type="number"
                  min={0}
                  placeholder="90000"
                  {...register('salary_max')}
                />
              </Field>

              {/* Currency */}
              <Controller
                control={control}
                name="currency"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="currency" className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Currency
                    </FieldLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger id="currency">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map((c) => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
            </div>

            {/* Deadline ────────────────────────────────────────────────────── */}
            <Field>
              <FieldLabel htmlFor="deadline" className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Application Deadline
              </FieldLabel>
              <Input id="deadline" type="date" {...register('deadline')} />
            </Field>

            {/* Description ─────────────────────────────────────────────────── */}
            <Controller
              control={control}
              name="description"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Job Description *
                  </FieldLabel>
                  <Textarea
                    {...field}
                    id={field.name}
                    placeholder="Describe the role, team, and what success looks like..."
                    className="min-h-[120px] resize-none"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            {/* Responsibilities ────────────────────────────────────────────── */}
            <Field>
              <FieldLabel htmlFor="responsibilities" className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Responsibilities
              </FieldLabel>
              <FieldDescription className="text-xs text-muted-foreground">
                One responsibility per line
              </FieldDescription>
              <Textarea
                id="responsibilities"
                placeholder={
                  'Lead and mentor the engineering team\nDesign scalable backend systems\nCollaborate with cross-functional teams'
                }
                className="min-h-[90px] resize-none font-mono text-sm"
                {...register('responsibilities')}
              />
            </Field>

            {/* Requirements ────────────────────────────────────────────────── */}
            <Controller
              control={control}
              name="requirements"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Requirements *
                  </FieldLabel>
                  <FieldDescription className="text-xs text-muted-foreground">
                    One requirement per line
                  </FieldDescription>
                  <Textarea
                    {...field}
                    id={field.name}
                    placeholder={
                      '5+ years Python experience\nExperience with REST APIs\nStrong communication skills'
                    }
                    className="min-h-[100px] resize-none font-mono text-sm"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            {/* Required Skills ─────────────────────────────────────────────── */}
            <Field>
              <FieldLabel htmlFor="required_skills" className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Required Skills
              </FieldLabel>
              <FieldDescription className="text-xs text-muted-foreground">
                One skill per line
              </FieldDescription>
              <Textarea
                id="required_skills"
                placeholder={'Python\nDjango\nPostgreSQL\nDocker'}
                className="min-h-[80px] resize-none font-mono text-sm"
                {...register('required_skills')}
              />
            </Field>

            {/* Benefits ────────────────────────────────────────────────────── */}
            <Field>
              <FieldLabel htmlFor="benefits" className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Benefits & Perks
              </FieldLabel>
              <FieldDescription className="text-xs text-muted-foreground">
                One benefit per line
              </FieldDescription>
              <Textarea
                id="benefits"
                placeholder={'Competitive salary\nRemote work options\nHealth & dental insurance'}
                className="min-h-[80px] resize-none font-mono text-sm"
                {...register('benefits')}
              />
            </Field>

            {/* Submit ──────────────────────────────────────────────────────── */}
            <Field orientation="horizontal" className="justify-end pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} className="min-w-[140px] gap-2">
                {isPending ? (
                  <><Loader2 className="w-4 h-4 animate-spin" />Saving...</>
                ) : isEditing ? (
                  <><Edit className="w-4 h-4" />Update Job</>
                ) : (
                  <><Plus className="w-4 h-4" />Post Job</>
                )}
              </Button>
            </Field>

          </FieldGroup>
        </form>
      </SheetContent>
    </Sheet>
  )
}