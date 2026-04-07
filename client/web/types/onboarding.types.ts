// ── Onboarding ────────────────────────────────────────────────────────────────

export interface OnboardingProcess {
  id: string
  application: string
  status: 'not_started' | 'in_progress' | 'completed'
  start_date?: string
  notes: string
  tasks: OnboardingTask[]
  created_at: string
  updated_at: string
}

export interface OnboardingTask {
  id: string
  title: string
  process: string
  description?: string
  category: 'visa' | 'travel' | 'documentation' | 'it_setup' | 'orientation' | 'other'
  status: 'pending' | 'in_progress' | 'completed' | 'blocked'
  assigned_to?: string
  due_date?: string
  completed_at?: string
  created_at: string
}
