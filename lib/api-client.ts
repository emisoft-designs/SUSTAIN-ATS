// src/services/api-client.ts
import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import { API_BASE_URL, AUTH_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY, USER_ID_KEY } from "@/constants";

// Must match the cookie name in proxy.ts (ACCESS_TOKEN_COOKIE).
const PROXY_COOKIE = process.env.NEXT_PUBLIC_ACCESS_TOKEN_COOKIE ?? "access_token";
// Simple cookie carrying the user's role — read by /dashboard/route.ts for server-side redirect.
const ROLE_COOKIE = "user_role";

// Keep in sync with proxy.ts — routes that require an authenticated session.
// On public routes a refresh failure silently clears tokens but does NOT redirect.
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
    resolve: (value: string) => void;
    reject: (reason: unknown) => void;
  }> = [];

  constructor() {
    this.instance = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        "Content-Type": "application/json",
      },
    });

    this.setupInterceptors();

    // On module init, sync the proxy-readable cookie from localStorage.
    // This covers page reloads where localStorage still has a valid token
    // but the session cookie has expired or was never written.
    this.syncCookies();
  }

  private setupInterceptors(): void {
    // Request interceptor: attach access token
    this.instance.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const token = this.getAccessToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error: AxiosError) => Promise.reject(error)
    );

    // Response interceptor: handle 401 and token refresh
    this.instance.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & {
          _retry?: boolean;
        };

        // Don't intercept auth endpoints — let login/register/refresh errors
        // propagate to the caller so real server messages reach the UI.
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
            return new Promise((resolve, reject) => {
              this.refreshQueue.push({ resolve, reject });
            }).then((token) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return this.instance(originalRequest);
            });
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            const refreshToken = this.getRefreshToken();
            if (!refreshToken) throw new Error("No refresh token");

            const response = await axios.post(`${API_BASE_URL}/accounts/auth/refresh/`, {
              refresh_token: refreshToken,
            });

            // Backend returns flat { access_token, refresh_token, ... }
            const { access_token } = response.data;
            this.setAccessToken(access_token);

            this.refreshQueue.forEach((p) => p.resolve(access_token));
            this.refreshQueue = [];

            originalRequest.headers.Authorization = `Bearer ${access_token}`;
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

  private getAccessToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(AUTH_TOKEN_KEY);
  }

  private getRefreshToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  // ── Cookie helpers ────────────────────────────────────────────────────────
  // The edge proxy (proxy.ts) and route handlers can only read cookies, not
  // localStorage.  We keep two client-set cookies in sync:
  //   PROXY_COOKIE  — presence signals "user is authenticated" to proxy.ts
  //   ROLE_COOKIE   — user's role string, read by /dashboard/route.ts to
  //                   redirect instantly to the correct role dashboard

  private syncCookies(): void {
    if (typeof window === "undefined") return
    const token = localStorage.getItem(AUTH_TOKEN_KEY)
    if (!token) return
    this.writeProxyCookie(token)
    try {
      const stored = localStorage.getItem(USER_KEY)
      if (stored) {
        const user = JSON.parse(stored) as { role?: string; id?: string }
        if (user.role) this.writeRoleCookie(user.role)
        // Restore user_id cookie so /dashboard/route.ts can build the ID-scoped URL
        if (user.id) this.writeUserCookie(user.id)
      }
    } catch { /* malformed stored user — cookies stay absent */ }
  }

  private writeProxyCookie(token: string): void {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${PROXY_COOKIE}=${token}; path=/${secure}; SameSite=Lax`;
  }

  private writeUserCookie(id: string): void {
    const secure = location.protocol === "https:" ? "; Secure" : ""
    document.cookie = `user_id=${id}; path=/${secure}; SameSite=Lax`
  }

  private eraseProxyCookie(): void {
    document.cookie = `${PROXY_COOKIE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  }

  private writeRoleCookie(role: string): void {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${ROLE_COOKIE}=${role}; path=/${secure}; SameSite=Lax`;
  }

  private eraseRoleCookie(): void {
    document.cookie = `${ROLE_COOKIE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  }

  // ── Public API ────────────────────────────────────────────────────────────

  /** Called by AuthProvider after login to write the role cookie. */
  setUserRole(role: string): void {
    if (typeof window !== "undefined") this.writeRoleCookie(role);
  }

  
  setUserId(id: string): void {
    if (typeof window !== "undefined") {
      localStorage.setItem(USER_ID_KEY, id)
      this.writeUserCookie(id)
    }
  }

  setAccessToken(token: string): void {
    if (typeof window !== "undefined") {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
      this.writeProxyCookie(token);
    }
  }

// In clearTokens(), add this line alongside where user_role is cleared:
// document.cookie = 'user_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
// localStorage.removeItem('sustain_user_id')
  setRefreshToken(token: string): void {
    if (typeof window !== "undefined") {
      localStorage.setItem(REFRESH_TOKEN_KEY, token);
    }
  }

 clearTokens(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(AUTH_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
    localStorage.removeItem(USER_ID_KEY)
    this.eraseProxyCookie()
    this.eraseRoleCookie()
    document.cookie = "user_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax"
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