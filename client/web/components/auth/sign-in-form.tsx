// client/components/auth/sign-in-form.tsx
'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, LogIn, ArrowLeft, Mail } from 'lucide-react'
import Link from 'next/link'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { authService } from '@/services/auth.service'
import { SectionSpinner } from '@/components/ui/spinner'

const loginSchema = z.object({
    email:    z.string().email('Please enter a valid email'),
    password: z.string().min(1, 'Password is required'),
})
type LoginValues = z.infer<typeof loginSchema>

const forgotSchema = z.object({
    email: z.string().email('Please enter a valid email'),
})
type ForgotValues = z.infer<typeof forgotSchema>

export function SignInForm() {
    const { login, isLoading: authLoading } = useAuth()
    const [showPassword, setShowPassword]   = useState(false)
    const [isSubmitting, setIsSubmitting]   = useState(false)
    const [forgotMode, setForgotMode]       = useState(false)
    const [resetSent, setResetSent]         = useState(false)
    const [resetLoading, setResetLoading]   = useState(false)
    const [mounted, setMounted]             = useState(false)

    useEffect(() => { setMounted(true) }, [])

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<LoginValues>({ resolver: zodResolver(loginSchema as any) })

    const {
        register: registerForgot,
        handleSubmit: handleForgotSubmit,
        formState: { errors: forgotErrors },
        reset: resetForgotForm,
    } = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema) })

    const onForgotSubmit = async (data: ForgotValues) => {
        setResetLoading(true)
        try {
            const res = await authService.resetPassword({ email: data.email })
            setResetSent(true)
            toast.success(res.detail ?? 'Password reset link sent! Check your inbox.')
        } catch (err: any) {
            const raw =
                err?.data?.detail ??
                err?.data?.email?.[0] ??
                err?.message ??
                'Failed to send reset link. Please try again.'
            const message = typeof raw === 'string' ? raw : 'Failed to send reset link. Please try again.'
            toast.error(message)
        } finally {
            setResetLoading(false)
        }
    }

    const exitForgotMode = () => {
        setForgotMode(false)
        setResetSent(false)
        resetForgotForm()
    }

    const onSubmit = async (data: LoginValues) => {
        setIsSubmitting(true)
        try {
            await login(data.email, data.password)
        } catch (err: any) {
            const raw =
                err?.data?.detail ??
                err?.data?.non_field_errors?.[0] ??
                err?.message ??
                'Invalid credentials. Please try again.'
            // Guard: toast only accepts strings — detail can be an object in some DRF error shapes.
            const message = typeof raw === 'string' ? raw : 'Invalid credentials. Please try again.'
            toast.error(message)
        } finally {
            setIsSubmitting(false)
        }
    }

    // Guard: only show auth-loading spinner after mount to prevent SSR/client mismatch.
    // Server always renders the form; spinner only appears if auth is still loading
    // on the client after hydration.
    if (mounted && authLoading) {
        return <SectionSpinner message="Checking session…" />
    }

    /* ── Forgot-password view ──────────────────────────────────────── */
    if (forgotMode) {
        return (
            <>
                <button
                    type="button"
                    onClick={exitForgotMode}
                    className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 -ml-1 transition-colors"
                >
                    <ArrowLeft className="w-4 h-4" /> Back to sign in
                </button>

                {resetSent ? (
                    <div className="text-center py-6">
                        <div className="w-14 h-14 rounded-full bg-sustain-secondary/15 flex items-center justify-center mx-auto mb-4">
                            <Mail className="w-7 h-7 text-sustain-secondary" />
                        </div>
                        <h2 className="text-xl font-bold mb-2">Check your inbox</h2>
                        <p className="text-muted-foreground text-sm mb-6">
                            We&apos;ve sent a password reset link to your email address. Follow the
                            instructions in the email to reset your password.
                        </p>
                        <Button variant="outline" onClick={exitForgotMode} className="w-full">
                            Back to sign in
                        </Button>
                    </div>
                ) : (
                    <>
                        <div className="mb-8">
                            <h2 className="text-2xl font-bold">Forgot your password?</h2>
                            <p className="text-muted-foreground mt-1 text-sm">
                                Enter your email and we&apos;ll send you a reset link.
                            </p>
                        </div>

                        <form onSubmit={handleForgotSubmit(onForgotSubmit)} className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-sm font-medium">Email Address</label>
                                <input
                                    type="email"
                                    autoComplete="email"
                                    placeholder="you@company.com"
                                    {...registerForgot('email')}
                                    className={cn(
                                        'w-full px-4 py-2.5 rounded-xl border bg-background text-sm outline-none transition-all',
                                        'focus:border-primary focus:ring-2 focus:ring-primary/20',
                                        forgotErrors.email ? 'border-destructive' : 'border-border',
                                    )}
                                />
                                {forgotErrors.email && (
                                    <p className="text-xs text-destructive">{forgotErrors.email.message}</p>
                                )}
                            </div>

                            <Button type="submit" size="lg" disabled={resetLoading} className="w-full gap-2">
                                {resetLoading ? (
                                    <div className="h-4 w-4 rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground animate-spin" />
                                ) : (
                                    <Mail className="w-4 h-4" />
                                )}
                                Send Reset Link
                            </Button>
                        </form>
                    </>
                )}
            </>
        )
    }

    /* ── Login view ─────────────────────────────────────────────────── */
    return (
        <>
            <div className="mb-8">
                <h2 className="text-2xl font-bold">Welcome back</h2>
                <p className="text-muted-foreground mt-1">Sign in to your account to continue</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-1.5">
                    <label className="text-sm font-medium">Email Address</label>
                    <input
                        type="email"
                        autoComplete="email"
                        placeholder="you@company.com"
                        {...register('email')}
                        className={cn(
                            'w-full px-4 py-2.5 rounded-xl border bg-background text-sm outline-none transition-all',
                            'focus:border-primary focus:ring-2 focus:ring-primary/20',
                            errors.email ? 'border-destructive' : 'border-border',
                        )}
                    />
                    {errors.email && (
                        <p className="text-xs text-destructive">{errors.email.message}</p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">Password</label>
                        <button
                            type="button"
                            onClick={() => setForgotMode(true)}
                            className="text-xs text-primary hover:underline"
                        >
                            Forgot password?
                        </button>
                    </div>
                    <div className="relative">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            placeholder="••••••••"
                            {...register('password')}
                            className={cn(
                                'w-full px-4 py-2.5 pr-12 rounded-xl border bg-background text-sm outline-none transition-all',
                                'focus:border-primary focus:ring-2 focus:ring-primary/20',
                                errors.password ? 'border-destructive' : 'border-border',
                            )}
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

                <Button type="submit" size="lg" disabled={isSubmitting} className="w-full gap-2">
                    {isSubmitting ? (
                        <div className="h-4 w-4 rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground animate-spin" />
                    ) : (
                        <LogIn className="w-4 h-4" />
                    )}
                    Sign In
                </Button>
            </form>

            <p className="text-center text-sm text-muted-foreground mt-6">
                Don&apos;t have an account?{' '}
                <Link href="/sign-up" className="text-primary font-medium hover:underline">
                    Create one
                </Link>
            </p>
        </>
    )
}