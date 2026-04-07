// src/types/interview.types.ts

export type InterviewStage =
  | "applied"
  | "screening"
  | "background"
  | "assessment"
  | "video_intro"
  | "interview"
  | "offer"
  | "hired"
  | "rejected";

export type InterviewStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "rescheduled";

export type InterviewType = "written" | "live";

export interface InterviewProcess {
  id: string;
  application: string;
  application_id: string;
  // Enriched candidate / job context (populated by backend serializer)
  candidate_name: string;
  candidate_email: string;
  candidate_avatar?: string;
  job_title: string;
  job_id: string;
  company_name: string;
  stage: InterviewStage;
  status: string;              // process status: pending|active|completed|cancelled
  ai_score: number;
  human_score: number;
  final_score: number;
  // Questions — backend exposes as `questions` (alias for question_bank)
  questions: InterviewQuestion[];
  question_bank?: InterviewQuestion[];
  written_assessment?: WrittenAssessment;
  // Singular convenience field (latest live interview) + full list
  live_interview?: LiveInterview;
  live_interviews?: LiveInterview[];
  created_at: string;
  updated_at: string;
}

export interface InterviewQuestion {
  id: string;
  text?: string;               // used by AI-assistant generated questions
  question?: string;           // backend QuestionBank field name
  category?: string;
  difficulty?: "easy" | "medium" | "hard";
  question_type?: "written" | "verbal" | "both";
  ai_generated?: boolean;
  selected?: boolean;
  expected_answer?: string;
  order: number;
}

export interface LiveInterview {
  id: string;
  process: string;             // UUID of the InterviewProcess
  process_id: string;          // alias
  panelists: InterviewPanelist[];
  availability_slots: AvailabilitySlot[];
  selected_slot?: AvailabilitySlot;
  meeting_link?: string;
  meeting_id?: string;
  calendar_event_id?: string;
  location?: string;
  duration_min?: number;
  ai_score?: number;
  ai_notes?: string;
  ai_metrics?: Record<string, unknown>;
  human_score?: number;
  human_notes?: string;
  notes?: string;              // alias for human_notes
  final_score?: number;
  status: InterviewStatus;
  reschedule_requests: RescheduleRequest[];
  scheduled_at?: string;
  started_at?: string;
  completed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface InterviewPanelist {
  id: string;
  interview_id: string;
  interviewer_id: string;
  interviewer_name: string;
  interviewer_email: string;
  interviewer_avatar?: string;
  role: string;
}

export interface AvailabilitySlot {
  id: string;
  interview_id: string;
  start_time: string;
  end_time: string;
  is_selected: boolean;
  created_by: string;
}

export interface RescheduleRequest {
  id: string;
  interview_id: string;
  requested_by: string;
  reason: string;
  proposed_slots: AvailabilitySlot[];
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export interface WrittenAssessment {
  id: string;
  process: string;             // UUID of the InterviewProcess
  process_id: string;          // alias
  questions: InterviewQuestion[];
  answers: AssessmentAnswer[];
  status: "pending" | "in_progress" | "submitted" | "graded";
  deadline?: string;           // backend field name
  due_date?: string;           // alias for deadline
  submitted_at?: string;
  ai_score?: number;           // backend field name
  score?: number;              // alias for ai_score
  ai_feedback?: Record<string, unknown>;
  created_at: string;
}

export interface AssessmentAnswer {
  id: string;
  assessment_id?: string;
  question: string;            // QuestionBank UUID (backend field name)
  question_id?: string;        // alias
  answer: string;              // backend field name
  answer_text?: string;        // alias
  ai_score?: number;
  ai_comment?: string;
  submitted_at?: string;
}

export interface InterviewNote {
  id: string;
  interview_id: string;
  author_id: string;
  author_name: string;
  content: string;
  is_private: boolean;
  created_at: string;
  updated_at: string;
}

export interface ScheduleInterviewRequest {
  application_id: string;
  interviewer_ids: string[];
  proposed_slots: { start_time: string; end_time: string }[];
  notes?: string;
}

export interface StartInterviewRequest {
  interview_id: string;
}

export interface UpdateInterviewStatusRequest {
  interview_id: string;
  status: InterviewStatus;
}

export interface SaveNotesRequest {
  interview_id: string;
  content: string;
  is_private?: boolean;
}

export interface InterviewFilters {
  job_role?: string;
  stage?: InterviewStage;
  status?: InterviewStatus;
  date_from?: string;
  date_to?: string;
  search?: string;
}

export interface InterviewListItem {
  id: string;
  process_id: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  candidate_avatar?: string;
  job_title: string;
  job_id: string;
  stage: InterviewStage;
  status: InterviewStatus;
  scheduled_at?: string;
  meeting_link?: string;
  final_score?: number;
  created_at: string;
}


export interface InterviewAvailabilitySlot {
  id: string
  interview_id: string               // The interview this slot belongs to
  start_time: string                 // ISO datetime string
  end_time: string                   // ISO datetime string
  is_booked: boolean                 // Whether the slot has already been booked
  booked_by_candidate?: boolean      // Whether this slot is selected by the candidate
  created_at: string                 // ISO datetime of creation
  updated_at: string                 // ISO datetime of last update
}

// ── Interviewer Companies ─────────────────────────────────────────────────────
// Mirrors server/apps/interviews/serializers.py → InterviewerCompanySerializer

export interface InterviewerCompany {
  id: string
  name: string
  location: string
  website?: string
  description?: string
  industry?: string
  company_size?: string
  logo_url?: string
  interviewer_count: number
  created_at: string
  updated_at: string
}

export interface InterviewerCompanyWritePayload {
  name: string
  location: string
  website?: string
  description?: string
  industry?: string
  company_size?: string
  logo_url?: string
}

// ── AI Interview Assistant Chat ───────────────────────────────────────────────
// Mirrors POST /api/v1/interviews/ai-chat/ response shape

export interface AiChatGeneratedQuestion {
  text: string
  category: "Technical" | "Behavioral" | "Situational" | "Culture Fit" | "Problem Solving"
  difficulty: "easy" | "medium" | "hard"
}

export interface AiChatResponse {
  content: string                      // Markdown explanation from the LLM
  questions: AiChatGeneratedQuestion[] // 0-N extracted interview questions
}

export interface InterviewRescheduleRequest {
  id: string
  interview: {
    id: string
    title: string
  }
  candidate: {
    id: string
    name: string
  }
  reason: string
  status: "pending" | "approved" | "rejected" | "cancelled"
  requested_at: string
}