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
  updated_at: string
  profile?: Record<string, unknown> | null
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
  /** Required when role='recruiter' */
  org_name?: string
  /** Required when role='recruiter' */
  org_location?: string
  /** Interviewer only: true if the account represents an external consulting firm */
  is_consulting_firm?: boolean
}

/**
 * Shape returned by POST /api/v1/accounts/auth/refresh/
 *
 * Tokens are delivered exclusively as httpOnly Set-Cookie headers —
 * the response body carries only session metadata (no token material).
 */
export interface AuthTokens {
  token_type: string
  expires_in: number
}

/**
 * Shape returned by POST /api/v1/accounts/auth/login/
 *
 * Tokens are delivered exclusively as httpOnly Set-Cookie headers —
 * the response body never contains access_token or refresh_token.
 * The frontend reads `user` to write routing cookies and seed the React
 * Query cache; it never needs to handle raw JWT material.
 */
export interface AuthResponse {
  user: AuthUser
  token_type: string
  expires_in: number
  /** Returned by /register/ — instructs the user to verify email. */
  message?: string
}

/**
 * Shape returned by POST /api/v1/accounts/auth/password-reset/confirm/
 */
export interface PasswordResetConfirmResponse {
  detail: string
  user: AuthUser | null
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
  /** Invalidates the /me cache, forcing a re-fetch of the current session. */
  refreshSession: () => Promise<void>
}


// ── User Preferences ──────────────────────────────────────────────────────────
// Mirrors server/apps/users/serializers.py → UserPreferenceSerializer
export interface UserPreference {
  theme: "light" | "dark" | "system"
  language: string          // e.g. "en", "de", "fr"
  timezone: string          // IANA timezone, e.g. "Europe/Berlin"
  email_frequency: "immediately" | "daily_digest" | "weekly_digest" | "never"
  privacy_settings: {
    profile_visible?: boolean
    show_email?: boolean
    show_phone?: boolean
    [key: string]: unknown
  }
  job_alert_preferences: {
    alerts_enabled?: boolean
    keywords?: string[]
    location?: string          // single string — matches backend model field
    job_type?: string          // single string — matches backend model field
    experience_level?: string
    min_salary?: number
    [key: string]: unknown
  }
  dashboard_layout: {
    widgets?: Array<{ id: string; visible: boolean; order: number }>
    [key: string]: unknown
  }
  updated_at: string
}

export type UserPreferenceUpdatePayload = Partial<Omit<UserPreference, "updated_at">>

// Used by server-side page guards (e.g. candidate/[id]/page.tsx) to redirect
// users who land on the wrong role's dashboard.
// ID-scoped roles (candidate, recruiter) route through /dashboard so the
// server-side route handler can resolve the correct /role/{id}/ URL from cookies.
// ID-scoped roles route through /dashboard so the server handler can build
// the correct /{role}/{id}/ URL from cookies. Flat roles redirect directly.
export const ROLE_REDIRECT_MAP: Record<UserRole, string> = {
  super_admin: "/dashboard",
  admin:       "/dashboard",
  board:       "/dashboard",   // ID-scoped: dashboard/route.ts resolves /board/{id}/
  recruiter:   "/dashboard",
  interviewer: "/dashboard",
  candidate:   "/dashboard",
};