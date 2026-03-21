// client/types/candidate.types.ts
// Field names mirror the Django REST serializer output exactly.

import { ApplicationStage } from "./applications.types"

// ── Skill levels ──────────────────────────────────────────────────────────────
export type SkillLevel = "beginner" | "intermediate" | "advanced" | "expert"

export type LanguageProficiency = "native" | "fluent" | "advanced" | "intermediate" | "basic"

export type VerificationStatus =
  | "pending"
  | "in_progress"
  | "verified"
  | "failed"
  | "manual_review"

// ── Sub-resource types (match serializer field names) ─────────────────────────

export interface Skill {
  id: string
  name: string
}

/** Read shape returned by GET /candidates/skills/ */
export interface CandidateSkill {
  id: string
  skill: Skill          // always nested on reads
  level: SkillLevel
  years_experience: number
}

export interface WorkExperience {
  id: string
  title: string
  company: string
  location: string
  start_date: string    // ISO date "YYYY-MM-DD"
  end_date: string | null
  current: boolean
  description: string
}

export interface Education {
  id: string
  school: string
  degree: string
  field_of_study: string
  start_year: number
  end_year: number | null
  description: string
}

export interface Project {
  id: string
  name: string
  link: string
  description: string
  created_at: string
}

export interface Certification {
  id: string
  name: string
  issuer: string
  year: number | null
}

export interface CandidateLanguage {
  id: string
  language: string
  proficiency: LanguageProficiency
}

export interface CandidateVideo {
  id: string
  application: string | null  // Application UUID or null
  video_type: "intro" | "assessment"
  video_url: string
  duration_sec: number
  transcript?: string
  ai_score: number | null
  ai_feedback: Record<string, unknown> | null
  reviewed: boolean
  created_at: string
}

// ── Main profile ──────────────────────────────────────────────────────────────

export interface CandidateProfile {
  id: string
  full_name: string     // computed: user.get_full_name()
  email: string         // from user.email
  headline: string
  bio: string
  phone: string
  location: string
  website: string
  github: string
  linkedin: string
  twitter: string
  avatar_url: string
  total_experience_years: number
  resume_url: string
  cover_letter_url: string
  is_open_to_work: boolean
  notice_period_days: number
  profile_completed: boolean
  // Sub-resources
  skills: CandidateSkill[]
  experiences: WorkExperience[]
  education: Education[]
  projects: Project[]
  certifications: Certification[]
  languages: CandidateLanguage[]
  videos: CandidateVideo[]
  // Verification
  verification_status: VerificationStatus
  created_at: string
  updated_at: string
}

/** Lightweight shape returned by list endpoints. */
export interface CandidateProfileSummary {
  id: string
  full_name: string
  headline: string
  location: string
  avatar_url: string
  total_experience_years: number
  is_open_to_work: boolean
  profile_completed: boolean
  verification_status: VerificationStatus
}

// ── Verification ──────────────────────────────────────────────────────────────

export interface VerificationCheckLog {
  id: string
  check_type: "education" | "employment"
  result: "passed" | "failed" | "inconclusive" | "skipped"
  notes: string
  triggered_by: string
  duration_ms: number
  created_at: string
}

/** Full record — internal staff only. */
export interface CandidateVerification {
  id: string
  candidate: string       // User UUID
  candidate_email: string
  candidate_name: string
  education_status: VerificationStatus
  education_verified_at: string | null
  education_notes: string
  employment_status: VerificationStatus
  employment_verified_at: string | null
  employment_notes: string
  overall_status: VerificationStatus
  last_checked_at: string | null
  is_fully_verified: boolean
  has_missing_data: boolean
  check_logs: VerificationCheckLog[]
  created_at: string
  updated_at: string
}

/** Safe summary returned to the candidate themselves. */
export interface CandidateVerificationSummary {
  overall_status: VerificationStatus
  education_status: VerificationStatus
  education_verified_at: string | null
  education_notes: string
  employment_status: VerificationStatus
  employment_verified_at: string | null
  employment_notes: string
  last_checked_at: string | null
  is_fully_verified: boolean
  has_missing_data: boolean
  missing_fields: string[]
}

// ── Write payloads ────────────────────────────────────────────────────────────

export type CandidateProfileUpdatePayload = Partial<
  Pick<
    CandidateProfile,
    | "headline" | "bio" | "phone" | "location"
    | "website" | "github" | "linkedin" | "twitter" | "avatar_url"
    | "total_experience_years" | "resume_url" | "cover_letter_url"
    | "is_open_to_work" | "notice_period_days"
  >
>

/**
 * POST /candidates/skills/ — must supply exactly one of skill_id or skill_name
 * so the backend can resolve or create the underlying Skill record.
 */
export type CandidateSkillCreatePayload =
  | {
      skill_id: string
      skill_name?: never
      level: SkillLevel
      years_experience?: number
    }
  | {
      skill_name: string
      skill_id?: never
      level: SkillLevel
      years_experience?: number
    }

/**
 * PATCH /candidates/skills/{id}/ — only level and years_experience may be
 * changed.  The skill FK is immutable once the record is created, so neither
 * skill_id nor skill_name should be sent — omitting them prevents the
 * serializer's create-only validation from triggering on partial updates.
 */
export interface CandidateSkillUpdatePayload {
  level?: SkillLevel
  years_experience?: number
}

export interface WorkExperiencePayload {
  title: string
  company: string
  location?: string
  start_date: string
  end_date?: string | null
  current?: boolean
  description?: string
}

export interface EducationPayload {
  school: string
  degree: string
  field_of_study?: string
  start_year: number
  end_year?: number | null
  description?: string
}

export interface ProjectPayload {
  name: string
  link?: string
  description?: string
}

export interface CertificationPayload {
  name: string
  issuer: string
  year?: number | null
}

export interface CandidateLanguagePayload {
  language: string
  proficiency: LanguageProficiency
}

export interface CandidateVideoPayload {
  video_url: string
  video_type?: "intro" | "assessment"
  duration_sec?: number
  application?: string | null
}

// ── CV upload / processing ────────────────────────────────────────────────────

export type CVProcessingStep =
  | 'idle'
  | 'uploading'
  | 'downloading'
  | 'analyzing'
  | 'populating'
  | 'finalizing'
  | 'complete'
  | 'error'

export interface CVProcessingUpdate {
  step:     CVProcessingStep
  progress: number    // 0 – 100
  message:  string
}

export interface DocumentUploadResponse {
  resume_url?:       string
  cover_letter_url?: string
  message:           string
}

// ── Filters ───────────────────────────────────────────────────────────────────

export interface CandidateFilters {
  search?: string
  stage?: ApplicationStage
  skills?: string[]
  experience?: number
  job_id?: string
  min_score?: number
  max_score?: number
  ordering?: string
  page?: number
  page_size?: number
}

export interface VerificationFilters {
  status?: VerificationStatus
  candidate_id?: string
  page?: number
}