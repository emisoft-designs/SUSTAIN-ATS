// client/constants/index.ts
"use client"

import { createContext } from "react"
import {
  LayoutDashboard, Search, Briefcase, MessageSquare, BarChart3,
  Settings, User, ClipboardList, Calendar, CalendarDays,
  Star, FileText, Users, Building2, Shield, TrendingUp,
  DollarSign, Globe, Bell, Sparkles,
  LucideIcon,
} from "lucide-react"

import type { 
    AuthContextValue, 
    UserRole, 
    ApplicationFilters, 
    CandidateFilters, 
    InterviewFilters, 
    JobFilters 
} from "@/types"

export type SidebarItem = {
  href: string
  label: string
  icon: LucideIcon
}

// ─────────────────────────────────────────────────────────────────────────────
// API
// ─────────────────────────────────────────────────────────────────────────────

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"

// ─────────────────────────────────────────────────────────────────────────────
// Token / storage keys
// ─────────────────────────────────────────────────────────────────────────────

export const AUTH_TOKEN_KEY    = "sustain_access_token"
export const REFRESH_TOKEN_KEY = "sustain_refresh_token"
export const USER_KEY          = "sustain_user"
export const USER_ID_KEY       = "sustain_user_id"

// ─────────────────────────────────────────────────────────────────────────────
// TanStack Query — key factory
//
// Rules:
//   • Every leaf is `as const` so TypeScript infers literal tuple types.
//   • Factory functions accept filter/param objects for precise cache scoping.
//   • Hierarchical: invalidateQueries({ queryKey: QUERY_KEYS.candidates.all })
//     invalidates every candidate query at once.
// ─────────────────────────────────────────────────────────────────────────────

export const QUERY_KEYS = {

  // ── Auth / Session ─────────────────────────────────────────────────────────
  me: ["me"] as const,
  myPreferences: ["me", "preferences"] as const,

  // ── Users (accounts API — admin-scoped) ────────────────────────────────────
  users: {
    all:    ["users"]                                             as const,
    list:   (params?: Record<string, unknown>) => ["users", "list",   params] as const,
    detail: (id: string)                        => ["users", "detail", id]    as const,
  },

  // ── Candidates ─────────────────────────────────────────────────────────────
  candidates: {
    all:            ["candidates"]                                            as const,
    list:           (f?: CandidateFilters) => ["candidates", "list",   f]    as const,
    detail:         (id: string)           => ["candidates", "detail", id]   as const,
    myProfile:      ()                     => ["candidates", "myProfile"]    as const,
    assigned:       ()                     => ["candidates", "assigned"]     as const,
    stats:          ()                     => ["candidates", "stats"]        as const,
    history:        (id: string)           => ["candidates", "history", id]  as const,
    // Verification
    verifications:  (params?: Record<string, unknown>) => ["candidates", "verifications", params] as const,
    verification:   (id: string)           => ["candidates", "verifications", id]  as const,
    myVerification: ()                     => ["candidates", "myVerification"]     as const,
    // Sub-resources
    skills:         ()                     => ["candidates", "skills"]             as const,
    skill:          (id: string)           => ["candidates", "skills",    id]      as const,
    languages:      ()                     => ["candidates", "languages"]          as const,
    language:       (id: string)           => ["candidates", "languages", id]      as const,
    experiences:    ()                     => ["candidates", "experiences"]        as const,
    experience:     (id: string)           => ["candidates", "experiences", id]    as const,
    educations:     ()                     => ["candidates", "educations"]         as const,
    education:      (id: string)           => ["candidates", "educations", id]     as const,
    projects:       ()                     => ["candidates", "projects"]           as const,
    project:        (id: string)           => ["candidates", "projects",  id]      as const,
    certifications: ()                     => ["candidates", "certifications"]     as const,
    certification:  (id: string)           => ["candidates", "certifications", id] as const,
    videos:         ()                     => ["candidates", "videos"]             as const,
    video:          (id: string)           => ["candidates", "videos",    id]      as const,
  },

  // ── Recruiters ─────────────────────────────────────────────────────────────
  recruiters: {
    all:           ["recruiters"]                                                          as const,
    companies:     ()           => ["recruiters", "companies"]                            as const,
    companyList:   (params?: Record<string, unknown>) => ["recruiters", "companies", "list",   params] as const,
    companyDetail: (id: string) => ["recruiters", "companies", "detail", id]              as const,
    profiles:      ()           => ["recruiters", "profiles"]                             as const,
    profileList:   (params?: Record<string, unknown>) => ["recruiters", "profiles",  "list",   params] as const,
    profileDetail: (id: string) => ["recruiters", "profiles",  "detail", id]              as const,
    myProfile:     ()           => ["recruiters", "profiles",  "me"]                      as const,
    teams:         ()           => ["recruiters", "teams"]                                as const,
    teamList:      (params?: Record<string, unknown>) => ["recruiters", "teams",     "list",   params] as const,
    teamDetail:    (id: string) => ["recruiters", "teams",     "detail", id]              as const,
  },

  // ── Jobs ───────────────────────────────────────────────────────────────────
  jobs: {
    all:         ["jobs"]                                                    as const,
    list:        (f?: JobFilters)  => ["jobs", "list",        f]            as const,
    detail:      (id: string)      => ["jobs", "detail",      id]           as const,
    pipeline:    (id: string)      => ["jobs", "pipeline",    id]           as const,
    recommended: (id: string)      => ["jobs", "recommended", id]           as const,
  },

  // ── Applications ───────────────────────────────────────────────────────────
  applications: {
    all:          ["applications"]                                                         as const,
    list:         (f?: ApplicationFilters) => ["applications", "list",         f]         as const,
    detail:       (id: string)             => ["applications", "detail",       id]        as const,
    verification: (id: string)             => ["applications", "verification", id]        as const,
  },

  // ── Interviews ─────────────────────────────────────────────────────────────
  interviews: {
    all:                  ["interviews"]                                                                    as const,
    processes:            (f?: InterviewFilters)          => ["interviews", "processes", f]                as const,
    process:              (id: string)                    => ["interviews", "processes", id]               as const,
    live:                 (f?: Record<string, unknown>)   => ["interviews", "live", f]                     as const,
    liveDetail:           (id: string)                    => ["interviews", "live", id]                    as const,
    rescheduleReqs:       (id: string)                    => ["interviews", "live", id, "reschedules"]     as const,
    assessments:          (f?: Record<string, unknown>)   => ["interviews", "assessments", f]              as const,
    assessment:           (id: string)                    => ["interviews", "assessments", id]             as const,
    interviewerProfiles:  (params?: Record<string, unknown>) => ["interviews", "interviewer-profiles", params] as const,
    interviewerProfile:   (id: string)                    => ["interviews", "interviewer-profiles", id]    as const,
    myInterviewerProfile: ()                              => ["interviews", "interviewer-profiles", "me"]  as const,
    // Interviewer companies
    companies:            (params?: Record<string, unknown>) => ["interviews", "companies", params]          as const,
    company:              (id: string)                    => ["interviews", "companies", id]                as const,
  },

  // ── Matching ───────────────────────────────────────────────────────────────
  matching: {
    all:            ["matching"]                                                                                    as const,
    scores:         (params?: Record<string, unknown>)        => ["matching", "scores", params]                    as const,
    scoreById:      (id: string)                              => ["matching", "scores", "detail", id]              as const,
    myJobs:         ()                                        => ["matching", "myJobs"]                            as const,
    byApplication:  (jobId: string, candidateId?: string)     => ["matching", "byApplication", jobId, candidateId] as const,
  },

  // ── Notifications ──────────────────────────────────────────────────────────
  notifications: {
    all:         ["notifications"]                                                               as const,
    list:        (params?: Record<string, unknown>) => ["notifications", "list",        params] as const,
    detail:      (id: string)                       => ["notifications", "detail",      id]     as const,
    unreadCount: ()                                 => ["notifications", "unreadCount"]         as const,
    preferences: ()                                 => ["notifications", "preferences"]         as const,
    pushSubs:    ()                                 => ["notifications", "pushSubs"]            as const,
    templates:   ()                                 => ["notifications", "templates"]           as const,
    template:    (id: string)                       => ["notifications", "templates",   id]     as const,
  },

  // ── Chat ───────────────────────────────────────────────────────────────────
  chat: {
    all:      ["chat"]                                                  as const,
    rooms:    ()               => ["chat", "rooms"]                    as const,
    room:     (id: string)     => ["chat", "rooms",    id]             as const,
    messages: (roomId: string) => ["chat", "messages", roomId]         as const,
  },

  // ── Onboarding ─────────────────────────────────────────────────────────────
  onboarding: {
    all:       ["onboarding"]                                                                as const,
    processes: (params?: Record<string, unknown>) => ["onboarding", "processes", params]   as const,
    process:   (id: string)                       => ["onboarding", "processes", id]        as const,
    tasks:     (params?: Record<string, unknown>) => ["onboarding", "tasks",     params]   as const,
    task:      (id: string)                       => ["onboarding", "tasks",     id]        as const,
  },

  // ── Analytics ──────────────────────────────────────────────────────────────
  analytics: {
    all:                  ["analytics"]                                                                              as const,
    adminStats:           ()                                        => ["analytics", "adminStats"]                  as const,
    candidateDashboard:   ()                                        => ["analytics", "candidateDashboard"]          as const,
    recruiterDashboard:   ()                                        => ["analytics", "recruiterDashboard"]          as const,
    recruitmentFunnel:    (jobId?: string)                          => ["analytics", "recruitmentFunnel", jobId]    as const,
    funnel:               (jobId?: string)                          => ["analytics", "funnel",             jobId]   as const,
    matching:             ()                                        => ["analytics", "matching"]                    as const,
    platform:             (params?: Record<string, unknown>)        => ["analytics", "platform",           params]  as const,
    systemHealth:         ()                                        => ["analytics", "systemHealth"]                as const,
    systemHealthHistory:  (params?: Record<string, unknown>)        => ["analytics", "systemHealthHistory", params] as const,
    hiringMetrics:        (months?: number)                         => ["analytics", "hiringMetrics",      months]  as const,
    hiringSnapshots:      (params?: Record<string, unknown>)        => ["analytics", "hiringSnapshots",    params]  as const,
    hiringSnapshot:       (id: string)                              => ["analytics", "hiringSnapshots",    id]      as const,
    workforce:            ()                                        => ["analytics", "workforce"]                   as const,
    diversity:            ()                                        => ["analytics", "diversity"]                   as const,
    financialImpact:      (months?: number)                         => ["analytics", "financialImpact",    months]  as const,
    financialPeriods:     ()                                        => ["analytics", "financialPeriods"]            as const,
    financialPeriod:      (id: string)                              => ["analytics", "financialPeriods",   id]      as const,
    recruiterPerformance: (year?: number, month?: number)           => ["analytics", "recruiterPerformance", year, month] as const,
    boardReports:         (params?: Record<string, unknown>)        => ["analytics", "boardReports",       params]  as const,
    boardReport:          (id: string)                              => ["analytics", "boardReports",       id]      as const,
    auditLogs:            (params?: Record<string, unknown>)        => ["analytics", "auditLogs",          params]  as const,
    auditLog:             (id: string)                              => ["analytics", "auditLogs",          id]      as const,
  },

  // ── Admin ──────────────────────────────────────────────────────────────────
  admin: {
    all:            ["admin"]                                                                          as const,
    // Users (admin app — /api/v1/admin/users/)
    userList:       (params?: Record<string, unknown>) => ["admin", "users", "list",   params]        as const,
    userDetail:     (id: string)                       => ["admin", "users", "detail", id]            as const,
    // Email templates
    emailTemplates: ()                                 => ["admin", "emailTemplates"]                 as const,
    emailTemplate:  (id: string)                       => ["admin", "emailTemplates",  id]            as const,
    // Email logs
    emailLogs:      (params?: Record<string, unknown>) => ["admin", "emailLogs", params]              as const,
    emailLog:       (id: string)                       => ["admin", "emailLogs",   id]                as const,
    // In-app admin messages
    sentMessages:   (params?: Record<string, unknown>) => ["admin", "chat", "sent",     params]       as const,
    receivedMessages: (params?: Record<string, unknown>) => ["admin", "chat", "received", params]     as const,
    chatMessage:    (id: string)                       => ["admin", "chat", id]                       as const,
    // Notes
    notes:          (params?: Record<string, unknown>) => ["admin", "notes", params]                  as const,
    note:           (id: string)                       => ["admin", "notes",  id]                     as const,
    // System config
    systemConfig:   ()                                 => ["admin", "systemConfig"]                   as const,
    configEntry:    (id: string)                       => ["admin", "systemConfig", id]               as const,
    // Job & application oversight
    jobs:           (params?: Record<string, unknown>) => ["admin", "jobs",         params]           as const,
    job:            (id: string)                       => ["admin", "jobs",          id]              as const,
    applications:   (params?: Record<string, unknown>) => ["admin", "applications", params]           as const,
    application:    (id: string)                       => ["admin", "applications",  id]              as const,
  },

  // ── Home ───────────────────────────────────────────────────────────────────
  home: {
    all:   ["home"]          as const,
    stats: () => ["home", "stats"] as const,
  },

} as const

// ─────────────────────────────────────────────────────────────────────────────
// Timing constants
// ─────────────────────────────────────────────────────────────────────────────

export const STALE_TIMES = {
  /** Hot data — invalidated frequently (e.g. unread count). */
  SHORT:  30        * 1000,
  /** Warm data — dashboards, lists. */
  MEDIUM: 5  * 60  * 1000,
  /** Cold data — analytics, profiles. */
  LONG:   30 * 60  * 1000,
} as const

export const POLL_INTERVALS = {
  NOTIFICATIONS: 30 * 1000,   // 30 s
  DASHBOARD:     60 * 1000,   // 1 min
} as const

export const PAGE_SIZE = 20

// ─────────────────────────────────────────────────────────────────────────────
// Auth context
// ─────────────────────────────────────────────────────────────────────────────

export const AUTH_CONTEXT = createContext<AuthContextValue | null>(null)

// ─────────────────────────────────────────────────────────────────────────────
// Role routing
// ─────────────────────────────────────────────────────────────────────────────

export const ROLE_ROUTES: Record<UserRole, string> = {
  candidate:   "/candidate/",
  recruiter:   "/recruiter/",
  interviewer: "/interviewer/",
  admin:       "/admin/",
  super_admin: "/admin/",
  board:       "/board/",
}

// ─────────────────────────────────────────────────────────────────────────────
// UI labels / colours
// ─────────────────────────────────────────────────────────────────────────────

export const INTERVIEW_STAGE_LABELS: Record<string, string> = {
  applied:     "Applied",
  screening:   "Screening",
  background:  "Background Check",
  assessment:  "Assessment",
  video_intro: "Video Introduction",
  interview:   "Interview",
  offer:       "Offer",
  hired:       "Hired",
  rejected:    "Rejected",
}

export const INTERVIEW_STATUS_LABELS: Record<string, string> = {
  scheduled:   "Scheduled",
  in_progress: "In Progress",
  completed:   "Completed",
  cancelled:   "Cancelled",
  rescheduled: "Rescheduled",
}

export const INTERVIEW_STATUS_COLORS: Record<string, string> = {
  scheduled:   "bg-blue-100 text-blue-700 border-blue-200",
  in_progress: "bg-amber-100 text-amber-700 border-amber-200",
  completed:   "bg-emerald-100 text-emerald-700 border-emerald-200",
  cancelled:   "bg-red-100 text-red-700 border-red-200",
  rescheduled: "bg-purple-100 text-purple-700 border-purple-200",
}

export const STAGE_COLORS: Record<string, string> = {
  applied:     "#94a3b8",
  screening:   "#60a5fa",
  background:  "#a78bfa",
  assessment:  "#f59e0b",
  video_intro: "#ec4899",
  interview:   "#3b82f6",
  offer:       "#10b981",
  hired:       "#059669",
  rejected:    "#ef4444",
}

export const PROFICIENCY_LABELS: Record<string, string> = {
  beginner:     "Beginner",
  intermediate: "Intermediate",
  advanced:     "Advanced",
  expert:       "Expert",
}

// ─────────────────────────────────────────────────────────────────────────────
// Sidebar navigation items
// ─────────────────────────────────────────────────────────────────────────────

export const CANDIDATE_DASHBOARD_SIDENAV_ITEMS = [
  { href: "/candidate/[id]",                  label: "Dashboard",           icon: LayoutDashboard },
  { href: "/candidate/[id]/jobs",             label: "Browse Jobs",         icon: Search },
  { href: "/candidate/[id]/applications",     label: "My Applications",     icon: ClipboardList },
  { href: "/candidate/[id]/interviews",       label: "My Interviews",       icon: Calendar },
  { href: "/candidate/[id]/messages",         label: "Messages",            icon: MessageSquare },
  { href: "/candidate/[id]/offers",           label: "Offers & Onboarding", icon: Star },

  // These below are not needed as they are already part of the User Nav
  // { href: "/candidate/[id]/notifications",  label: "Notifications",    icon: Bell },
  // { href: "/candidate/[id]/profile",        label: "Profile",          icon: User },
  // { href: "/candidate/[id]/settings",       label: "Settings",         icon: Settings },
  // { href: "/candidate/[id]/help",           label: "Get Help",         icon: HelpCircle },
] as const

export const RECRUITER_DASHBOARD_SIDENAV_ITEMS = [
  { href: "/recruiter/[id]",              label: "Dashboard",    icon: LayoutDashboard },
  { href: "/recruiter/[id]/jobs",         label: "Job Posts",    icon: Briefcase },
  { href: "/recruiter/[id]/candidates",   label: "Candidates",   icon: Users },
  { href: "/recruiter/[id]/applications", label: "Applications", icon: ClipboardList },
  { href: "/recruiter/[id]/interviews",   label: "Interviews",   icon: Calendar },
  { href: "/recruiter/[id]/messages",     label: "Messages",     icon: MessageSquare },
  { href: "/recruiter/[id]/analytics",    label: "Analytics",    icon: BarChart3 },
  // These below are not needed as they are already part of the User Nav
  // { href: "/recruiter/[id]/profile",    label: "Profile",      icon: User },
  // { href: "/recruiter/[id]/settings",   label: "Settings",     icon: Settings },
  // { href: "/recruiter/[id]/help",       label: "Get Help",     icon: HelpCircle },
] as const

export const INTERVIEWER_DASHBOARD_SIDENAV_ITEMS = [
  { href: "/interviewer/[id]",               label: "Dashboard",          icon: LayoutDashboard },
  { href: "/interviewer/[id]/interviews",    label: "My Interviews",      icon: Calendar },
  { href: "/interviewer/[id]/candidates",    label: "Candidate Profiles", icon: Users },
  { href: "/interviewer/[id]/assessments",   label: "Assessments",        icon: ClipboardList },
  { href: "/interviewer/[id]/feedback",      label: "Feedback & Scores",  icon: Star },
  { href: "/interviewer/[id]/companies",     label: "Firms & Companies",  icon: Building2 },
  { href: "/interviewer/[id]/reports",       label: "Reports",            icon: FileText },
  { href: "/interviewer/[id]/ai-assistant",  label: "AI Assistant",       icon: Sparkles },
  { href: "/interviewer/[id]/calendar",      label: "Calendar",           icon: CalendarDays },
  { href: "/interviewer/[id]/profile",       label: "My Profile",         icon: User },
  // These below are not needed as they are already part of the User Nav
  // { href: "/interviewer/[id]/settings",    label: "Settings",           icon: Settings },
  // { href: "/interviewer/[id]/help",        label: "Get Help",           icon: HelpCircle },
] as const

export const ADMIN_DASHBOARD_SIDENAV_ITEMS = [
  { href: "/admin/[id]",                          label: "Dashboard",          icon: LayoutDashboard },
  { href: "/admin/[id]/users",                    label: "Users",              icon: Users },
  { href: "/admin/[id]/jobs",                     label: "Jobs",               icon: Briefcase },
  { href: "/admin/[id]/applications",             label: "Applications",       icon: ClipboardList },
  { href: "/admin/[id]/interviewer-companies",    label: "Interviewer Firms",  icon: Building2 },
  { href: "/admin/[id]/analytics",                label: "Analytics",          icon: BarChart3 },
  { href: "/admin/[id]/audit-logs",               label: "Audit Logs",         icon: Shield },
  { href: "/admin/[id]/notifications",            label: "Notifications",      icon: Bell },
  { href: "/admin/[id]/email",                    label: "Email",              icon: MessageSquare },
  { href: "/admin/[id]/system-config",            label: "System Config",      icon: Settings },
  // These below are not needed as they are already part of the User Nav
  // { href: "/admin/[id]/help",          label: "Get Help",     icon: HelpCircle },
] as const

export const BOARD_DASHBOARD_SIDENAV_ITEMS = [
  { href: "/board/[id]",                       label: "Dashboard",             icon: LayoutDashboard },
  { href: "/board/[id]/jobs-overview",         label: "Jobs Overview",         icon: Briefcase },
  { href: "/board/[id]/hiring-metrics",        label: "Hiring Metrics",        icon: TrendingUp },
  { href: "/board/[id]/workforce",             label: "Workforce",             icon: Building2 },
  { href: "/board/[id]/diversity",             label: "Diversity & Inclusion", icon: Globe },
  { href: "/board/[id]/financial-impact",      label: "Financial Impact",      icon: DollarSign },
  { href: "/board/[id]/recruiter-performance", label: "Recruiter Performance", icon: Star },
  { href: "/board/[id]/board-reports",         label: "Board Reports",         icon: FileText },
  // These below are not needed as they are already part of the User Nav
  // { href: "/board/[id]/settings",            label: "Settings",              icon: Settings },
  // { href: "/board/[id]/help",                label: "Get Help",              icon: HelpCircle },
] as const



export const ROLE_MENU: Record<UserRole, readonly SidebarItem[]> = {
  candidate:   CANDIDATE_DASHBOARD_SIDENAV_ITEMS,
  recruiter:   RECRUITER_DASHBOARD_SIDENAV_ITEMS,
  interviewer: INTERVIEWER_DASHBOARD_SIDENAV_ITEMS,
  admin:       ADMIN_DASHBOARD_SIDENAV_ITEMS,
  super_admin: ADMIN_DASHBOARD_SIDENAV_ITEMS,
  board:       BOARD_DASHBOARD_SIDENAV_ITEMS,
}
