import axios, { type InternalAxiosRequestConfig } from "axios";

export type AuthFields = { email: string; username?: string; password: string };
export type Session = { userId: string };
export const sessionQueryKey = ["auth", "session"] as const;

const options = {
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
  withCredentials: true,
  timeout: 15000,
  headers: { "X-FynD-Client": "web" },
};

// Login and refresh bypass the protected client's retry interceptor.
const authApi = axios.create(options);
export const api = axios.create(options);

type AuthRequest = InternalAxiosRequestConfig & {
  retried?: boolean;
  refreshVersion?: number;
};

let refreshPromise: Promise<void> | null = null;
let refreshVersion = 0;

function needsRefresh(error: unknown) {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) return false;
  const code = error.response.data?.code;
  return code === "ACCESS_TOKEN_MISSING" || code === "ACCESS_TOKEN_EXPIRED";
}

async function refreshCookies() {
  // A different tab (or a delayed 401) may already have fresh cookies.
  try {
    await authApi.get("/api/auth/me");
    return;
  } catch (error) {
    if (!needsRefresh(error)) throw error;
  }
  await authApi.post("/api/auth/refresh");
}

function refreshSession() {
  if (!refreshPromise) {
    const request = typeof navigator !== "undefined" && navigator.locks
      ? navigator.locks.request("fynd-refresh:" + options.baseURL, refreshCookies)
      : refreshCookies();

    refreshPromise = request
      .then(() => { refreshVersion++; })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

api.interceptors.request.use((config: AuthRequest) => {
  config.refreshVersion = refreshVersion;
  return config;
});

api.interceptors.response.use((response) => response, async (error: unknown) => {
  if (!axios.isAxiosError(error) || !needsRefresh(error)) throw error;

  const config = error.config as AuthRequest | undefined;
  if (!config || config.retried) throw error;

  config.retried = true;
  if (config.refreshVersion === refreshVersion) {
    await refreshSession();
  }
  return api.request(config);
});

export async function getCurrentSession(signal?: AbortSignal): Promise<Session | null> {
  try {
    const { data } = await api.get<Session>("/api/auth/me", { signal });
    return data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) return null;
    throw error;
  }
}

export function authErrorMessage(error: unknown) {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error ? error.message : "Unable to continue. Please try again.";
  }
  if (!error.response) {
    return error.code === "ECONNABORTED"
      ? "The request took too long. Please try again."
      : "Cannot reach FynD. Check your connection and try again.";
  }
  const message = error.response.data?.message;
  return typeof message === "string" ? message : "Unable to continue. Please try again.";
}

export async function submitAuth(mode: "signup" | "signin", fields: AuthFields) {
  try {
    if (mode === "signup") {
      await authApi.post("/api/auth/register", fields);
      return null;
    }
    const { data } = await authApi.post("/api/auth/login", {
      email: fields.email,
      password: fields.password,
    });
    if (typeof data?.user?.username !== "string") {
      throw new Error("Unable to complete sign in. Please try again.");
    }
    return data.user.username as string;
  } catch (error) {
    throw new Error(authErrorMessage(error));
  }
}
