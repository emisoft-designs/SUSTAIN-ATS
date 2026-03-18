'use client'

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { authService } from '@/services/auth.service'
import apiClient from '@/services/api-client'
import { QUERY_KEYS } from '@/constants'
import type { AuthUser, UserRole } from '@/types'

// ── Validation ────────────────────────────────────────────────────────────────
const schema = z.object({
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Must contain at least one number'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

type Values = z.infer<typeof schema>

const ROLE_REDIRECT: Record<UserRole, string> = {
  super_admin:  '/admin/',
  admin:        '/admin/',
  board:        '/board/',
  recruiter:    '/recruiter/',
  interviewer:  '/interviewer/',
  candidate:    '/candidate/',
}

// type Input = z.input<typeof schema>;
// type Output = z.output<typeof schema>;

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ResetPasswordPage() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const queryClient  = useQueryClient()

  // Token parsed from URL (set once on mount)
  const [token, setToken]         = useState<{ access_token?: string; token_hash?: string } | null>(null)
  const [tokenError, setTokenError] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone]           = useState(false)
  const [showPw, setShowPw]       = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  // ── Extract token from URL on mount ────────────────────────────────────────
  // Supabase implicit flow:  URL fragment  #access_token=...&type=recovery
  // Supabase PKCE flow:      URL query     ?token_hash=...&type=recovery
  useEffect(() => {
    // Hash fragment (not available server-side)
    const hash = typeof window !== 'undefined' ? window.location.hash.slice(1) : ''
    const hashParams = new URLSearchParams(hash)

    const accessToken = hashParams.get('access_token')
    const hashType    = hashParams.get('type')

    if (accessToken && hashType === 'recovery') {
      setToken({ access_token: accessToken })
      return
    }

    // Query string (PKCE)
    const tokenHash = searchParams.get('token_hash')
    const queryType = searchParams.get('type')

    if (tokenHash && queryType === 'recovery') {
      setToken({ token_hash: tokenHash })
      return
    }

    // No valid recovery token found
    setTokenError(true)
  }, [searchParams])

  // ── Form ───────────────────────────────────────────────────────────────────
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: Values) => {
    if (!token) return
    setSubmitting(true)
    try {
      const res = await authService.confirmResetPassword({
        new_password: data.password,
        ...token,
      })

      // Store the fresh session — use apiClient helpers so the proxy cookie
      // and role cookie are written correctly (not just localStorage).
      apiClient.setAccessToken(res.access_token)
      if (res.refresh_token) apiClient.setRefreshToken(res.refresh_token)
      if (res.user) {
        authService.storeUser(res.user)
        apiClient.setUserRole(res.user.role)
        queryClient.setQueryData<AuthUser>(QUERY_KEYS.me, res.user)
      }

      setDone(true)
      toast.success('Password updated successfully!')

      const destination = ROLE_REDIRECT[res.user?.role as UserRole] ?? '/sign-in'
      setTimeout(() => router.replace(destination), 1800)
    } catch (err: any) {
      const msg =
        err?.data?.detail ??
        err?.message ??
        'Failed to reset password. Please request a new link.'
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  // ── States: loading / invalid / success / form ─────────────────────────────

  // Still reading URL (token not yet parsed)
  if (token === null && !tokenError) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  // Invalid or expired link
  if (tokenError) {
    return (
      <div className="text-center py-8">
        <div className="w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-7 h-7 text-destructive" />
        </div>
        <h2 className="text-xl font-bold mb-2">Invalid or expired link</h2>
        <p className="text-muted-foreground text-sm mb-6">
          This password reset link is invalid or has expired.
          Please request a new one.
        </p>
        <Button onClick={() => router.push('/sign-in')} className="w-full">
          Back to Sign In
        </Button>
      </div>
    )
  }

  // Success state
  if (done) {
    return (
      <div className="text-center py-8">
        <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-7 h-7 text-emerald-600" />
        </div>
        <h2 className="text-xl font-bold mb-2">Password updated!</h2>
        <p className="text-muted-foreground text-sm">
          Redirecting you to your dashboard…
        </p>
      </div>
    )
  }

  // ── New password form ──────────────────────────────────────────────────────
  return (
    <>
      <div className="mb-8">
        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
          <KeyRound className="w-6 h-6 text-primary" />
        </div>
        <h2 className="text-2xl font-bold">Set new password</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Choose a strong password for your SUSTAIN account.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

        {/* New password */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium">New Password</label>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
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
              onClick={() => setShowPw(!showPw)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-destructive">{errors.password.message}</p>
          )}
          <p className="text-xs text-muted-foreground">
            At least 8 characters, one uppercase letter, and one number.
          </p>
        </div>

        {/* Confirm password */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Confirm Password</label>
          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              {...register('confirmPassword')}
              className={cn(
                'w-full px-4 py-2.5 pr-12 rounded-xl border bg-background text-sm outline-none transition-all',
                'focus:border-primary focus:ring-2 focus:ring-primary/20',
                errors.confirmPassword ? 'border-destructive' : 'border-border',
              )}
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showConfirm ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="w-full gap-2 gradient-brand text-white"
        >
          {submitting ? (
            <div className="w-4 h-4 border-2 border-white/60 border-t-transparent rounded-full animate-spin" />
          ) : (
            <KeyRound className="w-4 h-4" />
          )}
          Update Password
        </Button>
      </form>
    </>
  )
}
