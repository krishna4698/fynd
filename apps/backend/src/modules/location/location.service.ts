import { prisma } from "db";
import type { LocationInput } from "./location.schema.js";

const LOCATION_LIFETIME_MS = 24 * 60 * 60 * 1000;

export class LocationError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "LocationError";
  }
}

export async function updateLocationSettings(userId: string, locationUpdatesEnabled: boolean) {
  return prisma.user.update({
    where: { id: userId },
    data: { locationUpdatesEnabled },
    select: { locationUpdatesEnabled: true },
  });
}

export async function getLocationSettings(userId: string) {
  const settings = await prisma.user.findUnique({
    where: { id: userId },
    select: { locationUpdatesEnabled: true },
  });
  if (!settings) throw new LocationError(401, "Please log in again");
  return settings;
}

export async function saveLocation(userId: string, input: LocationInput) {
  return prisma.$transaction(async (tx) => {
    // Serialize position writes and settings changes for this user.
    const users = await tx.$queryRaw<{ locationUpdatesEnabled: boolean }[]>`
      SELECT "locationUpdatesEnabled" FROM "User"
      WHERE "id" = ${userId}::uuid FOR UPDATE
    `;
    const user = users[0];
    if (!user) throw new LocationError(401, "Please log in again");
    if (!user.locationUpdatesEnabled) {
      throw new LocationError(409, "Enable location updates before sending your location");
    }
    const existing = await tx.location.findUnique({ where: { userId } });
    if (existing) {
      const incomingTime = input.recordedAt.getTime();
      const savedTime = existing.recordedAt.getTime();
      if (incomingTime < savedTime) {
        throw new LocationError(409, "A newer location is already saved");
      }
      if (incomingTime === savedTime) {
        if (input.latitude === existing.latitude && input.longitude === existing.longitude) {
          return existing;
        }
        throw new LocationError(409, "Get your current location and try again");
      }
    }
    const data = {
      latitude: input.latitude,
      longitude: input.longitude,
      recordedAt: input.recordedAt,
      expiresAt: new Date(Date.now() + LOCATION_LIFETIME_MS),
    };
    return tx.location.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  });
}

export async function getMyLocation(userId: string) {
  return prisma.location.findUnique({ where: { userId } });
}
