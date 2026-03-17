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
}

export interface PasswordResetRequest {
  email: string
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
  register: (data: {
    email: string
    password: string
    first_name: string
    last_name: string
    role?: string
  }) => Promise<void>
}


export const ROLE_REDIRECT_MAP: Record<UserRole, string> = {
  super_admin: "/admin/",
  admin:       "/admin/",
  board:       "/board/",
  recruiter:   "/recruiter/",
  interviewer: "/interviewer/",
  candidate:   "/candidate/",
};