// lib/api-client.ts
//
// BFF (Backend-for-Frontend) authentication — no JWT stored in JS-accessible storage.
//
// Token model:
//   • access_token  — httpOnly Secure cookie set by the Django backend.
//                     Axios sends it automatically via withCredentials: true.
//                     JavaScript cannot read it — XSS proof.
//   • refresh_token — httpOnly Secure cookie (same rules).
//   • session_exp   — non-httpOnly cookie (timestamp only, no token).
//                     Written by the backend alongside the JWT cookies.
//                     Readable by JS so the client can detect expiry without
//                     ever decoding the JWT itself.
//
// Routing metadata (user_role, user_id) — non-httpOnly cookies written by the
// frontend after login. Not secrets — used by proxy.ts (edge route guard) and
// /dashboard/route.ts (role-scoped redirect) only.
//
// Refresh strategy — two layers, ordered cheapest-first:
//   1. Proactive (request interceptor): reads session_exp cookie (~1 µs).
//      If within PROACTIVE_REFRESH_THRESHOLD seconds of expiry and not already
//      refreshing, fires /auth/refresh/ before the request proceeds.
//      Benefit: eliminates the 401 → refresh → retry round-trip for browser UX.
//   2. Reactive (response interceptor): catches any 401 that slips through
//      (e.g. clock skew, server-side revocation, cold-start after tab sleep).
//      Same queue mechanism as before — concurrent requests are held until
//      the single refresh resolves.

import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import { API_BASE_URL } from "@/constants";

// Non-sensitive routing cookie — read by proxy.ts to gate protected routes
// and by /dashboard/route.ts to build the ID-scoped redirect URL.
const ROLE_COOKIE = "user_role";

// Non-httpOnly session expiry hint — Unix timestamp (seconds) written by the
// backend in _set_auth_cookies alongside the httpOnly JWT cookies.
// Name must stay in sync with SESSION_EXP_COOKIE in apps/users/views.py.
const SESSION_EXP_COOKIE = "session_exp";

// Proactively refresh when fewer than this many seconds remain on the token.
// 5 minutes gives ample margin for slow connections and Celery task callbacks.
const PROACTIVE_REFRESH_THRESHOLD = 5 * 60;

// Max-Age for routing cookies — match the backend refresh token lifetime (7 days)
// so they survive browser restarts for the same duration as the session.
const ROUTING_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

// Keep in sync with proxy.ts — routes that require an authenticated session.
const PROTECTED_PREFIXES = [
  "/candidate",
  "/recruiter",
  "/interviewer",
  "/admin",
  "/board",
  "/dashboard",
];

// Auth endpoints whose 401s should propagate to the caller unchanged.
const AUTH_ENDPOINTS = [
  "/accounts/auth/login/",
  "/accounts/auth/register/",
  "/accounts/auth/refresh/",
  "/accounts/auth/logout/",
];

// ── Cookie helpers (module-level, no class needed) ────────────────────────

/** Parse a single cookie value by name from document.cookie. */
function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((c) => c.startsWith(name + "="));
  return match ? decodeURIComponent(match.split("=")[1]) : null;
}

/**
 * Return the number of seconds remaining on the current access token, or
 * null if the session_exp cookie is absent / unparseable.
 *
 * Zero-cost: just a string split + parseInt.  No network, no crypto.
 */
function sessionSecondsRemaining(): number | null {
  const raw = getCookie(SESSION_EXP_COOKIE);
  if (!raw) return null;
  const exp = parseInt(raw, 10);
  if (isNaN(exp)) return null;
  return exp - Math.floor(Date.now() / 1000);
}

class ApiClient {
  private instance: AxiosInstance;
  private isRefreshing = false;
  private refreshQueue: Array<{
    resolve: () => void;
    reject: (reason: unknown) => void;
  }> = [];

  constructor() {
    this.instance = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      withCredentials: true,   // send httpOnly JWT cookies on every request
      headers: {
        "Content-Type": "application/json",
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // ── Request interceptor: proactive token refresh ──────────────────────
    // Checks session_exp before each request. If the token is within
    // PROACTIVE_REFRESH_THRESHOLD seconds of expiry, refreshes proactively.
    // This avoids the 401 → refresh → retry cycle for normal browser usage.
    //
    // Cost when token is fresh: ~1 µs (cookie string split + parseInt).
    // Cost when refresh is needed: one /auth/refresh/ round-trip, same as
    // the reactive path — but it happens before the original request,
    // so the user never sees a failed API call.
    this.instance.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        // Skip proactive refresh for auth endpoints to avoid loops.
        const isAuthEndpoint = AUTH_ENDPOINTS.some((ep) =>
          config.url?.includes(ep)
        );
        if (isAuthEndpoint) return config;

        const remaining = sessionSecondsRemaining();

        // No session_exp cookie → either not logged in or legacy session.
        // Let the request proceed; the response interceptor handles 401s.
        if (remaining === null) return config;

        // Token still has plenty of time — proceed immediately.
        if (remaining > PROACTIVE_REFRESH_THRESHOLD) return config;

        // Token is stale or within the threshold window.
        // If a refresh is already in-flight, wait for it.
        if (this.isRefreshing) {
          await new Promise<void>((resolve, reject) => {
            this.refreshQueue.push({ resolve, reject });
          });
          return config;
        }

        // Kick off a proactive refresh.
        this.isRefreshing = true;
        try {
          await axios.post(
            `${API_BASE_URL}/accounts/auth/refresh/`,
            {},
            { withCredentials: true }
          );
          this.refreshQueue.forEach((p) => p.resolve());
          this.refreshQueue = [];
        } catch {
          // Refresh failed — clear the stale session and let the request
          // proceed; it will receive a 401 which the response interceptor
          // handles (redirect to sign-in).
          this.refreshQueue.forEach((p) => p.reject(new Error("refresh_failed")));
          this.refreshQueue = [];
          this.clearTokens();
        } finally {
          this.isRefreshing = false;
        }

        return config;
      },
      (error) => Promise.reject(error)
    );

    // ── Response interceptor: reactive 401 refresh ────────────────────────
    // Catches any 401 that slips through the proactive check (e.g. clock skew,
    // server-side revocation, browser woke from sleep with stale session_exp).
    this.instance.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & {
          _retry?: boolean;
        };

        const isAuthEndpoint = AUTH_ENDPOINTS.some((ep) =>
          originalRequest.url?.includes(ep)
        );

        if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
          if (this.isRefreshing) {
            return new Promise<void>((resolve, reject) => {
              this.refreshQueue.push({ resolve, reject });
            }).then(() => this.instance(originalRequest));
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            // Empty body — the refresh_token httpOnly cookie is sent automatically.
            await axios.post(
              `${API_BASE_URL}/accounts/auth/refresh/`,
              {},
              { withCredentials: true }
            );

            this.refreshQueue.forEach((p) => p.resolve());
            this.refreshQueue = [];

            return this.instance(originalRequest);
          } catch (refreshError) {
            this.refreshQueue.forEach((p) => p.reject(refreshError));
            this.refreshQueue = [];
            this.clearTokens();
            if (typeof window !== "undefined") {
              const onProtectedRoute = PROTECTED_PREFIXES.some((prefix) =>
                window.location.pathname.startsWith(prefix)
              );
              if (onProtectedRoute) {
                window.location.href = "/sign-in";
              }
            }
            return Promise.reject(refreshError);
          } finally {
            this.isRefreshing = false;
          }
        }

        return Promise.reject(this.normalizeError(error));
      }
    );
  }

  // ── Routing cookie helpers ────────────────────────────────────────────────
  // These write non-sensitive routing metadata (role, user_id) as regular
  // (non-httpOnly) cookies.  They are NOT JWTs — they only exist so that:
  //   • proxy.ts  can check session presence at the edge without JS
  //   • /dashboard/route.ts  can build the correct ID-scoped redirect URL
  // Both are given Max-Age = 7 days so they survive browser restarts.

  private writeRoleCookie(role: string): void {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${ROLE_COOKIE}=${role}; path=/; Max-Age=${ROUTING_COOKIE_MAX_AGE}${secure}; SameSite=Lax`;
  }

  private writeUserCookie(id: string): void {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `user_id=${id}; path=/; Max-Age=${ROUTING_COOKIE_MAX_AGE}${secure}; SameSite=Lax`;
  }

  private eraseRoleCookie(): void {
    document.cookie = `${ROLE_COOKIE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  }

  // ── Public API ────────────────────────────────────────────────────────────

  /** Write the user_role routing cookie after login. */
  setUserRole(role: string): void {
    if (typeof window !== "undefined") this.writeRoleCookie(role);
  }

  /** Write the user_id routing cookie after login. */
  setUserId(id: string): void {
    if (typeof window !== "undefined") this.writeUserCookie(id);
  }

  /**
   * Erase routing cookies on logout.
   * The backend clears the httpOnly JWT + session_exp cookies via Set-Cookie.
   * This method only needs to clear the JS-writable routing cookies.
   */
  clearTokens(): void {
    if (typeof window !== "undefined") {
      this.eraseRoleCookie();
      document.cookie = "user_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
      // session_exp is written/cleared by the backend — no JS erasure needed,
      // but we proactively clear it here so the request interceptor stops
      // triggering after logout (avoids one unnecessary refresh attempt).
      document.cookie = "session_exp=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
    }
  }

  private normalizeError(error: AxiosError): {
    message: string;
    status: number;
    data: unknown;
  } {
    const data = error.response?.data as Record<string, unknown> | undefined;

    // Extract a human-readable string from common DRF/backend error shapes.
    // We guard with typeof checks because TypeScript casts don't enforce at runtime —
    // `detail` could be an array (field-level DRF errors) or a nested object.
    const toStr = (v: unknown): string | null => {
      if (typeof v === "string" && v) return v;
      if (Array.isArray(v) && typeof v[0] === "string") return v[0];
      return null;
    };

    const message =
      toStr(data?.message) ??
      toStr(data?.detail) ??
      error.message ??
      "An unexpected error occurred";

    return {
      message,
      status: error.response?.status || 500,
      data: error.response?.data,
    };
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.instance.get<T>(url, config);
    return response.data;
  }

  async post<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await this.instance.post<T>(url, data, config);
    return response.data;
  }

  async put<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await this.instance.put<T>(url, data, config);
    return response.data;
  }

  async patch<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await this.instance.patch<T>(url, data, config);
    return response.data;
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.instance.delete<T>(url, config);
    return response.data;
  }
}

export const apiClient = new ApiClient();
export default apiClient;