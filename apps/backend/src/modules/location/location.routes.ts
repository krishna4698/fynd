import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  patchLocationSettings,
  fetchLocationSettings,
  putMyLocation,
  fetchMyLocation,
  postNearbyLocations,
} from "./location.controller.js";

export const locationRouter: Router = Router();

locationRouter.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Too many requests. Please wait a moment" },
  }),
);

locationRouter.patch("/settings", patchLocationSettings);
locationRouter.get("/settings", fetchLocationSettings);
locationRouter.put("/me", putMyLocation);
locationRouter.get("/me", fetchMyLocation);
locationRouter.post("/nearby", postNearbyLocations);
