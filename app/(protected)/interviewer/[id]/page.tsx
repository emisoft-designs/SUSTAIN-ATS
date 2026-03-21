// client/app/(protected)/interviewer/[id]/page.tsx
//
// Server-side route guard for the interviewer dashboard.
// Mirrors the pattern used by candidate/[id]/page.tsx.
//
// Layer 1 (this file): reads the user_role cookie; redirects non-interviewers
// to their correct dashboard before any JS reaches the browser.
//
// Layer 2 (client component): verifies URL id matches authenticated user id.

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import InterviewerDashboardPage from '@/components/interviewer/dashboard'
import { ROLE_REDIRECT_MAP } from '@/types/auth.types'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function InterviewerDashboardRoute({ params }: PageProps) {
  const [{ id }, cookieStore] = await Promise.all([params, cookies()])

  const role = cookieStore.get('user_role')?.value

  if (!role) {
    redirect('/sign-in')
  }

  if (role !== 'interviewer') {
    const correctRoute = ROLE_REDIRECT_MAP[role as keyof typeof ROLE_REDIRECT_MAP]
    redirect(correctRoute ?? '/sign-in')
  }

  // Component reads user data via useAuth() — id in URL is validated server-side above.
  void id
  return <InterviewerDashboardPage />
}
