'use client'

import { usePathname, useRouter } from 'next/navigation'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Separator } from '@/components/ui/separator'
import { Button } from '@/components/ui/button'
import { NotificationsDialog } from '@/components/shared/notifications-dialog'
import { GlobalSearch } from '@/components/shared/global-search'
import { ArrowLeft, Home } from 'lucide-react'
import Link from 'next/link'

// Map path segments → human-readable breadcrumb labels
const LABEL_MAP: Record<string, string> = {
  candidate:     'Candidate',
  recruiter:     'Recruiter',
  interviewer:   'Interviewer',
  admin:         'Admin',
  board:         'Board',
  jobs:          'Job Posts',
  candidates:    'Candidates',
  applications:  'Applications',
  interviews:    'Interviews',
  messages:      'Messages',
  analytics:     'Analytics',
  profile:       'Profile',
  settings:      'Settings',
  help:          'Help & Support',
  notifications: 'Notifications',
  offers:        'Offers',
  assessments:   'Assessments',
  feedback:      'Feedback',
  reports:       'Reports',
  calendar:      'Calendar',
  users:         'Users',
  'audit-logs':  'Audit Logs',
  'ai-assistant':'AI Assistant',
  'system-config':'System Config',
  'jobs-overview':'Jobs Overview',
  'hiring-metrics':'Hiring Metrics',
  workforce:     'Workforce',
  diversity:     'Diversity',
  'financial-impact':'Financial Impact',
  'recruiter-performance':'Recruiter Performance',
  'board-reports':'Board Reports',
}

function useBreadcrumbs(): string[] {
  const pathname = usePathname() ?? ''
  const segments = pathname.split('/').filter(Boolean)
  // Drop ID segments (UUIDs or numeric IDs) that have no human-readable label.
  // e.g. /recruiter/abc123/jobs → ["Recruiter", "Job Posts"]
  //      /candidate/abc123      → ["Candidate"]
  return segments
    .filter((s) => s in LABEL_MAP)
    .map((s) => LABEL_MAP[s])
    .slice(-2)
}

export function SiteHeader() {
  const breadcrumbs = useBreadcrumbs()
  const pageTitle = breadcrumbs[breadcrumbs.length - 1] ?? 'Dashboard'
  const router = useRouter()

  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height) bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex w-full items-center gap-2 px-4 lg:px-6">
        <SidebarTrigger className="-ml-1 shrink-0" />
        <Separator
          orientation="vertical"
          className="mx-1 data-[orientation=vertical]:h-4 shrink-0"
        />

        {/* Back button */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.back()}
          className="shrink-0 h-8 w-8 text-muted-foreground hover:text-foreground"
          aria-label="Go back"
        >
          <ArrowLeft className="w-4 h-4" />
        </Button>

        <Separator
          orientation="vertical"
          className="mx-0.5 data-[orientation=vertical]:h-4 shrink-0"
        />

        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-sm min-w-0 flex-1">
          {breadcrumbs.length > 1 && (
            <>
              <span className="text-muted-foreground truncate hidden sm:block">
                {breadcrumbs[0]}
              </span>
              <span className="text-muted-foreground hidden sm:block">/</span>
            </>
          )}
          <span className="font-medium truncate">{pageTitle}</span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 ml-auto shrink-0">
          <GlobalSearch />
          <Link href="/">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground hidden sm:flex"
              aria-label="Go to home"
            >
              <Home className="w-4 h-4" />
            </Button>
          </Link>
          <NotificationsDialog />
        </div>
      </div>
    </header>
  )
}
