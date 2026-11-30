import type { Coordinates } from "./locations";

export function getCurrentLocation() {
  return new Promise<Coordinates & { recordedAt: string }>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Your browser does not support location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        recordedAt: new Date(position.timestamp).toISOString(),
      }),
      (error) => reject(new Error(error.code === 1
        ? "Location permission was denied. Allow it in browser settings to try again."
        : error.code === 3 ? "Finding your location took too long. Please try again."
          : "Location is unavailable. Check your device location settings.")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}
