import type { RequestHandler } from "express";
import { profileIdSchema, updateProfileSchema } from "./profile.schema.js";
import { getProfile, updateProfile } from "./profile.service.js";

export const getMyProfile: RequestHandler = async (req, res) => {
  const profile = await getProfile(req.auth!.userId, req.auth!.userId);
  res.json({ profile });
};

export const updateMyProfile: RequestHandler = async (req, res) => {
  const result = updateProfileSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.issues[0]?.message ?? "Invalid profile details" });
    return;
  }

  const profile = await updateProfile(req.auth!.userId, result.data);
  res.json({ message: "Profile updated", profile });
};

export const getUserProfile: RequestHandler = async (req, res) => {
  const result = profileIdSchema.safeParse(req.params.userId);
  if (!result.success) {
    res.status(400).json({ message: "Invalid user ID" });
    return;
  }

  const profile = await getProfile(result.data, req.auth!.userId);
  res.json({ profile });
};
