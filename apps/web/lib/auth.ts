import axios from "axios";

export type AuthFields = { email: string; username?: string; password: string };

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
  withCredentials: true,
  timeout: 15000,
});

type Session = { accessToken: string; expiresAt: number; username: string };

// Reload requires login until the backend refresh endpoint is implemented.
let session: Session | null = null;
export function saveSession(value: Session) { session = value; }
export function getAccessToken() {
  if (!session || session.expiresAt <= Date.now()) return null;
  return session.accessToken;
}

export async function submitAuth(mode: "signup" | "signin", fields: AuthFields) {
  const response = await api.post(`/api/auth/${mode === "signup" ? "register" : "login"}`, fields)
    .catch((error: unknown) => {
      if (!axios.isAxiosError(error)) throw error;
      if (!error.response) {
        throw new Error(error.code === "ECONNABORTED"
          ? "The request took too long. Please try again."
          : "Cannot reach FynD. Check your connection and try again.");
      }
      const message = error.response.data?.message;
      throw new Error(typeof message === "string" ? message : (error.response.status === 429
      ? "Too many attempts. Please try again later."
      : "Unable to continue. Please try again."));
    });
  const data = response.data;
  if (mode === "signin") {
    if (typeof data?.accessToken !== "string" || typeof data?.expiresIn !== "number" ||
      !Number.isFinite(data.expiresIn) || data.expiresIn <= 0 || typeof data?.user?.username !== "string") {
      throw new Error("Unable to complete sign in. Please try again.");
    }
    saveSession({ accessToken: data.accessToken,
      expiresAt: Date.now() + data.expiresIn * 1000, username: data.user.username });
    return data.user.username as string;
  }
  return null;
}
