'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, UserCheck, Building2, MapPin } from 'lucide-react'
import Link from 'next/link'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

const baseSchema = z.object({
    first_name:        z.string().min(1, 'First name is required').max(150),
    last_name:         z.string().min(1, 'Last name is required').max(150),
    email:             z.string().email('Please enter a valid email'),
    password:          z.string().min(8, 'Password must be at least 8 characters'),
    is_consulting_firm: z.boolean(),
    org_name:          z.string().max(255).optional(),
    org_location:      z.string().max(255).optional(),
})

const signUpSchema = baseSchema.superRefine((data, ctx) => {
    if (data.is_consulting_firm) {
        if (!data.org_name?.trim()) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Firm name is required', path: ['org_name'] })
        }
        if (!data.org_location?.trim()) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Firm location is required', path: ['org_location'] })
        }
    }
})

type SignUpValues = z.infer<typeof signUpSchema>

export default function InterviewerSignUpPage() {
    const { register: registerUser }      = useAuth()
    const [showPassword, setShowPassword] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)

    const {
        register,
        handleSubmit,
        watch,
        setValue,
        formState: { errors },
    } = useForm<SignUpValues>({
        resolver: zodResolver(signUpSchema),
        defaultValues: { is_consulting_firm: false },
    })

    const isConsulting = watch('is_consulting_firm')

    const onSubmit = async (data: SignUpValues) => {
        setIsSubmitting(true)
        try {
            await registerUser({
                email:              data.email,
                password:           data.password,
                first_name:         data.first_name,
                last_name:          data.last_name,
                role:               'interviewer',
                is_consulting_firm: data.is_consulting_firm,
                ...(data.is_consulting_firm && {
                    org_name:     data.org_name,
                    org_location: data.org_location,
                }),
            })
            toast.success('Account created! Please check your email to confirm.')
        } catch (err: any) {
            const msg =
                err?.data?.detail ??
                err?.data?.non_field_errors?.[0] ??
                err?.data?.org_name?.[0] ??
                err?.data?.org_location?.[0] ??
                'Registration failed. Please try again.'
            toast.error(msg)
        } finally {
            setIsSubmitting(false)
        }
    }

    const inputCls = (hasError?: boolean) => cn(
        'w-full px-4 py-2.5 rounded-xl border bg-background text-sm outline-none transition-all',
        'focus:border-primary focus:ring-2 focus:ring-primary/20',
        hasError ? 'border-destructive' : 'border-border',
    )

    return (
        <>
            <div className="mb-8">
                <p className="text-xs font-medium text-violet-700 uppercase tracking-wider mb-1">
                    Interviewer / Consultant
                </p>
                <h2 className="text-2xl font-bold">Create your account</h2>
                <p className="text-muted-foreground mt-1">
                    Conduct interviews and evaluate candidates with AI support
                </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {/* Name row */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium">First Name</label>
                        <input
                            type="text"
                            autoComplete="given-name"
                            placeholder="Alex"
                            {...register('first_name')}
                            className={inputCls(!!errors.first_name)}
                        />
                        {errors.first_name && (
                            <p className="text-xs text-destructive">{errors.first_name.message}</p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-sm font-medium">Last Name</label>
                        <input
                            type="text"
                            autoComplete="family-name"
                            placeholder="Morgan"
                            {...register('last_name')}
                            className={inputCls(!!errors.last_name)}
                        />
                        {errors.last_name && (
                            <p className="text-xs text-destructive">{errors.last_name.message}</p>
                        )}
                    </div>
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                    <label className="text-sm font-medium">Work Email Address</label>
                    <input
                        type="email"
                        autoComplete="email"
                        placeholder="you@company.com"
                        {...register('email')}
                        className={inputCls(!!errors.email)}
                    />
                    {errors.email && (
                        <p className="text-xs text-destructive">{errors.email.message}</p>
                    )}
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                    <label className="text-sm font-medium">Password</label>
                    <div className="relative">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            placeholder="Min. 8 characters"
                            {...register('password')}
                            className={inputCls(!!errors.password)}
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        >
                            {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                    </div>
                    {errors.password && (
                        <p className="text-xs text-destructive">{errors.password.message}</p>
                    )}
                </div>

                {/* Consulting firm toggle */}
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3">
                    <div>
                        <Label className="text-sm font-medium cursor-pointer" htmlFor="is-consulting">
                            Consulting / Staffing Firm
                        </Label>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Enable if you represent an external interviewing firm
                        </p>
                    </div>
                    <Switch
                        id="is-consulting"
                        checked={isConsulting}
                        onCheckedChange={v => setValue('is_consulting_firm', v)}
                    />
                </div>

                {/* Firm details — shown only when is_consulting_firm is true */}
                {isConsulting && (
                    <>
                        <div className="relative py-1">
                            <div className="absolute inset-0 flex items-center">
                                <span className="w-full border-t" />
                            </div>
                            <div className="relative flex justify-center">
                                <span className="bg-background px-3 text-xs text-muted-foreground">Firm Details</span>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-sm font-medium">Firm / Company Name</label>
                            <div className="relative">
                                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                <input
                                    type="text"
                                    autoComplete="organization"
                                    placeholder="InterviewPro Ltd."
                                    {...register('org_name')}
                                    className={cn(inputCls(!!errors.org_name), 'pl-9')}
                                />
                            </div>
                            {errors.org_name && (
                                <p className="text-xs text-destructive">{errors.org_name.message}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-sm font-medium">Firm Location</label>
                            <div className="relative">
                                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                <input
                                    type="text"
                                    autoComplete="address-level2"
                                    placeholder="e.g. London, UK"
                                    {...register('org_location')}
                                    className={cn(inputCls(!!errors.org_location), 'pl-9')}
                                />
                            </div>
                            {errors.org_location && (
                                <p className="text-xs text-destructive">{errors.org_location.message}</p>
                            )}
                        </div>
                    </>
                )}

                <Button
                    type="submit"
                    size="lg"
                    disabled={isSubmitting}
                    className="w-full gap-2"
                >
                    {isSubmitting ? (
                        <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                    ) : (
                        <UserCheck className="w-4 h-4" />
                    )}
                    Create Interviewer Account
                </Button>
            </form>

            <p className="text-center text-sm text-muted-foreground mt-6">
                Already have an account?{' '}
                <Link href="/sign-in" className="text-primary font-medium hover:underline">
                    Sign in
                </Link>
            </p>

            <p className="text-center text-xs text-muted-foreground mt-3">
                By creating an account you agree to our{' '}
                <span className="text-primary cursor-pointer hover:underline">Terms of Service</span>
                {' '}and{' '}
                <span className="text-primary cursor-pointer hover:underline">Privacy Policy</span>.
            </p>
        </>
    )
}
