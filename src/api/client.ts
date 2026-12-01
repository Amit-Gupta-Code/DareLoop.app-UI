import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "../store/authStore";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
const TOKEN_KEY = "access_token";

const API = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

/** Bare client for the refresh call, so it never goes through the interceptors below. */
const refreshClient = axios.create({
  baseURL: BASE_URL,
  headers: { Accept: "application/json" },
});

/** Refresh this many seconds before the access token actually expires. */
const REFRESH_LEEWAY_SECONDS = 60;

/** Auth endpoints that must never trigger a refresh-and-retry. */
const NO_REFRESH_PATHS = ["/auth/login", "/auth/register", "/auth/google", "/auth/refresh", "/auth/logout"];

function tokenExpiresWithin(token: string, seconds: number): boolean {
  try {
    const { exp } = JSON.parse(atob(token.split(".")[1]));
    return typeof exp === "number" && Date.now() >= (exp - seconds) * 1000;
  } catch {
    return false;
  }
}

let refreshInFlight: Promise<string | null> | null = null;

/**
 * Exchange the current (possibly expired) token for a fresh one.
 * The backend accepts expired tokens here for up to JWT_REFRESH_TTL (14 days).
 * Concurrent callers share one request. Resolves to the new token, or null.
 */
export function refreshAccessToken(): Promise<string | null> {
  const current = localStorage.getItem(TOKEN_KEY);
  if (!current) return Promise.resolve(null);

  refreshInFlight ??= refreshClient
    .post("/auth/refresh", null, { headers: { Authorization: `Bearer ${current}` } })
    .then(({ data }) => {
      const token: string | undefined = data?.data?.access_token;
      if (!token) return null;
      localStorage.setItem(TOKEN_KEY, token);
      return token;
    })
    .catch(() => null)
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

/** Session can't be recovered: sign the user out so RequireAuth sends them to /login. */
function endSession() {
  localStorage.removeItem(TOKEN_KEY);
  useAuthStore.getState().logout();
}

const isRefreshExempt = (url?: string) => !!url && NO_REFRESH_PATHS.some((p) => url.includes(p));

// Attach the token, refreshing it first when it is about to expire.
API.interceptors.request.use(async (config) => {
  let token = localStorage.getItem(TOKEN_KEY);

  if (token && !isRefreshExempt(config.url) && tokenExpiresWithin(token, REFRESH_LEEWAY_SECONDS)) {
    token = (await refreshAccessToken()) ?? token;
  }

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// On 401: refresh once and retry the original request; otherwise end the session.
API.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;

    if (error.response?.status !== 401 || !original || original._retried || isRefreshExempt(original.url)) {
      return Promise.reject(error);
    }

    original._retried = true;
    const token = await refreshAccessToken();
    if (!token) {
      if (useAuthStore.getState().isAuthenticated) endSession();
      return Promise.reject(error);
    }

    original.headers.Authorization = `Bearer ${token}`;
    return API(original);
  }
);

export default API;
