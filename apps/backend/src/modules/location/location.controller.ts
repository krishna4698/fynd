import type { RequestHandler } from "express";
import {
  locationSchema,
  locationSettingsSchema,
  nearbyLocationSchema,
} from "./location.schema.js";
import {
  updateLocationSettings,
  getLocationSettings,
  saveLocation,
  getMyLocation,
  findNearbyUsers,
} from "./location.service.js";

export const patchLocationSettings: RequestHandler = async (req, res) => {
  const result = locationSettingsSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.issues[0]?.message ?? "Invalid settings" });
    return;
  }
  const settings = await updateLocationSettings(req.auth!.userId, result.data);
  res.json({ message: "Location settings updated", settings });
};

export const fetchLocationSettings: RequestHandler = async (req, res) => {
  const settings = await getLocationSettings(req.auth!.userId);
  res.json({ settings });
};

export const putMyLocation: RequestHandler = async (req, res) => {
  const result = locationSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.issues[0]?.message ?? "Invalid location" });
    return;
  }
  const location = await saveLocation(req.auth!.userId, result.data);
  res.json({ message: "Location saved", location });
};

export const fetchMyLocation: RequestHandler = async (req, res) => {
  const location = await getMyLocation(req.auth!.userId);
  res.json({ location });
};

export const postNearbyLocations: RequestHandler = async (req, res) => {
  const result = nearbyLocationSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      message: result.error.issues[0]?.message ?? "Enter a valid location and search distance",
    });
    return;
  }
  const resultData = await findNearbyUsers(req.auth!.userId, result.data);
  res.json(resultData);
};
