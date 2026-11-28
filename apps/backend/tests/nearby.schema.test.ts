import assert from "node:assert/strict";
import { test } from "node:test";
import { nearbyLocationSchema, locationSettingsSchema } from "../src/modules/location/location.schema.js";

test("nearby validates coordinates and bounded radius", () => {
  const input = { latitude: 0, longitude: 0, radiusMeters: 2000 };
  assert.deepEqual(nearbyLocationSchema.parse(input), input);
  for (const patch of [
    { latitude: 91 }, { longitude: -181 }, { radiusMeters: 0 },
    { radiusMeters: 10001 }, { radiusMeters: 1.5 },
    { radiusMeters: "2000" }, { userId: "other-user" },
  ]) {
    assert.equal(nearbyLocationSchema.safeParse({ ...input, ...patch }).success, false);
  }
});

test("discovery and update preferences can be changed independently", () => {
  assert.deepEqual(locationSettingsSchema.parse({ nearbyDiscoveryEnabled: false }), {
    nearbyDiscoveryEnabled: false,
  });
  assert.deepEqual(locationSettingsSchema.parse({ locationUpdatesEnabled: true }), {
    locationUpdatesEnabled: true,
  });
  assert.equal(locationSettingsSchema.safeParse({}).success, false);
  assert.equal(locationSettingsSchema.safeParse({ nearbyDiscoveryEnabled: "true" }).success, false);
  assert.equal(locationSettingsSchema.safeParse({ locationMode: "LIVE" }).success, false);
});
