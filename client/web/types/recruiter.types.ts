// client/types/recruiter.types.ts

// ── Recruiter ─────────────────────────────────────────────────────────────────

export interface Company {
  id: string
  name: string
  website?: string
  description?: string
  industry: string
  company_size?: string
  location: string
  logo_url?: string
  recruiter_count?: number
  team_count?: number
  created_at?: string
  updated_at?: string
}

export interface RecruiterUserSummary {
  id: string
  email: string
  first_name: string
  last_name: string
  full_name: string
}

export interface RecruiterProfile {
  id: string
  user: RecruiterUserSummary
  company: Company
  job_title?: string
  department?: string
  bio?: string
  specializations?: string[]
  phone?: string
  linkedin?: string
  avatar?: string
  is_hiring_admin: boolean
  created_at?: string
  updated_at?: string
}

export interface HiringTeamMember {
  id: string
  recruiter: RecruiterProfile
  role: string
  joined_at?: string
}

export interface HiringTeam {
  id: string
  name: string
  description?: string
  company: string
  members?: HiringTeamMember[]
  created_at?: string
}

export interface RecruiterFilter {
  id?: string
  company?: Company
  job_title?: string
  user?: string
}