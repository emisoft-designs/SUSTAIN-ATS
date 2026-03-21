// client/app/(protected)/recruiter/[id]/page.tsx
//
// Two-layer defence — mirrors candidate/[id]/page.tsx exactly:
//
//   Layer 1 — Server Component (this file):
//     Reads the `user_role` cookie written by AuthProvider on login.
//     Non-recruiters are redirected before any JS reaches the browser.
//
//   Layer 2 — Client Component (dashboard.tsx):
//     Compares params.id against the authenticated user's own ID.
//     Catches the "correct role but wrong ID" case (e.g. recruiter A
//     manually typing recruiter B's dashboard URL).

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import RecruiterDashboardPage from '@/components/recruiter/dashboard'
import { ROLE_REDIRECT_MAP } from '@/types/auth.types'

interface PageProps {
  params: { id: string }
}

export default async function RecruiterDashboardRoute(_: PageProps) {
  const cookieStore = await cookies()
  const role = cookieStore.get('user_role')?.value

  if (!role) {
    redirect('/sign-in')
  }

  if (role !== 'recruiter') {
    const correctRoute = ROLE_REDIRECT_MAP[role as keyof typeof ROLE_REDIRECT_MAP]
    redirect(correctRoute ?? '/sign-in')
  }

  return <RecruiterDashboardPage />
}
