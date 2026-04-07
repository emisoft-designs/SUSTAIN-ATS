// types/sidebar.ts
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  title: string
  url: string
  icon: LucideIcon
  badge?: string | number
  permission?: string // required permission to see item
}

export interface SidebarData {
  user: {
    name: string
    email: string
    avatar?: string
    permissions: string[]
  }
  navItems: NavItem[]
  secondaryItems?: NavItem[]
}