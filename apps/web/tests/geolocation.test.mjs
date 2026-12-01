import assert from "node:assert/strict";
import { test } from "node:test";
import { getCurrentLocation } from "../lib/geolocation.ts";

test("browser location capture", async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const setNavigator = (value) => Object.defineProperty(globalThis, "navigator", {
    configurable: true, value,
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "navigator", original);
    else delete globalThis.navigator;
  });

  await t.test("returns coordinates and the device timestamp", async () => {
    setNavigator({ geolocation: { getCurrentPosition(success, failure, options) {
      assert.equal(options.maximumAge, 0);
      assert.equal(options.timeout, 15000);
      success({ coords: { latitude: 28.61, longitude: 77.21 }, timestamp: 1800000000000 });
    } } });
    assert.deepEqual(await getCurrentLocation(), {
      latitude: 28.61, longitude: 77.21,
      recordedAt: new Date(1800000000000).toISOString(),
    });
  });

  for (const [code, message] of [[1, /permission was denied/], [2, /unavailable/], [3, /too long/]]) {
    await t.test(`handles browser error ${code}`, async () => {
      setNavigator({ geolocation: { getCurrentPosition(success, failure) { failure({ code }); } } });
      await assert.rejects(getCurrentLocation(), message);
    });
  }

  await t.test("handles browsers without geolocation", async () => {
    setNavigator({});
    await assert.rejects(getCurrentLocation(), /does not support location/);
  });
});
