import { env } from "./config/env.js";
import express from "express";
import type { ErrorRequestHandler, Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authRouter } from "./modules/auth/auth.routes.js";
import { AuthError } from "./modules/auth/auth.service.js";
import { requireAuth } from "./middleware/auth.middleware.js";
import { locationRouter } from "./modules/location/location.routes.js";
import { LocationError } from "./modules/location/location.service.js";
import { profileRouter } from "./modules/profile/profile.routes.js";
import { ProfileError } from "./modules/profile/profile.service.js";
// import { requireBrowserClient } from "./middleware/browser-client.middleware.js";

export const app: Express = express();

app.use(cors({
  origin: new URL(env.WEB_ORIGIN).origin,
  credentials: true,
  allowedHeaders: ["Content-Type", "X-FynD-Client"],
}));
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());  
// app.use("/api", requireBrowserClient);
app.use("/api/auth", authRouter);
app.use("/api/locations", requireAuth, locationRouter);
app.use("/api/userprofile", requireAuth, profileRouter);

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ userId: req.auth!.userId });
});

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (error instanceof AuthError || error instanceof LocationError || error instanceof ProfileError) {
    res.status(error.status).json({ message: error.message });
    return;
  }

  const status = typeof error === "object" && error !== null && "status" in error
    ? error.status
    : undefined;

  if (typeof status === "number" && status >= 400 && status < 500) {
    res.status(status).json({ message: "Invalid request" });
    return;
  }

  // Never return database errors or log credentials/request bodies.
  console.error("Request failed", {
    errorType: error instanceof Error ? error.name : "UnknownError",
  });
  res.status(500).json({ message: "Something went wrong" });
};

app.use(errorHandler);
