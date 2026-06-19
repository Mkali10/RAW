import axios, { AxiosError } from "axios";
import type {
  SearchResponse, SuggestResponse, TrendingResponse,
  AuthTokens, User, SearchFilters, AdminStats
} from "../types";

const BASE_URL = process.env.REACT_APP_API_URL || "/api";

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

// ── Auth token injection ──────────────────────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Auto-refresh on 401 ───────────────────────────────────────────────────────
api.interceptors.response.use(
  (res) => res,
  async (err: AxiosError) => {
    const original = err.config as any;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refresh = sessionStorage.getItem("refresh_token");
      if (refresh) {
        try {
          const { data } = await axios.post<AuthTokens>(`${BASE_URL}/auth/refresh`, null, {
            params: { refresh_token: refresh },
          });
          sessionStorage.setItem("access_token", data.access_token);
          sessionStorage.setItem("refresh_token", data.refresh_token);
          original.headers.Authorization = `Bearer ${data.access_token}`;
          return api(original);
        } catch {
          sessionStorage.clear();
          window.location.href = "/";
        }
      }
    }
    return Promise.reject(err);
  }
);

// ── Search ─────────────────────────────────────────────────────────────────────
export const searchAPI = {
  search: (q: string, page: number, filters: SearchFilters) =>
    api.get<SearchResponse>("/search", {
      params: { q, page, per_page: 10, ...filters },
    }).then((r) => r.data),

  suggest: (q: string, lang = "en") =>
    api.get<SuggestResponse>("/search/suggest", { params: { q, lang } }).then((r) => r.data),

  trending: (period = "24h") =>
    api.get<TrendingResponse>("/search/trending", { params: { period } }).then((r) => r.data),

  click: (page_id: number, query: string, position: number, session_id?: string) =>
    api.post("/search/click", { page_id, query, position, session_id }).then((r) => r.data),
};

// ── Auth ───────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (email: string, password: string, full_name?: string) =>
    api.post<User>("/auth/register", { email, password, full_name }).then((r) => r.data),

  login: (email: string, password: string) =>
    api.post<AuthTokens>("/auth/login", { email, password }).then((r) => r.data),

  logout: (refresh_token: string) =>
    api.post("/auth/logout", null, { params: { refresh_token } }),

  me: () => api.get<User>("/auth/me").then((r) => r.data),

  updatePreferences: (prefs: Partial<{ theme: string; language: string; safe_search: boolean }>) =>
    api.patch<User>("/auth/preferences", prefs).then((r) => r.data),
};

// ── Admin ─────────────────────────────────────────────────────────────────────
export const adminAPI = {
  stats: () => api.get<AdminStats>("/admin/stats").then((r) => r.data),

  indexUrl: (url: string, priority = 5) =>
    api.post("/admin/index", { url, priority }).then((r) => r.data),

  removePage: (page_id: number) =>
    api.delete(`/admin/page/${page_id}`).then((r) => r.data),

  listPages: (page = 1, domain?: string) =>
    api.get("/admin/pages", { params: { page, domain } }).then((r) => r.data),

  listUsers: (page = 1) =>
    api.get("/admin/users", { params: { page } }).then((r) => r.data),

  reindex: () => api.post("/admin/reindex").then((r) => r.data),
};

// ── Analytics ─────────────────────────────────────────────────────────────────
export const analyticsAPI = {
  topQueries: (period = "24h", limit = 20) =>
    api.get("/analytics/queries/top", { params: { period, limit } }).then((r) => r.data),

  zeroResults: (period = "24h") =>
    api.get("/analytics/queries/zero-results", { params: { period } }).then((r) => r.data),

  volume: (period = "24h") =>
    api.get("/analytics/volume", { params: { period } }).then((r) => r.data),

  performance: () => api.get("/analytics/performance").then((r) => r.data),
};
