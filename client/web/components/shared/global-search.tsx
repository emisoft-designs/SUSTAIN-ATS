// client/components/shared/global-search.tsx

'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  Search,
  LayoutDashboard,
  Briefcase,
  User,
  Settings,
  HelpCircle,
  Bell,
  Users,
  FileText,
  Calendar,
  ArrowRight,
} from 'lucide-react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { ROLE_ROUTES } from '@/constants'

// Roles whose dashboard URLs contain the user ID as a path segment.
const ID_SCOPED_ROLES = new Set(['candidate', 'recruiter', 'interviewer', 'admin', 'super_admin', 'board'])

export function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const router = useRouter()
  const { user } = useAuth()

  // Build the role-specific base path, including user ID for ID-scoped roles.
  // e.g. candidate  → /candidate/abc123/
  //      recruiter  → /recruiter/abc123/
  //      admin      → /admin/
  const roleRoute = user
    ? ID_SCOPED_ROLES.has(user.role)
      ? `/${user.role}/${user.id}/`
      : (ROLE_ROUTES[user.role] ?? '/')
    : '/'

  // Keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  const navigate = useCallback(
    (href: string) => {
      setOpen(false)
      setQuery('')
      router.push(href)
    },
    [router],
  )

  // Navigate to jobs page with search pre-filled via URL param
  const searchJobs = useCallback(() => {
    const term = query.trim()
    if (term) {
      navigate(`/jobs?search=${encodeURIComponent(term)}`)
    } else {
      navigate('/jobs')
    }
  }, [query, navigate])

  // Role-aware navigation items
  const navItems = [
    { label: 'Dashboard',     href: roleRoute,                    icon: LayoutDashboard },
    { label: 'Browse Jobs',   href: '/jobs',                      icon: Briefcase       },
    { label: 'My Profile',    href: `${roleRoute}profile`,        icon: User            },
    { label: 'Notifications', href: `${roleRoute}notifications`,  icon: Bell            },
    ...(user?.role === 'recruiter'   ? [{ label: 'Candidates',    href: `${roleRoute}candidates`,   icon: Users    }] : []),
    ...(user?.role === 'candidate'   ? [{ label: 'Applications',  href: `${roleRoute}applications`, icon: FileText }] : []),
    ...(user?.role === 'interviewer' ? [{ label: 'Interviews',    href: `${roleRoute}interviews`,   icon: Calendar }] : []),
  ]

  return (
    <>
      {/* Desktop: expanded button */}
      <Button
        variant="outline"
        size="sm"
        className="gap-2 text-muted-foreground hidden sm:flex min-w-44 justify-start border-border/80 hover:border-primary/40 hover:text-foreground"
        onClick={() => setOpen(true)}
      >
        <Search className="w-3.5 h-3.5 flex-shrink-0" />
        <span className="text-sm flex-1 text-left">Search...</span>
        <kbd className="pointer-events-none select-none rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono leading-none">
          ⌘K
        </kbd>
      </Button>

      {/* Mobile: icon only */}
      <Button
        variant="ghost"
        size="icon"
        className="sm:hidden"
        onClick={() => setOpen(true)}
        aria-label="Search"
      >
        <Search className="w-4 h-4" />
      </Button>

      {/* Command palette */}
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search jobs, navigate, or explore..."
          value={query}
          onValueChange={setQuery}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && query.trim()) {
              e.preventDefault()
              searchJobs()
            }
          }}
        />
        <CommandList>
          {/* Show search-jobs action when query is non-empty */}
          {query.trim() ? (
            <CommandGroup heading="Search">
              <CommandItem onSelect={searchJobs} className="cursor-pointer">
                <Search className="w-4 h-4 mr-2 text-sustain-primary" />
                <span>
                  Search jobs for{' '}
                  <span className="font-semibold text-foreground">&ldquo;{query}&rdquo;</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 ml-auto text-muted-foreground" />
              </CommandItem>
            </CommandGroup>
          ) : (
            <CommandEmpty>Start typing to search jobs or navigate.</CommandEmpty>
          )}

          {/* Navigation shortcuts */}
          <CommandSeparator />
          <CommandGroup heading="Navigation">
            {navItems.map(({ label, href, icon: Icon }) => (
              <CommandItem key={href} onSelect={() => navigate(href)} className="cursor-pointer">
                <Icon className="w-4 h-4 mr-2 text-muted-foreground" />
                {label}
              </CommandItem>
            ))}
          </CommandGroup>

          <CommandSeparator />
          <CommandGroup heading="Settings">
            <CommandItem onSelect={() => navigate(`${roleRoute}settings`)} className="cursor-pointer">
              <Settings className="w-4 h-4 mr-2 text-muted-foreground" />
              Settings
            </CommandItem>
            <CommandItem onSelect={() => navigate(`${roleRoute}help`)} className="cursor-pointer">
              <HelpCircle className="w-4 h-4 mr-2 text-muted-foreground" />
              Help & Support
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}
