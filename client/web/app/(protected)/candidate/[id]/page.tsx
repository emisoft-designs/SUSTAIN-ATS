// client/app/(protected)/candidate/[id]/page.tsx
//
// Security layer for the candidate dashboard route.
//
// WHY this file exists as more than a one-liner:
//   The route is /candidate/[id] — `id` is the candidate's user ID in the URL.
//   Without a guard, any authenticated user (another candidate, a recruiter)
//   could visit /candidate/<someone-else's-id> and render that person's
//   dashboard with their own session's data in the hooks.
//
// Two-layer defence:
//
//   Layer 1 — Server Component (this file):
//     Reads the `role` cookie written by AuthProvider on login.
//     If the role is not 'candidate', redirects immediately to the correct
//     dashboard before any JS is sent to the browser.
//     This is the fast path — no client-side flicker, no data fetch.
//
//   Layer 2 — Client Component (dashboard.tsx):
//     Compares params.id against the authenticated user's own ID.
//     If they differ, redirects to the correct /candidate/[own-id] URL.
//     This catches the case where the role cookie is 'candidate' but the
//     ID in the URL belongs to a different candidate.
//
// Route structure:
//   /candidate/[id]/          → this page (dashboard)
//   /candidate/[id]/profile   → profile editor (same guard pattern)
//   /candidate/[id]/jobs      → job listings
//
// The canonical URL for a logged-in candidate is always /candidate/[their-own-id].
// AuthProvider stores the user in React Query; dashboard.tsx reads it via useAuth().

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import CandidateDashboard from '@/components/candidate/dashboard'
import { ROLE_REDIRECT_MAP } from '@/types/auth.types'

// In Next.js 15+ params is a Promise — must be awaited before accessing .id.
interface PageProps {
  params: Promise<{ id: string }>
}

export default async function CandidateDashboardPage({ params }: PageProps) {
  // Await both async values in parallel for speed.
  const [{ id }, cookieStore] = await Promise.all([params, cookies()])

  // The `user_role` cookie is written by apiClient.setUserRole() in AuthProvider
  // on every successful login.  It is an httpOnly-safe plain string cookie.
  const role = cookieStore.get('user_role')?.value

  // Not logged in at all — send to sign-in
  if (!role) {
    redirect('/sign-in')
  }

  // Logged in but not a candidate — send to the correct dashboard
  if (role !== 'candidate') {
    const correctRoute = ROLE_REDIRECT_MAP[role as keyof typeof ROLE_REDIRECT_MAP]
    redirect(correctRoute ?? '/sign-in')
  }

  // Role is correct — pass the resolved id string (not the Promise) to the
  // client component so params.id is a real string on first render.
  return <CandidateDashboard params={{ id }} />
}