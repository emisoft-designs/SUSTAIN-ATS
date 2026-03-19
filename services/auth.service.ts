import {
    AdminCreateUserRequest,
    AuthResponse,
    AuthTokens,
    AuthUser,
    LoginCredentials,
    PasswordResetConfirmRequest,
    PasswordResetRequest,
    RefreshTokenRequest,
    RegisterCredentials,
    UserPreference,
    UserPreferenceUpdatePayload,
} from "@/types"
import apiClient from "../lib/api-client"
import { AUTH_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY } from "@/constants"
import { PaginatedResponse } from "@/types/common.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// POST   /api/v1/accounts/auth/register/
// POST   /api/v1/accounts/auth/login/
// POST   /api/v1/accounts/auth/refresh/
// POST   /api/v1/accounts/auth/logout/
// POST   /api/v1/accounts/auth/password-reset/
// GET    /api/v1/accounts/users/                    (admin — paginated list)
// POST   /api/v1/accounts/users/admin_create/       (admin — create any role)
// GET    /api/v1/accounts/users/me/                 (self)
// PATCH  /api/v1/accounts/users/update_me/          (self)
// DELETE /api/v1/accounts/users/me/delete/          (self — soft, 30-day grace)
// POST   /api/v1/accounts/users/me/cancel-deletion/ (self — cancel pending deletion)
// GET    /api/v1/accounts/users/{id}/               (admin)
// PATCH  /api/v1/accounts/users/{id}/               (admin)
// DELETE /api/v1/accounts/users/{id}/               (super-admin — hard delete)
// POST   /api/v1/accounts/users/{id}/soft-delete/   (admin — 30-day grace)
// POST   /api/v1/accounts/users/{id}/cancel-deletion/(admin — cancel)

export const authService = {

    // ── Public auth ──────────────────────────────────────────────────────────

    async register(credentials: RegisterCredentials): Promise<AuthResponse> {
        return apiClient.post<AuthResponse>("/accounts/auth/register/", credentials)
    },

    async login(credentials: LoginCredentials): Promise<AuthResponse> {
        return apiClient.post<AuthResponse>("/accounts/auth/login/", credentials)
    },

    /** Exchange a refresh token for a new token pair. */
    async refreshToken(data?: RefreshTokenRequest): Promise<AuthTokens> {
        return apiClient.post<AuthTokens>("/accounts/auth/refresh/", data ?? {})
    },

    async logout(): Promise<void> {
        try {
            await apiClient.post("/accounts/auth/logout/")
        } finally {
            apiClient.clearTokens()
        }
    },

    async resetPassword(credential: PasswordResetRequest): Promise<{ detail: string }> {
        return apiClient.post("/accounts/auth/password-reset/", credential)
    },

    /** Step 3 of the password reset flow — verify the token and set a new password. */
    async confirmResetPassword(data: PasswordResetConfirmRequest): Promise<AuthResponse> {
        return apiClient.post<AuthResponse>("/accounts/auth/password-reset/confirm/", data)
    },

    // ── Self-service ─────────────────────────────────────────────────────────
    // GET /api/v1/accounts/users/me/preferences/
    // PATCH /api/v1/accounts/users/me/preferences/update/

    /**
     * Fetch the authenticated user's account.
     * Pass includeProfile=true to embed the role-specific profile sub-document.
     */
    async getMe(includeProfile = false): Promise<AuthUser> {
        return apiClient.get<AuthUser>("/accounts/users/me/", {
            params: includeProfile ? { include_profile: "true" } : undefined,
        })
    },

    async updateMe(
        data: Partial<Pick<AuthUser, "first_name" | "last_name" | "phone_number" | "department" | "avatar_url">>
    ): Promise<AuthUser> {
        return apiClient.patch<AuthUser>("/accounts/users/update_me/", data)
    },

    /** Request soft-deletion of own account (30-day grace period). */
    async deleteMe(): Promise<{ detail: string }> {
        return apiClient.delete("/accounts/users/me/delete/")
    },

    /** Cancel a pending self-deletion within the 30-day grace window. */
    async cancelDeleteMe(): Promise<{ detail: string }> {
        return apiClient.post("/accounts/users/me/cancel-deletion/")
    },

    /**
     * Fetch the authenticated user's personalisation preferences.
     * The row is auto-created with role-appropriate defaults if absent.
     */
    async getMyPreferences(): Promise<UserPreference> {
        return apiClient.get<UserPreference>("/accounts/users/me/preferences/")
    },

    /**
     * Partial-update the user's preferences.
     * JSON fields (privacy_settings, job_alert_preferences, dashboard_layout)
     * are deep-merged on the server — omitted keys are preserved.
     *
     * @example
     *   authService.updateMyPreferences({ theme: "dark" })
     *   authService.updateMyPreferences({ job_alert_preferences: { alerts_enabled: true } })
     */
    async updateMyPreferences(data: UserPreferenceUpdatePayload): Promise<UserPreference> {
        return apiClient.patch<UserPreference>("/accounts/users/me/preferences/update/", data)
    },

    // ── Admin user management ─────────────────────────────────────────────────

    async listUsers(params?: Record<string, unknown>): Promise<PaginatedResponse<AuthUser>> {
        return apiClient.get<PaginatedResponse<AuthUser>>("/accounts/users/", { params })
    },

    async getUser(id: string): Promise<AuthUser> {
        return apiClient.get<AuthUser>(`/accounts/users/${id}/`)
    },

    async adminCreateUser(data: AdminCreateUserRequest): Promise<AuthUser> {
        return apiClient.post<AuthUser>("/accounts/users/admin_create/", data)
    },

    async updateUser(id: string, data: Partial<AuthUser>): Promise<AuthUser> {
        return apiClient.patch<AuthUser>(`/accounts/users/${id}/`, data)
    },

    /** Admin schedules a 30-day soft-deletion for any user. */
    async adminSoftDeleteUser(id: string): Promise<{ detail: string }> {
        return apiClient.post(`/accounts/users/${id}/soft-delete/`)
    },

    /** Admin cancels a pending soft-deletion for any user. */
    async adminCancelDeletion(id: string): Promise<{ detail: string }> {
        return apiClient.post(`/accounts/users/${id}/cancel-deletion/`)
    },

    /** Super-admin hard-deletes a user from Django + Supabase (irreversible). */
    async adminHardDeleteUser(id: string): Promise<void> {
        return apiClient.delete(`/accounts/users/${id}/`)
    },

    // ── Client-side helpers ───────────────────────────────────────────────────

    getStoredUser(): AuthUser | null {
        if (typeof window === "undefined") return null
        const stored = localStorage.getItem(USER_KEY)
        if (!stored) return null
        try {
            return JSON.parse(stored) as AuthUser
        } catch {
            return null
        }
    },

    storeUser(user: AuthUser): void {
        if (typeof window !== "undefined") {
            localStorage.setItem(USER_KEY, JSON.stringify(user))
        }
    },

    isAuthenticated(): boolean {
        if (typeof window === "undefined") return false
        return !!localStorage.getItem(AUTH_TOKEN_KEY)
    },
}