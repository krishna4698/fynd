import { prisma } from "db";
import type { LocationInput, LocationSettingsInput, NearbyLocationInput } from "./location.schema.js";

const LOCATION_LIFETIME_MS = 24 * 60 * 60 * 1000;

export class LocationError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "LocationError";
  }
}

export async function updateLocationSettings(userId: string, input: LocationSettingsInput) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.locationUpdatesEnabled !== undefined
        ? { locationUpdatesEnabled: input.locationUpdatesEnabled } : {}),
      ...(input.nearbyDiscoveryEnabled !== undefined
        ? { nearbyDiscoveryEnabled: input.nearbyDiscoveryEnabled } : {}),
    },
    select: { locationUpdatesEnabled: true, nearbyDiscoveryEnabled: true },
  });
}

export async function getLocationSettings(userId: string) {
  const settings = await prisma.user.findUnique({
    where: { id: userId },
    select: { locationUpdatesEnabled: true, nearbyDiscoveryEnabled: true },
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

type NearbyUser = {
  userId: string;
  username: string;
  fullName: string | null;
  photoUrl: string | null;
  visibility: "PUBLIC" | "PRIVATE";
  bio: string | null;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  recordedAt: Date;
};

export async function findNearbyUsers(userId: string, input: NearbyLocationInput) {
  const users = await prisma.$queryRaw<NearbyUser[]>`
    SELECT
      u."id" AS "userId", u."username", p."fullName", p."photoUrl",
      COALESCE(p."visibility"::text, 'PRIVATE') AS "visibility",
      CASE WHEN p."visibility" = 'PUBLIC' THEN p."bio" ELSE NULL END AS "bio",
      l."latitude", l."longitude",
      ST_Distance(
        ST_SetSRID(ST_MakePoint(l."longitude", l."latitude"), 4326)::geography,
        ST_SetSRID(ST_MakePoint(
          ${input.longitude}::double precision,
          ${input.latitude}::double precision
        ), 4326)::geography
      ) AS "distanceMeters",
      l."recordedAt"
    FROM "Location" l
    JOIN "User" u ON u."id" = l."userId"
    LEFT JOIN "UserProfile" p ON p."userId" = u."id"
    WHERE u."id" <> ${userId}::uuid
      AND u."nearbyDiscoveryEnabled" = true
      AND l."expiresAt" > NOW()
      AND ST_DWithin(
        ST_SetSRID(ST_MakePoint(l."longitude", l."latitude"), 4326)::geography,
        ST_SetSRID(ST_MakePoint(
          ${input.longitude}::double precision,
          ${input.latitude}::double precision
        ), 4326)::geography,
        ${input.radiusMeters}::double precision
      )
    ORDER BY "distanceMeters" ASC, u."id" ASC
    LIMIT 101
  `;
  return {
    users: users.slice(0, 100).map((user) => ({
      ...user,
      distanceMeters: Math.round(user.distanceMeters),
    })),
    truncated: users.length > 100,
  };
}