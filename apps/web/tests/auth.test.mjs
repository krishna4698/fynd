import assert from "node:assert/strict";
import test from "node:test";
import axios from "axios";

let handler;
axios.defaults.adapter = (config) => handler(config);
const { api, getCurrentSession, submitAuth } = await import("../lib/auth.ts");

function response(config, data = {}) {
  return { config, data, status: 200, statusText: "OK", headers: {} };
}
function unauthorized(config, code = "ACCESS_TOKEN_EXPIRED") {
  return new axios.AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, null, {
    config, data: { code }, status: 401, statusText: "Unauthorized", headers: {},
  });
}
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test("login sends credentials but requires no token in the response", async () => {
  handler = async (config) => {
    assert.equal(config.url, "/api/auth/login");
    assert.equal(config.withCredentials, true);
    assert.equal(config.headers.get("X-FynD-Client"), "web");
    assert.equal(config.headers.has("Authorization"), false);
    assert.deepEqual(JSON.parse(config.data), { email: "test@example.com", password: "password" });
    return response(config, { user: { username: "tester" } });
  };
  assert.equal(await submitAuth("signin", {
    email: "test@example.com", password: "password", username: "not-for-login",
  }), "tester");
});

test("concurrent requests share one refresh and retry with cookies", async () => {
  const started = deferred();
  const finish = deferred();
  let valid = false;
  let refreshes = 0;
  handler = async (config) => {
    if (config.url === "/api/auth/refresh") {
      refreshes++;
      started.resolve();
      await finish.promise;
      valid = true;
      return response(config);
    }
    if (!valid) throw unauthorized(config);
    assert.equal(config.headers.has("Authorization"), false);
    return response(config, { ok: true });
  };
  const requests = Promise.all([api.get("/protected/a"), api.get("/protected/b")]);
  await started.promise;
  finish.resolve();
  const results = await requests;
  assert.equal(refreshes, 1);
  assert.equal(results.length, 2);
});

test("a delayed old 401 reuses the completed refresh", async () => {
  const delayed = deferred();
  const started = deferred();
  let refreshes = 0;
  let slowConfig;
  let valid = false;
  handler = async (config) => {
    if (config.url === "/slow" && !config.retried) {
      slowConfig = config;
      started.resolve();
      return delayed.promise;
    }
    if (config.url === "/api/auth/refresh") {
      refreshes++;
      valid = true;
      return response(config);
    }
    if (!valid) throw unauthorized(config);
    return response(config);
  };
  const slow = api.get("/slow");
  await started.promise;
  await api.get("/fast");
  delayed.reject(unauthorized(slowConfig));
  await slow;
  assert.equal(refreshes, 1);
});

test("a retry that still gets 401 stops without another refresh", async () => {
  let refreshes = 0;
  let protectedCalls = 0;
  handler = async (config) => {
    if (config.url === "/api/auth/refresh") {
      refreshes++;
      return response(config);
    }
    if (config.url === "/protected") protectedCalls++;
    throw unauthorized(config);
  };
  await assert.rejects(api.get("/protected"));
  assert.equal(refreshes, 1);
  assert.equal(protectedCalls, 2);
});

test("invalid signatures and revoked sessions do not trigger refresh", async () => {
  for (const code of ["ACCESS_TOKEN_INVALID", "SESSION_ENDED"]) {
    let calls = 0;
    handler = async (config) => { calls++; throw unauthorized(config, code); };
    await assert.rejects(api.get("/protected"));
    assert.equal(calls, 1);
  }
});

test("failed refresh is not recursively intercepted; bootstrap becomes signed out", async () => {
  let refreshes = 0;
  handler = async (config) => {
    if (config.url === "/api/auth/refresh") {
      refreshes++;
      throw unauthorized(config, "SESSION_ENDED");
    }
    throw unauthorized(config, "ACCESS_TOKEN_MISSING");
  };
  assert.equal(await getCurrentSession(), null);
  assert.equal(refreshes, 1);
});

test("network failure is surfaced and a later request can recover", async () => {
  let fail = true;
  let valid = false;
  let refreshes = 0;
  handler = async (config) => {
    if (config.url === "/api/auth/refresh") {
      refreshes++;
      if (fail) throw new axios.AxiosError("Offline", "ERR_NETWORK", config);
      valid = true;
      return response(config);
    }
    if (!valid) throw unauthorized(config);
    return response(config, { userId: "user-1" });
  };
  await assert.rejects(getCurrentSession(), { code: "ERR_NETWORK" });
  fail = false;
  assert.deepEqual(await getCurrentSession(), { userId: "user-1" });
  assert.equal(refreshes, 2);
});

test("cancelled requests do not replay after a shared refresh", async () => {
  const started = deferred();
  const finish = deferred();
  const controller = new AbortController();
  let protectedCalls = 0;
  handler = async (config) => {
    if (config.url === "/api/auth/refresh") {
      started.resolve();
      await finish.promise;
      return response(config);
    }
    if (config.url === "/protected") protectedCalls++;
    throw unauthorized(config);
  };
  const request = api.get("/protected", { signal: controller.signal });
  const rejected = assert.rejects(request, { code: "ERR_CANCELED" });
  await started.promise;
  controller.abort();
  finish.resolve();
  await rejected;
  assert.equal(protectedCalls, 1);
});

test("separate tabs serialize through Web Locks and recheck updated cookies", async () => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  let lockQueue = Promise.resolve();
  let locks = 0;
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: {
    locks: { request: (_name, callback) => {
      locks++;
      const result = lockQueue.then(callback);
      lockQueue = result.catch(() => {});
      return result;
    } },
  } });
  try {
    const secondTab = await import("../lib/auth.ts?second-tab");
    let valid = false;
    let refreshes = 0;
    handler = async (config) => {
      if (config.url === "/api/auth/refresh") {
        refreshes++;
        valid = true;
        return response(config);
      }
      if (!valid) throw unauthorized(config);
      return response(config);
    };
    await Promise.all([api.get("/protected"), secondTab.api.get("/protected")]);
    assert.equal(refreshes, 1);
    assert.equal(locks, 2);
  } finally {
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    else delete globalThis.navigator;
  }
});
