'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, Building2, MapPin } from 'lucide-react'
import Link from 'next/link'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

const signUpSchema = z.object({
    first_name:   z.string().min(1, 'First name is required').max(150),
    last_name:    z.string().min(1, 'Last name is required').max(150),
    email:        z.string().email('Please enter a valid email'),
    password:     z.string().min(8, 'Password must be at least 8 characters'),
    org_name:     z.string().min(1, 'Company name is required').max(255),
    org_location: z.string().min(1, 'Company location is required').max(255),
})

type SignUpValues = z.infer<typeof signUpSchema>

export default function RecruiterSignUpPage() {
    const { register: registerUser }      = useAuth()
    const [showPassword, setShowPassword] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<SignUpValues>({ resolver: zodResolver(signUpSchema) })

    const onSubmit = async (data: SignUpValues) => {
        setIsSubmitting(true)
        try {
            await registerUser({
                email:        data.email,
                password:     data.password,
                first_name:   data.first_name,
                last_name:    data.last_name,
                role:         'recruiter',
                org_name:     data.org_name,
                org_location: data.org_location,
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
                <p className="text-xs font-medium text-emerald-700 uppercase tracking-wider mb-1">
                    Employer / Recruiter
                </p>
                <h2 className="text-2xl font-bold">Create your account</h2>
                <p className="text-muted-foreground mt-1">
                    Post jobs and find the best candidates with AI assistance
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
                            placeholder="James"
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
                            placeholder="Watt"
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

                {/* Divider */}
                <div className="relative py-1">
                    <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center">
                        <span className="bg-background px-3 text-xs text-muted-foreground">Company Details</span>
                    </div>
                </div>

                {/* Company Name */}
                <div className="space-y-1.5">
                    <label className="text-sm font-medium">Company Name</label>
                    <div className="relative">
                        <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                            type="text"
                            autoComplete="organization"
                            placeholder="Acme Corp"
                            {...register('org_name')}
                            className={cn(inputCls(!!errors.org_name), 'pl-9')}
                        />
                    </div>
                    {errors.org_name && (
                        <p className="text-xs text-destructive">{errors.org_name.message}</p>
                    )}
                </div>

                {/* Company Location */}
                <div className="space-y-1.5">
                    <label className="text-sm font-medium">Company Location</label>
                    <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                            type="text"
                            autoComplete="address-level2"
                            placeholder="e.g. Lagos, Nigeria"
                            {...register('org_location')}
                            className={cn(inputCls(!!errors.org_location), 'pl-9')}
                        />
                    </div>
                    {errors.org_location && (
                        <p className="text-xs text-destructive">{errors.org_location.message}</p>
                    )}
                </div>

                <Button
                    type="submit"
                    size="lg"
                    disabled={isSubmitting}
                    className="w-full gap-2"
                >
                    {isSubmitting ? (
                        <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                    ) : (
                        <Building2 className="w-4 h-4" />
                    )}
                    Create Recruiter Account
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
