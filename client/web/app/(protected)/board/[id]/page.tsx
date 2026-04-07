// client/app/(protected)/board/[id]/page.tsx
//
// Server-side route guard for the board dashboard.
// Mirrors the pattern used by admin/[id]/page.tsx and candidate/[id]/page.tsx.

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import BoardDashboardPage from '@/components/board/dashboard'
import { ROLE_REDIRECT_MAP } from '@/types/auth.types'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function BoardDashboardRoute({ params }: PageProps) {
  const [{ id }, cookieStore] = await Promise.all([params, cookies()])

  const role = cookieStore.get('user_role')?.value

  if (!role) redirect('/sign-in')

  if (role !== 'board') {
    const correctRoute = ROLE_REDIRECT_MAP[role as keyof typeof ROLE_REDIRECT_MAP]
    redirect(correctRoute ?? '/sign-in')
  }

  void id
  return <BoardDashboardPage />
}
