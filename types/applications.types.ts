// client/types/applications.types.ts

// ── Applications ──────────────────────────────────────────────────────────────

import type { VerificationStatus } from "@/types/candidate.types"

// export type ApplicationStage =
//   | "APPLIED"
//   | "SCREENING"
//   | "BACKGROUND"
//   | "ASSESSMENT"
//   | "VIDEO_INTRO"
//   | "INTERVIEW"
//   | "OFFER"
//   | "HIRED"
//   | "REJECTED";


  // REPLACE the ApplicationStage type:
export type ApplicationStage =
  | 'applied'
  | 'screening'
  | 'background'
  | 'assessment'
  | 'video_intro'
  | 'interview'
  | 'offer'
  | 'hired'
  | 'rejected'

export type ApplicationStatus = 'active' | 'withdrawn' | 'rejected' | 'accepted' | 'on_hold'

/** Immutable audit record of a stage transition. Matches ApplicationStageLogSerializer. */
export interface ApplicationStageLog {
  id: string
  from_stage: ApplicationStage | null
  to_stage: ApplicationStage
  changed_by: string        // User UUID
  notes: string
  changed_at: string        // ISO datetime
}

export interface Application {
  id: string
  candidate: string         // User UUID
  candidate_name?: string   // Computed: candidate.get_full_name()
  job: string               // JobPost UUID
  job_title?: string        // Computed: job.title
  stage: ApplicationStage | string
  status: ApplicationStatus
  match_score: number
  interview_score: number
  final_score: number
  confidence: number
  is_cleared: boolean       // Background check passed
  verification_status?: VerificationStatus  // Computed from candidate's verification record
  recruiter_approved?: boolean
  recruiter_notes?: string
  resume_url?: string
  cover_letter?: string
  feedback?: string
  stage_logs?: ApplicationStageLog[]
  created_at: string
  updated_at: string
}

export interface ApplicationFilters {
  stage?: ApplicationStage
  status?: ApplicationStatus
  job_id?: string
  search?: string
  ordering?: string
  page?: number
}


export interface StageAdvancePayload {
  next_stage: ApplicationStage
  notes?: string
}

export interface RecruiterDecisionPayload {
  decision: 'approved' | 'rejected' | 'shortlisted'
  notes?: string
}
