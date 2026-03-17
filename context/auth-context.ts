/**
 * @/context/auth-context
 *
 * Compatibility shim — re-exports `useAuth` from the canonical location
 * so that legacy imports (`import { useAuth } from '@/context/auth-context'`)
 * continue to resolve without touching every call-site.
 *
 * Canonical implementation: @/hooks/use-auth → useAuth()
 * Auth context object:      @/constants      → AUTH_CONTEXT
 * Auth provider:            @/providers/auth-provider → <AuthProvider>
 */
export { useAuth } from "@/hooks/use-auth"
