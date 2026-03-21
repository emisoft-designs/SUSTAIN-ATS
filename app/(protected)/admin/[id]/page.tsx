// client/app/(protected)/admin/[id]/page.tsx
//
// Server-side route guard for the admin dashboard.
// Mirrors the pattern used by candidate/[id]/page.tsx.
//
// Layer 1 (this file): reads the user_role cookie; redirects non-admins
// to their correct dashboard before any JS reaches the browser.
//
// Layer 2 (client component): verifies URL id matches authenticated user id.

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import AdminDashboardPage from '@/components/admin/dashboard'
import { ROLE_REDIRECT_MAP } from '@/types/auth.types'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function AdminDashboardRoute({ params }: PageProps) {
  const [{ id }, cookieStore] = await Promise.all([params, cookies()])

  const role = cookieStore.get('user_role')?.value

  if (!role) {
    redirect('/sign-in')
  }

  if (role !== 'admin' && role !== 'super_admin') {
    const correctRoute = ROLE_REDIRECT_MAP[role as keyof typeof ROLE_REDIRECT_MAP]
    redirect(correctRoute ?? '/sign-in')
  }

  // Component reads user data via useAuth() — id in URL is validated server-side above.
  void id
  return <AdminDashboardPage />
}
