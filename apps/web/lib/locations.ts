import axios from "axios";
import { api, getAccessToken } from "./auth";

export type Coordinates = { latitude: number; longitude: number };
export type SavedLocation = Coordinates & {
  recordedAt: string;
  expiresAt: string;
};
export type LocationSettings = {
  locationUpdatesEnabled: boolean;
  nearbyDiscoveryEnabled: boolean;
};
export type NearbyUser = Coordinates & {
  userId: string;
  username: string;
  fullName: string | null;
  photoUrl: string | null;
  visibility: "PUBLIC" | "PRIVATE";
  bio: string | null;
  distanceMeters: number;
  recordedAt: string;
};
export type NearbyResult = { users: NearbyUser[]; truncated: boolean };

function authorization() {
  const token = getAccessToken();
  if (!token) throw new Error("Your session has expired. Please sign in again.");
  return { Authorization: `Bearer ${token}` };
}

export async function getSettings(signal?: AbortSignal) {
  const { data } = await api.get<{ settings: LocationSettings }>(
    "/api/locations/settings", { headers: authorization(), signal },
  );
  return data.settings;
}

export async function updateSettings(settings: Partial<LocationSettings>) {
  const { data } = await api.patch<{ settings: LocationSettings }>(
    "/api/locations/settings", settings, { headers: authorization() },
  );
  return data.settings;
}

export async function getMyLocation(signal?: AbortSignal) {
  const { data } = await api.get<{ location: SavedLocation | null }>(
    "/api/locations/me", { headers: authorization(), signal },
  );
  return data.location;
}

export async function saveLocation(location: Coordinates & { recordedAt: string }) {
  const { data } = await api.put<{ location: SavedLocation }>(
    "/api/locations/me", location, { headers: authorization() },
  );
  return data.location;
}

export async function getNearbyUsers(center: Coordinates, radiusMeters: number, signal?: AbortSignal) {
  const { data } = await api.post<NearbyResult>(
    "/api/locations/nearby", { ...center, radiusMeters },
    { headers: authorization(), signal },
  );
  return data;
}

export function locationError(error: unknown) {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) return "Your session has expired. Please sign in again.";
    const message = error.response?.data?.message;
    if (typeof message === "string") return message;
    return error.response ? "Unable to complete the request. Please try again."
      : "Cannot reach FynD. Check your connection and try again.";
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
