import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { registerUser, loginUser, refreshSession } from "./auth.controller.js";

export const authRouter: Router = Router();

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

authRouter.post("/register", credentialsLimiter, registerUser);
authRouter.post("/login", credentialsLimiter, loginUser);
authRouter.post("/refresh", refreshLimiter, refreshSession);
