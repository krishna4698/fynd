import type { Response } from "express";
import { env } from "../config/env.js";
import { ACCESS_TOKEN_LIFETIME_SECONDS } from "./tokens.js";

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
} as const;

type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
};

export function setAuthCookies(res: Response, tokens: AuthTokens) {
  res.cookie("accessToken", tokens.accessToken, {
    ...cookieOptions,
    path: "/api",
    maxAge: Math.max(0, Math.min(
      ACCESS_TOKEN_LIFETIME_SECONDS * 1000,
      tokens.expiresAt.getTime() - Date.now(),
    )),
  });
  res.cookie("refreshToken", tokens.refreshToken, {
    ...cookieOptions,
    path: "/api/auth",
    expires: tokens.expiresAt,
  });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie("accessToken", { ...cookieOptions, path: "/api" });
  res.clearCookie("refreshToken", { ...cookieOptions, path: "/api/auth" });
}
