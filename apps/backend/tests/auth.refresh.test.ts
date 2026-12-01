import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";

process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/unused_refresh_test";
process.env.JWT_ACCESS_SECRET = "test-only-secret-with-at-least-32-characters";
process.env.WEB_ORIGIN = "http://localhost:3000";
process.env.NODE_ENV = "test";

test("refresh service and endpoint without a database connection", async (t) => {
  const { prisma } = await import("db");
  const { refresh, AuthError } = await import("../src/modules/auth/auth.service.js");
  const { hashRefreshToken } = await import("../src/utils/tokens.js");
  const { default: jwt } = await import("jsonwebtoken");
  const originalTransaction = prisma.$transaction;
  const rawToken = "a".repeat(43);
  const expiresAt = new Date(Date.now() + 86400000);
  const user = { id: "57b52f8f-f99b-45b9-b5ed-4fc479408d3c", username: "tester", email: "tester@example.com", createdAt: new Date() };
  const sessionId = "fbec3bd1-926e-4d13-bda8-33759dd983cc";
  let scenario = "valid";
  let events: string[] = [];
  let created: { tokenHash: string; sessionId: string; expiresAt: Date } | undefined;
  const tx = {
    session: {
      updateMany: async () => { events.push("lock"); return { count: scenario === "inactive" ? 0 : 1 }; },
      update: async () => { events.push("revoke-session"); },
    },
    refreshToken: {
      findUnique: async ({ where }: { where: { tokenHash?: string; id?: string } }) => {
        if (where.tokenHash) {
          assert.equal(where.tokenHash, hashRefreshToken(rawToken));
          return scenario === "missing" ? null : { id: "token-id", sessionId };
        }
        assert.ok(events.includes("lock"));
        return {
          id: "token-id", sessionId, expiresAt: scenario === "expired" ? new Date(0) : expiresAt,
          consumedAt: scenario === "reused" ? new Date() : null,
          revokedAt: scenario === "revoked" ? new Date() : null,
          session: { id: sessionId, userId: user.id, user, expiresAt },
        };
      },
      update: async () => { events.push("consume"); },
      updateMany: async () => { events.push("revoke-tokens"); },
      create: async ({ data }: { data: NonNullable<typeof created> }) => {
        if (scenario === "database-error") throw new Error("Database unavailable");
        events.push("create"); created = data;
      },
    },
  };
  prisma.$transaction = (async (callback: (value: typeof tx) => Promise<unknown>) => {
    const result = await callback(tx);
    events.push("commit");
    return result;
  }) as typeof prisma.$transaction;
  t.after(() => { prisma.$transaction = originalTransaction; });

  await t.test("rotates tokens and preserves session and expiry", async () => {
    const result = await refresh(rawToken);
    assert.deepEqual(events, ["lock", "consume", "create", "commit"]);
    assert.notEqual(result.refreshToken, rawToken);
    assert.equal(created?.tokenHash, hashRefreshToken(result.refreshToken));
    assert.equal(created?.sessionId, sessionId);
    assert.equal(result.expiresAt, expiresAt);
    assert.equal(created?.expiresAt, expiresAt);
    const claims = jwt.verify(result.accessToken, process.env.JWT_ACCESS_SECRET!, {
      algorithms: ["HS256"], issuer: "fynd-api", audience: "fynd-client",
    });
    assert.ok(typeof claims !== "string");
    assert.equal(claims.sid, sessionId);
    assert.equal(claims.sub, user.id);
    assert.equal(claims.exp! - claims.iat!, 900);
  });

  for (const name of ["missing", "inactive", "expired", "reused", "revoked"]) {
    await t.test(`rejects ${name} token/session`, async () => {
      scenario = name; events = [];
      await assert.rejects(refresh(rawToken), (error: unknown) => error instanceof AuthError && error.status === 401);
      assert.equal(events.includes("create"), false);
      if (name === "reused" || name === "revoked") {
        assert.deepEqual(events, ["lock", "revoke-session", "revoke-tokens", "commit"]);
      }
    });
  }

  const { default: express } = await import("express");
  const { default: cookieParser } = await import("cookie-parser");
  const { authRouter } = await import("../src/modules/auth/auth.routes.js");
  const { requireBrowserClient } = await import("../src/middleware/browser-client.middleware.js");
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(requireBrowserClient);
  app.use("/api/auth", authRouter);
  app.use(((error, req, res, next) => {
    res.status(error instanceof AuthError ? error.status : 500).json({ message: error.message });
  }) as import("express").ErrorRequestHandler);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/api/auth/refresh`;
  const post = (cookie = `refreshToken=${rawToken}`, origin = process.env.WEB_ORIGIN!) => fetch(url, {
    method: "POST", headers: { Cookie: cookie, Origin: origin, "X-FynD-Client": "web" },
  });

  await t.test("login stores both tokens in cookies rather than JSON", async () => {
    const { default: bcrypt } = await import("bcrypt");
    const passwordHash = await bcrypt.hash("test-password", 4);
    const originalFind = prisma.user.findUnique;
    const originalCreate = prisma.session.create;
    let savedSession: unknown;
    prisma.user.findUnique = (async () => ({ ...user, passwordHash })) as typeof prisma.user.findUnique;
    prisma.session.create = (async (input: unknown) => {
      savedSession = input;
      return { id: sessionId };
    }) as typeof prisma.session.create;
    try {
      const response = await fetch(url.replace("/refresh", "/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-FynD-Client": "web", Origin: process.env.WEB_ORIGIN! },
        body: JSON.stringify({ email: user.email, password: "test-password" }),
      });
      assert.equal(response.status, 200);
      assert.ok(savedSession);
      const body = await response.json();
      assert.equal(body.user.id, user.id);
      assert.equal("accessToken" in body, false);
      assert.equal("refreshToken" in body, false);
      assert.equal("passwordHash" in body.user, false);
      const cookies = response.headers.getSetCookie();
      assert.equal(cookies.length, 2);
      assert.match(cookies[0]!, /^accessToken=.*Path=\/api;.*HttpOnly; SameSite=Strict/);
      assert.match(cookies[1]!, /^refreshToken=.*Path=\/api\/auth;.*HttpOnly; SameSite=Strict/);
    } finally {
      prisma.user.findUnique = originalFind;
      prisma.session.create = originalCreate;
    }
  });

  await t.test("requires the approved origin before rotation", async () => {
    events = [];
    assert.equal((await post(undefined, "https://other.example")).status, 403);
    assert.equal((await post(undefined, "")).status, 403);
    assert.deepEqual(events, []);
  });
  await t.test("missing/malformed cookie returns 401 and clears cookie", async () => {
    for (const cookie of ["", "refreshToken=invalid"]) {
      const response = await post(cookie);
      assert.equal(response.status, 401);
      assert.match(response.headers.get("set-cookie")!, /Expires=Thu, 01 Jan 1970/);
    }
  });
  await t.test("sets both HttpOnly cookies without exposing tokens in JSON", async () => {
    scenario = "valid"; events = [];
    const response = await post();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.equal("accessToken" in body, false);
    assert.equal("expiresIn" in body, false);
    assert.equal(body.user.id, user.id);
    assert.equal("refreshToken" in body, false);
    const cookies = response.headers.getSetCookie();
    assert.equal(cookies.length, 2);
    for (const cookie of cookies) {
      assert.match(cookie, /HttpOnly/);
      assert.match(cookie, /SameSite=Strict/);
    }
    assert.match(cookies.find((cookie) => cookie.startsWith("accessToken="))!, /Path=\/api;/);
    assert.match(cookies.find((cookie) => cookie.startsWith("accessToken="))!, /Max-Age=900/);
    assert.match(cookies.find((cookie) => cookie.startsWith("refreshToken="))!, /Path=\/api\/auth;/);
  });
  await t.test("database failure does not clear the browser cookie", async () => {
    scenario = "database-error"; events = [];
    const response = await post();
    assert.equal(response.status, 500);
    assert.equal(response.headers.get("set-cookie"), null);
    assert.equal(events.includes("commit"), false);
  });
});
