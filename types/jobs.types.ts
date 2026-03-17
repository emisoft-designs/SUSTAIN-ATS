export type JobType = 'full_time' | 'part_time' | 'contract' | 'temporary' | 'internship'
export type ExperienceLevel = 'entry' | 'mid' | 'senior' | 'lead' | 'executive'
export type JobStatus = 'active' | 'paused' | 'closed' | 'draft'

export interface JobPost {
  id: string
  title: string
  slug: string
  description: string
  company_name: string
  department: string
  location: string
  remote: boolean
  job_type: JobType
  experience_level: ExperienceLevel
  salary_min?: number
  salary_max?: number
  currency: string
  responsibilities: string[]
  requirements: string[]
  benefits: string[]
  required_skills: string[]
  deadline?: string
  ai_summary?: string
  is_active: boolean
  is_published: boolean
  applications_count: number
  recruiter: string             // User UUID (read-only)
  recruiter_name?: string       // Computed: recruiter.get_full_name()
  created_at: string
  updated_at: string
  // Computed for candidate view
  match_score?: number
  match_breakdown?: MatchBreakdown
  saved?: boolean
  applied?: boolean
}
export interface JobFilters {
  search?: string
  job_type?: string | string[]
  experience_level?: string | string[]
  location?: string | string[]
  department?: string | string[]
  is_active?: boolean
  is_published?: boolean
  salary_min?: number
  salary_max?: number
  ordering?: string
  page?: number
  page_size?: number
}

export interface MatchBreakdown {
  similarity_score: number    // cosine similarity [0–1]
  rerank_score: number        // normalized cross-encoder score [0–1]
  ranking_score: number       // weighted aggregate [0–1]
  confidence: number          // LLM confidence [0–1]
  llm_reviewed: boolean
  strengths: string[]
  gaps: string[]
  recommendation: string      // 'strong_match' | 'match' | 'weak_match' | 'no_match'
  justification?: string
}


