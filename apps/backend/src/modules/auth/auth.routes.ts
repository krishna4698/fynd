import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../../config/env.js";
import { ACCESS_TOKEN_LIFETIME_SECONDS } from "../../utils/tokens.js";
import { signupSchema, loginSchema } from "./auth.schema.js";
import { signup, login, refresh, AuthError } from "./auth.service.js";

export const authRouter:Router = Router();

authRouter.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

const credentialsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many attempts. Please try again later." },
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many refresh requests. Please try again later." },
});

const refreshCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/auth",
} as const;

// authRouter.use((req, res, next) => {
//   const origin = req.get("origin");
//   if (origin && origin !== env.WEB_ORIGIN) {
//     res.status(403).json({ message: "Origin not allowed" });
//     return;
//   }
//   next();
// });

authRouter.post("/register", credentialsLimiter, async (req, res) => {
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
});

authRouter.post("/login", credentialsLimiter, async (req, res) => {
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
  res.cookie("accessToken", resultData.accessToken, {
    ...refreshCookieOptions,
    expires:15*60*60*1000;
  })
  res.cookie("refreshToken", resultData.refreshToken, {
    ...refreshCookieOptions,
    expires: resultData.expiresAt,
  });
  res.status(200).json({
    message: "Logged in successfully",
    user: resultData.user,
    accessToken: resultData.accessToken,
    // refreshtoken:resultData.refreshToken,
    expiresIn: ACCESS_TOKEN_LIFETIME_SECONDS,
  });
});

authRouter.post("/refresh", refreshLimiter, async (req, res) => {
  // if (req.get("origin") !== env.WEB_ORIGIN) {
  //   res.status(403).json({ message: "Origin not allowed" });
  //   return;
  // }

  const rawToken = req.cookies?.refreshToken;
  if (typeof rawToken !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(rawToken)) {
    res.clearCookie("refreshToken", refreshCookieOptions);
    res.status(401).json({ message: "Please sign in again." });
    return;
  }

  try {
    const result = await refresh(rawToken);
    res.cookie("refreshToken", result.refreshToken, {
      ...refreshCookieOptions,
      expires: result.expiresAt,
    });
    res.json({
      user: result.user,
      accessToken: result.accessToken,
      expiresIn: ACCESS_TOKEN_LIFETIME_SECONDS,
    });
  } catch (error) {
    if (error instanceof AuthError && error.status === 401) {
      res.clearCookie("refreshToken", refreshCookieOptions);
    }
    throw error;
  }
});

