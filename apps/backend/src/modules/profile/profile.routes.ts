import { Router } from "express";
import {
  getMyProfile,
  updateMyProfile,
  getUserProfile,
} from "./profile.controller.js";

export const profileRouter: Router = Router();

profileRouter.get("/", getMyProfile);
profileRouter.patch("/update", updateMyProfile);
profileRouter.get("/:userId", getUserProfile);
