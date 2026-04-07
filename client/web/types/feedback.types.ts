// src/types/feedback.types.ts

export type FeedbackRecommendation =
  | "strong_hire"
  | "hire"
  | "neutral"
  | "reject";

export type RatingScore = 1 | 2 | 3 | 4 | 5;

export interface FeedbackForm {
  interview_id: string;
  technical_skills: RatingScore;
  communication: RatingScore;
  problem_solving: RatingScore;
  culture_fit: RatingScore;
  strengths: string;
  concerns: string;
  general_feedback: string;
  recommendation: FeedbackRecommendation;
}

export interface InterviewFeedback extends FeedbackForm {
  id: string;
  interviewer_id: string;
  interviewer_name: string;
  candidate_id: string;
  candidate_name: string;
  job_title: string;
  overall_score: number;
  is_submitted: boolean;
  submitted_at?: string;
  created_at: string;
  updated_at: string;
}

export interface FeedbackSummary {
  interview_id: string;
  average_technical: number;
  average_communication: number;
  average_problem_solving: number;
  average_culture_fit: number;
  overall_average: number;
  recommendation_counts: Record<FeedbackRecommendation, number>;
  final_recommendation: FeedbackRecommendation;
  feedback_count: number;
}

export const RECOMMENDATION_LABELS: Record<FeedbackRecommendation, string> = {
  strong_hire: "Strong Hire",
  hire: "Hire",
  neutral: "Neutral",
  reject: "Reject",
};

export const RECOMMENDATION_COLORS: Record<FeedbackRecommendation, string> = {
  strong_hire: "text-emerald-600 bg-emerald-50 border-emerald-200",
  hire: "text-green-600 bg-green-50 border-green-200",
  neutral: "text-amber-600 bg-amber-50 border-amber-200",
  reject: "text-red-600 bg-red-50 border-red-200",
};

export const RATING_LABELS: Record<RatingScore, string> = {
  1: "Poor",
  2: "Below Average",
  3: "Average",
  4: "Good",
  5: "Excellent",
};