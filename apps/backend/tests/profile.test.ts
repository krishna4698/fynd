import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { updateProfileSchema } from "../src/modules/profile/profile.schema.js";

test("profile validation accepts partial updates and rejects invalid fields", () => {
  assert.deepEqual(updateProfileSchema.parse({ fullName: " Aman ", bio: " " }), {
    fullName: "Aman", bio: null,
  });
  assert.deepEqual(updateProfileSchema.parse({ photoUrl: null }), { photoUrl: null });
  for (const input of [{}, { fullName: " " }, { visibility: true },
    { userId: randomUUID() }, { photoUrl: "javascript:alert(1)" }, { bio: "a".repeat(501) }]) {
    assert.equal(updateProfileSchema.safeParse(input).success, false);
  }
});

test("profile endpoints enforce ownership and visibility", async (t) => {
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/unused_profile_test";
  process.env.JWT_ACCESS_SECRET = "test-only-secret-with-at-least-32-characters";
  process.env.WEB_ORIGIN = "http://localhost:3000";
  process.env.NODE_ENV = "test";

  const { app } = await import("../src/app.js");
  const { prisma } = await import("db");
  const { createAccessToken } = await import("../src/utils/tokens.js");
  const userId = randomUUID();
  const sessionId = randomUUID();
  const profile = { userId, fullName: "Aman", photoUrl: null, bio: "My bio", visibility: "PRIVATE" };
  let userResult: { username: string; profile: typeof profile | null } | null = { username: "aman", profile };
  let existing: { fullName: string } | null = null;
  let saved: { where: unknown; create: { fullName?: string }; update: unknown };
  const original = {
    session: prisma.session.findFirst,
    user: prisma.user.findUnique,
    profile: prisma.userProfile.findUnique,
    upsert: prisma.userProfile.upsert,
  };
  prisma.session.findFirst = (async () => ({ id: sessionId, userId })) as typeof prisma.session.findFirst;
  prisma.user.findUnique = (async () => userResult) as typeof prisma.user.findUnique;
  prisma.userProfile.findUnique = (async () => existing) as typeof prisma.userProfile.findUnique;
  prisma.userProfile.upsert = (async (query: typeof saved) => {
    saved = query;
    return profile;
  }) as typeof prisma.userProfile.upsert;

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api/userprofile`;
  const headers = {
    Cookie: `accessToken=${createAccessToken(userId, sessionId)}`,
    "Content-Type": "application/json", "X-FynD-Client": "web",
  };
  const get = (path = "") => fetch(base + path, { headers });
  const patch = (body: object) => fetch(base + "/update", {
    method: "PATCH", headers, body: JSON.stringify(body),
  });

  try {
    await t.test("requires authentication", async () => {
      assert.equal((await fetch(base, { headers: { "X-FynD-Client": "web" } })).status, 401);
    });
    await t.test("owner sees their bio; others only see a public bio", async () => {
      assert.equal((await (await get()).json()).profile.bio, "My bio");
      assert.equal((await (await get(`/${randomUUID()}`)).json()).profile.bio, null);
      profile.visibility = "PUBLIC";
      assert.equal((await (await get(`/${randomUUID()}`)).json()).profile.bio, "My bio");
    });
    await t.test("first setup needs a name and updates use the authenticated ID", async () => {
      assert.equal((await patch({ bio: "Hello" })).status, 400);
      assert.equal((await patch({ fullName: " Aman " })).status, 200);
      assert.deepEqual(saved.where, { userId });
      assert.deepEqual(saved.create, { userId, fullName: "Aman" });
      assert.equal((await patch({ fullName: "Other", userId: randomUUID() })).status, 400);
    });
    await t.test("partial updates leave other fields untouched and allow clearing", async () => {
      existing = { fullName: "Aman" };
      assert.equal((await patch({ bio: null, photoUrl: null })).status, 200);
      assert.deepEqual(saved.update, { bio: null, photoUrl: null });
      assert.equal(saved.create.fullName, "Aman");
    });
    await t.test("handles missing profiles, missing users and invalid IDs", async () => {
      userResult = { username: "aman", profile: null };
      assert.deepEqual(await (await get()).json(), { profile: null });
      userResult = null;
      assert.equal((await get(`/${randomUUID()}`)).status, 404);
      assert.equal((await get("/not-a-uuid")).status, 400);
    });
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    prisma.session.findFirst = original.session;
    prisma.user.findUnique = original.user;
    prisma.userProfile.findUnique = original.profile;
    prisma.userProfile.upsert = original.upsert;
    await prisma.$disconnect();
  }
});
