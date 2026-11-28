import { z } from "zod";

export const locationSettingsSchema = z.object({
  locationUpdatesEnabled: z.boolean().optional(),
  nearbyDiscoveryEnabled: z.boolean().optional(),
}).strict().refine(
  (value) => value.locationUpdatesEnabled !== undefined || value.nearbyDiscoveryEnabled !== undefined,
  "Choose a setting to update",
);

export type LocationSettingsInput = z.infer<typeof locationSettingsSchema>;

export const nearbyLocationSchema = z.object({
  latitude: z.number().min(-90, "Invalid latitude").max(90, "Invalid latitude"),
  longitude: z.number().min(-180, "Invalid longitude").max(180, "Invalid longitude"),
  radiusMeters: z.number().int("Distance must be a whole number")
    .min(1, "Distance must be greater than zero")
    .max(10_000, "Search within 10 km"),
}).strict();

export type NearbyLocationInput = z.infer<typeof nearbyLocationSchema>;

export const locationSchema = z.object({
  latitude: z.number().min(-90, "Invalid latitude").max(90, "Invalid latitude"),
  longitude: z.number().min(-180, "Invalid longitude").max(180, "Invalid longitude"),
  recordedAt: z.string()
    .datetime({ offset: true, message: "Send a valid location timestamp" })
    .transform((value) => new Date(value))
    // .refine((value) => value.getTime() >= Date.now() - 5 * 60 * 1000,
    //   "Location is too old. Get your current location again")
    // .refine((value) => value.getTime() <= Date.now() + 5 * 60 * 1000,
    //   "Check your device clock and try again"),
})
.strict();

export type LocationInput = z.infer<typeof locationSchema>;
