// src/types/auth.types.ts

export type UserRole =
  | "super_admin"
  | "admin"
  | "board"
  | "recruiter"
  | "interviewer"
  | "candidate";

export interface AuthUser {
  id: string
  supabase_uid: string
  email: string

  first_name: string
  last_name: string
  full_name: string

  phone_number?: string
  department?: string
  avatar_url?: string

  role: UserRole

  is_active: boolean
  is_verified: boolean
  is_pending_deletion?: boolean
  deletion_scheduled_at?: string | null
  created_at: string
  updated_at?: string;
  profile: {}
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  email: string
  password: string
  first_name: string
  last_name: string
  role?: string
  /** Required when role='recruiter' */
  org_name?: string
  /** Required when role='recruiter' */
  org_location?: string
  /** Interviewer only: true if registering as a consulting firm */
  is_consulting_firm?: boolean
}

export interface PasswordResetRequest {
  email: string
}

export interface PasswordResetConfirmRequest {
  new_password: string
  access_token?: string  // implicit flow — from URL hash
  token_hash?: string    // PKCE flow — from URL query string
}

export interface AdminCreateUserRequest {
  email: string
  password: string
  first_name: string
  last_name: string
  role: AuthUser["role"]
  department?: string
}

export interface AuthTokens {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
}

/**
 * Shape returned by POST /api/v1/accounts/auth/login/ and /auth/register/
 * Tokens are at the top level — NOT nested under a `tokens` key.
 */
export interface AuthResponse {
  user: AuthUser
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  message?: string
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

// ── Context type ──────────────────────────────────────────────────────────────
export interface AuthContextValue {
  user: AuthUser | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  /** `role` is optional; omitting it defaults the backend to 'candidate'. */
  register: (data: RegisterCredentials) => Promise<void>
}


// ── User Preferences ──────────────────────────────────────────────────────────
// Mirrors server/apps/users/serializers.py → UserPreferenceSerializer
export interface UserPreference {
  theme: "light" | "dark" | "system"
  language: string          // e.g. "en", "de", "fr"
  timezone: string          // IANA timezone, e.g. "Europe/Berlin"
  email_frequency: "immediately" | "daily" | "weekly" | "never"
  privacy_settings: {
    profile_visible?: boolean
    show_email?: boolean
    show_phone?: boolean
    [key: string]: unknown
  }
  job_alert_preferences: {
    alerts_enabled?: boolean
    keywords?: string[]
    min_salary?: number
    locations?: string[]
    job_types?: string[]
    [key: string]: unknown
  }
  dashboard_layout: {
    widgets?: Array<{ id: string; visible: boolean; order: number }>
    [key: string]: unknown
  }
  updated_at: string
}

export type UserPreferenceUpdatePayload = Partial<Omit<UserPreference, "updated_at">>

export const ROLE_REDIRECT_MAP: Record<UserRole, string> = {
  super_admin: "/admin/",
  admin:       "/admin/",
  board:       "/board/",
  recruiter:   "/recruiter/",
  interviewer: "/interviewer/",
  candidate:   "/candidate/",
};