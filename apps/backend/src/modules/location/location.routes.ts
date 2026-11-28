import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { locationSchema, locationSettingsSchema, nearbyLocationSchema } from "./location.schema.js";
import { updateLocationSettings, getLocationSettings, saveLocation, getMyLocation, findNearbyUsers } from "./location.service.js";

export const locationRouter: Router = Router();

locationRouter.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests. Please wait a moment" },
}));

locationRouter.patch("/settings", async (req, res) => {
  const result = locationSettingsSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.issues[0]?.message ?? "Invalid settings" });
    return;
  }
  const settings = await updateLocationSettings(req.auth!.userId, result.data);
  res.json({ message: "Location settings updated", settings });
});

locationRouter.get("/settings", async (req, res) => {
  const settings = await getLocationSettings(req.auth!.userId);
  res.json({ settings });
});

locationRouter.put("/me", async (req, res) => {
  const result = locationSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.issues[0]?.message ?? "Invalid location" });
    return;
  }
  const location = await saveLocation(req.auth!.userId, result.data);
  res.json({ message: "Location saved", location });
});

locationRouter.get("/me", async (req, res) => {
  const location = await getMyLocation(req.auth!.userId);
  res.json({ location });
});

locationRouter.post("/nearby", async (req, res) => {
  const result = nearbyLocationSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      message: result.error.issues[0]?.message ?? "Enter a valid location and search distance",
    });
    return;
  }
  const resultData = await findNearbyUsers(req.auth!.userId, result.data);
  res.json(resultData);
});
