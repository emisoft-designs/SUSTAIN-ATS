// src/services/api-client.ts
//
// Cookie-only authentication — no JWT stored in localStorage.
// The Django backend sets httpOnly Secure cookies (access_token, refresh_token)
// on every login / refresh response.  withCredentials: true makes Axios
// include those cookies on every request automatically.
//
// Routing metadata (user_role, user_id) is stored in non-httpOnly cookies so
// that the Next.js edge proxy (proxy.ts) and /dashboard/route.ts can read them
// without touching the JWT at all.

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
    // No request interceptor — the browser sends httpOnly cookies automatically.

    // Response interceptor: handle 401 with cookie-based token refresh
    this.instance.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & {
          _retry?: boolean;
        };

        // Let auth endpoint errors propagate — real server messages reach the UI.
        const AUTH_ENDPOINTS = [
          "/accounts/auth/login/",
          "/accounts/auth/register/",
          "/accounts/auth/refresh/",
          "/accounts/auth/logout/",
        ];
        const isAuthEndpoint = AUTH_ENDPOINTS.some((ep) =>
          originalRequest.url?.includes(ep)
        );

        if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
          if (this.isRefreshing) {
            // Queue concurrent requests until the refresh completes
            return new Promise<void>((resolve, reject) => {
              this.refreshQueue.push({ resolve, reject });
            }).then(() => this.instance(originalRequest));
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            // Empty body — the refresh_token httpOnly cookie is sent automatically.
            // The backend reads it, validates it, and responds with Set-Cookie
            // headers that update both httpOnly cookies in the browser.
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
   * The backend clears the httpOnly JWT cookies via Set-Cookie on the logout response.
   */
  clearTokens(): void {
    if (typeof window !== "undefined") {
      this.eraseRoleCookie();
      document.cookie = "user_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
    }
  }

  private normalizeError(error: AxiosError): {
    message: string;
    status: number;
    data: unknown;
  } {
    return {
      message:
        (error.response?.data as Record<string, string>)?.detail ||
        error.message ||
        "An unexpected error occurred",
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