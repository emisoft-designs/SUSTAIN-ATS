"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"

import { NavMain } from "@/components/dashboard/nav-main"
import { NavUser } from "@/components/dashboard/nav-user"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

import { useAuth } from "@/hooks"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { InlineSpinner } from "@/components/ui/spinner"

import { ROLE_MENU, ROLE_ROUTES } from "@/constants"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user, isAuthenticated, isLoading, logout } = useAuth()
  const router = useRouter()

  // ID-scoped roles embed the user ID in the URL path.
  // Only board uses a flat prefix without an ID segment.
  const ID_SCOPED_ROLES = new Set(["candidate", "recruiter", "interviewer", "admin", "super_admin", "board"])
  const route = user
    ? ID_SCOPED_ROLES.has(user.role)
      ? `/${user.role}/${user.id}/`
      : ROLE_ROUTES[user.role]
    : undefined

  const userData = {
    first_name: user?.first_name,
    last_name: user?.last_name,
    full_name: user?.full_name,
    email: user?.email,
    avatar: user?.avatar_url,
    role: user?.role,
    route: route,
    logout,
  }

  const menu = React.useMemo(() => {
    if (!user) return []
    return ROLE_MENU[user.role].map((item) => ({
      userid: user.id,
      title: item.label,
      url: item.href,
      icon: item.icon,
    }))
  }, [user])

  React.useEffect(() => {
    if (!isAuthenticated) {
      toast.error("You need to sign-in first!")
      router.replace("/sign-in")
    }
  }, [router, isAuthenticated])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-4">
        <InlineSpinner size="sm" />
      </div>
    )
  }

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:p-2!"
            >
              <Link href={route ?? "/"}>
                {/* Logo mark */}
                <div className="w-7 h-7 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center bg-primary/10 border border-border">
                  <Image
                    src="/sustain.png"
                    alt="SUSTAIN"
                    width={22}
                    height={22}
                    className="object-contain"
                  />
                </div>
                {/* Wordmark */}
                <div className="flex flex-col leading-none">
                  <span className="text-sm font-bold tracking-tight">SUSTAIN ATS</span>
                  <span className="text-[10px] text-muted-foreground leading-none mt-0.5">Powered by Seefar</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavMain items={menu} />
      </SidebarContent>

      <SidebarFooter>
        <NavUser user={userData} />
      </SidebarFooter>
    </Sidebar>
  )
}
