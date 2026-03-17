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
import { useCreateJob, useUpdateJob } from '@/hooks/use-jobs'
import type { Job } from '@/types/jobs'

const jobSchema = z.object({
  title: z.string().min(2, 'Job title must be at least 2 characters'),
  department: z.string().min(1, 'Please select a department'),
  company: z.string().optional(),
  location: z.string().min(2, 'Location is required'),
  type: z.string().min(1, 'Please select a job type'),
  salary: z.string().optional(),
  status: z.string().default('Draft'),
  deadline: z.string().optional(),
  description: z.string().min(20, 'Description must be at least 20 characters'),
  requirements: z.string().min(10, 'Requirements must be at least 10 characters'),
  benefits: z.string().optional(),
})

type JobFormValues = z.infer<typeof jobSchema>

interface CreateJobSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  initialData?: Job | null
  isEditing?: boolean
}

export function CreateJobSheet({
  open,
  onOpenChange,
  onSuccess,
  initialData,
  isEditing,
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
    defaultValues: {
      title: '',
      department: '',
      company: '',
      location: '',
      type: 'Full-time',
      salary: '',
      status: 'Draft',
      deadline: '',
      description: '',
      requirements: '',
      benefits: '',
    },
  })

  useEffect(() => {
    if (initialData && isEditing) {
      reset({
        title: initialData.title ?? '',
        department: initialData.department ?? '',
        company: initialData.company ?? '',
        location: initialData.location ?? '',
        type: initialData.type ?? 'Full-time',
        salary: initialData.salary ?? '',
        status: initialData.status ?? 'Draft',
        deadline: initialData.deadline ?? '',
        description: initialData.description ?? '',
        requirements: Array.isArray(initialData.requirements)
          ? initialData.requirements.join('\n')
          : String(initialData.requirements ?? ''),
        benefits: Array.isArray(initialData.benefits)
          ? initialData.benefits.join('\n')
          : String(initialData.benefits ?? ''),
      })
    } else if (!isEditing) {
      reset()
    }
  }, [initialData, isEditing, reset])

  const onSubmit = (values: JobFormValues) => {
    const formatted = {
      ...values,
      requirements: values.requirements.split('\n').filter((r) => r.trim()),
      benefits: values.benefits?.split('\n').filter((b) => b.trim()) ?? [],
    }

    if (isEditing && initialData?.id) {
      updateJob.mutate(
        { id: initialData.id, data: formatted as any },
        { onSuccess: () => { onSuccess?.(); onOpenChange(false) } },
      )
    } else {
      createJob.mutate(formatted as any, {
        onSuccess: () => { onSuccess?.(); onOpenChange(false); reset() },
      })
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-[600px] overflow-y-auto p-0" side="right">
        <SheetHeader className="px-6 py-5 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              {isEditing ? <Edit className="w-4 h-4 text-primary" /> : <Plus className="w-4 h-4 text-primary" />}
            </div>
            <div>
              <SheetTitle className="text-lg font-bold">
                {isEditing ? 'Edit Job Posting' : 'Create New Job'}
              </SheetTitle>
              <SheetDescription className="text-xs">
                {isEditing ? 'Update the job details below' : 'Fill in the details to post a new position'}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit as any)} className="px-6 py-6">
          <FieldGroup>
            {/* Title */}
            <Field>
              <FieldLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Job Title *
              </FieldLabel>
              <Input placeholder="e.g. Senior Software Engineer" {...register('title')} />
              <FieldError errors={[errors.title]} />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              {/* Department */}
              <Field>
                <FieldLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Department *
                </FieldLabel>
                <Controller
                  control={control}
                  name="department"
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                      <SelectContent>
                        {['Engineering', 'Product', 'Design', 'Marketing', 'Sales', 'HR', 'Finance', 'Operations', 'Legal', 'Data Science'].map((d) => (
                          <SelectItem key={d} value={d}>{d}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError errors={[errors.department]} />
              </Field>

              {/* Job Type */}
              <Field>
                <FieldLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Job Type *
                </FieldLabel>
                <Controller
                  control={control}
                  name="type"
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                      <SelectContent>
                        {['Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance'].map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError errors={[errors.type]} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Location */}
              <Field>
                <FieldLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Location *
                </FieldLabel>
                <Input placeholder="e.g. Berlin or Remote" {...register('location')} />
                <FieldError errors={[errors.location]} />
              </Field>

              {/* Salary */}
              <Field>
                <FieldLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Salary Range
                </FieldLabel>
                <Input placeholder="e.g. $80k-$120k" {...register('salary')} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Status */}
              <Field>
                <FieldLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Status
                </FieldLabel>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {['Draft', 'Active', 'Paused', 'Closed'].map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              {/* Deadline */}
              <Field>
                <FieldLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Deadline
                </FieldLabel>
                <Input type="date" {...register('deadline')} />
              </Field>
            </div>

            {/* Description */}
            <Field>
              <FieldLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Job Description *
              </FieldLabel>
              <Textarea
                placeholder="Describe the role, team, and responsibilities..."
                className="min-h-[120px] resize-none"
                {...register('description')}
              />
              <FieldError errors={[errors.description]} />
            </Field>

            {/* Requirements */}
            <Field>
              <FieldLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Requirements *
              </FieldLabel>
              <FieldDescription className="text-xs text-muted-foreground">
                One requirement per line
              </FieldDescription>
              <Textarea
                placeholder={"5+ years Python experience\nExperience with REST APIs\nStrong communication skills"}
                className="min-h-[100px] resize-none font-mono text-sm"
                {...register('requirements')}
              />
              <FieldError errors={[errors.requirements]} />
            </Field>

            {/* Benefits */}
            <Field>
              <FieldLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Benefits & Perks
              </FieldLabel>
              <FieldDescription className="text-xs text-muted-foreground">
                One benefit per line
              </FieldDescription>
              <Textarea
                placeholder={"Competitive salary\nRemote work options\nHealth & dental insurance"}
                className="min-h-[80px] resize-none font-mono text-sm"
                {...register('benefits')}
              />
            </Field>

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
