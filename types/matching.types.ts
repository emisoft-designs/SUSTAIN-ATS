// client/types/matching.types.ts

export type MatchRecommendation = 'strong_match' | 'match' | 'weak_match' | 'no_match' | 'unknown' | ''

export interface JobSummary {
    id: string
    title: string
    company_name: string
    location: string
    job_type?: string
    salary_min?: number | null
    salary_max?: number | null
    is_published?: boolean
}

export interface CandidateDetail {
    id: string
    full_name: string
    email: string
    headline?: string | null
    avatar_url?: string | null
    location?: string | null
}

/** Mirrors the backend JobMatchScoreSerializer exactly. */
export interface JobMatchScore {
    id: string
    candidate: string                   // bare FK (User UUID)
    candidate_detail: CandidateDetail
    job: string                         // bare FK (JobPost UUID)
    job_title: string
    job_detail: JobSummary
    // Raw scores — all in [0, 1]
    similarity_score: number
    rerank_score: number
    ranking_score: number
    // Convenience percentage [0–100] computed by the serializer
    match_percentage: number | null
    // LLM review fields (only populated after llm_reviewed = true)
    confidence: number
    justification: string
    strengths: string[]
    gaps: string[]
    recommendation: MatchRecommendation
    computed: boolean
    llm_reviewed: boolean
    computed_at: string | null
    created_at: string
}

export interface MatchExplanation {
    match_id: string
    summary: string
    strengths: string[]
    weaknesses: string[]
    recommendation: MatchRecommendation
}

export interface CandidateRecommendation {
    candidate_id: string
    score: number
    explanation?: string
}

export interface MatchingStats {
    total_matches: number
    computed: number
    llm_reviewed: number
    avg_similarity: number
    avg_ranking: number
    by_recommendation: Record<string, number>
}
