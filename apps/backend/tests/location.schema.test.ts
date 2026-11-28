import assert from "node:assert/strict";
import { test } from "node:test";
import { locationSchema, locationSettingsSchema } from "../src/modules/location/location.schema.js";

test("settings only accept the explicit boolean preference", () => {
  assert.equal(locationSettingsSchema.parse({ locationUpdatesEnabled: false }).locationUpdatesEnabled, false);
  for (const body of [{}, { locationUpdatesEnabled: "true" }, { locationUpdatesEnabled: true, locationMode: "LIVE" }]) {
    assert.equal(locationSettingsSchema.safeParse(body).success, false);
  }
});

test("location validates coordinates and capture times without accepting user IDs", () => {
  const valid = { latitude: 0, longitude: 0, recordedAt: new Date().toISOString() };
  assert.ok(locationSchema.parse(valid).recordedAt instanceof Date);
  for (const patch of [
    { latitude: 91 }, { longitude: -181 }, { latitude: "12" },
    { recordedAt: new Date(Date.now() - 6 * 60 * 1000).toISOString() },
    { recordedAt: new Date(Date.now() + 60 * 1000).toISOString() },
    { recordedAt: "invalid" }, { userId: "someone-else" },
  ]) {
    assert.equal(locationSchema.safeParse({ ...valid, ...patch }).success, false);
  }
});
