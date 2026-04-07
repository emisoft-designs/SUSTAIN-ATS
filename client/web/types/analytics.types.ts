// src/types/analytics.types.ts

import { ApplicationStage } from "./applications.types";

export interface DashboardStats {
  upcoming_interviews: number;
  pending_feedback: number;
  completed_interviews: number;
  assigned_candidates: number;
  interviews_this_week: number;
  average_score: number;
}

export interface PipelineStageData {
  stage: string;
  count: number;
  percentage: number;
}

export interface WeeklyInterviewData {
  week: string;
  completed: number;
  scheduled: number;
  cancelled: number;
}

export interface EvaluationScoreData {
  category: string;
  average: number;
  count: number;
}

export interface HiringFunnelData {
  stage: string;
  candidates: number;
  conversion_rate: number;
}

export interface RecruiterDashboard {
  stats: DashboardStats;
  pipeline: PipelineStageData[];
  weekly_volume: WeeklyInterviewData[];
  evaluation_scores: EvaluationScoreData[];
  hiring_funnel: HiringFunnelData[];
  recent_interviews: import("./interview.types").InterviewListItem[];
}

export interface RecruitmentFunnelData {
  total: number
  by_stage: Record<ApplicationStage, number>
}

export interface RecruiterDashboardData {
  open_jobs: number
  total_jobs: number
  total_applicants: number
  by_stage: Record<ApplicationStage, number>
  avg_match_score: number
}

export interface CandidateDashboardData {
  total_applications: number
  active: number
  by_stage: Record<ApplicationStage, number>
}

// ─── Analytics / Stats Types ─────────────────────────────────────────────────
export interface SystemStats {
  total_users: number
  total_candidates: number
  total_recruiters: number
  total_interviewers: number
  active_jobs: number
  total_jobs: number
  total_applications: number
  interviews_scheduled: number
  hired_this_month: number
  platform_growth_pct: number
}

export interface FunnelData {
  total: number
  by_stage: Record<string, number>
}



// ─── Board / Analytics Types ─────────────────────────────────────────────────
export interface HiringMetrics {
  avg_time_to_hire: number // days
  time_to_hire_trend: Array<{ month: string; days: number }>
  offer_acceptance_rate: number
  interview_to_offer_rate: number
  pipeline_conversion: Array<{ stage: string; count: number; rate: number }>
  monthly_hires: Array<{ month: string; hired: number; target: number }>
}

export interface WorkforceInsights {
  total_headcount: number
  headcount_growth_pct: number
  by_department: Array<{ department: string; count: number; growth_pct: number }>
  by_location: Array<{ location: string; count: number }>
  by_level: Array<{ level: string; count: number }>
  hiring_by_month: Array<{ month: string; hired: number }>
}

export interface DiversityMetrics {
  pipeline_by_stage: Array<{ stage: string; data: Record<string, number> }>
  sourcing_channels: Array<{ channel: string; count: number }>
  application_trends: Array<{ month: string; total: number; diverse: number }>
}

export interface FinancialImpact {
  total_recruitment_cost: number
  cost_per_hire: number
  roi_percent: number
  budget_utilization: number
  cost_by_channel: Array<{ channel: string; cost: number; hires: number }>
  monthly_spend: Array<{ month: string; spend: number; budget: number }>
}

export interface BoardReport {
  id: string
  title: string
  period: string
  generated_at: string
  summary: string
  status: "ready" | "generating" | "failed"
}
