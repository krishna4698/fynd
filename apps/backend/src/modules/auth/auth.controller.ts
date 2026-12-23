import type { RequestHandler } from "express";
import { setAuthCookies, clearAuthCookies } from "../../utils/auth-cookies.js";
import { signupSchema, loginSchema } from "./auth.schema.js";
import { signup, login, refresh, AuthError } from "./auth.service.js";

export const registerUser: RequestHandler = async (req, res) => {
  const result = signupSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      message: "Invalid signup details",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  const user = await signup(result.data);
  res.status(201).json({ message: "Account created. Please log in.", user });
};

export const loginUser: RequestHandler = async (req, res) => {
  const result = loginSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      message: "Check your email and password",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  const resultData = await login(result.data);
  setAuthCookies(res, resultData);
  res.status(200).json({
    message: "Logged in successfully",
    user: resultData.user,
    accesToken: resultData.accessToken,
    refeshToken: resultData.refreshToken,
  });
};

export const refreshSession: RequestHandler = async (req, res) => {
  const rawToken = req.cookies?.refreshToken;
  if (typeof rawToken !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(rawToken)) {
    clearAuthCookies(res);
    res.status(401).json({ message: "Please sign in again." });
    return;
  }

  try {
    const result = await refresh(rawToken);
    setAuthCookies(res, result);
    res.json({ user: result.user });
  } catch (error) {
    if (error instanceof AuthError && error.status === 401) {
      clearAuthCookies(res);
    }
    throw error;
  }
};
