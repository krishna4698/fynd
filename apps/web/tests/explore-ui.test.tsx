import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ProfilePanel from "../components/explore/profile-panel";
import PersonAvatar from "../components/explore/person-avatar";
import AppSidebar from "../components/app-sidebar";
import type { NearbyUser } from "../lib/locations";

// The standalone TSX runner uses classic JSX; Next handles JSX in the app build.
Object.assign(globalThis, { React });

const user: NearbyUser = {
  userId: "test-user", username: "maya", fullName: "Maya Lin", photoUrl: null,
  bio: "A public test bio", visibility: "PUBLIC", latitude: 28, longitude: 77,
  distanceMeters: 240, recordedAt: "2026-12-01T08:00:00Z",
};

test("sidebar has exactly three destinations and the logo links to Explore", () => {
  const html = renderToStaticMarkup(<AppSidebar />);
  const links = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(links, ["/explore", "/explore", "/profile", "/settings"]);
  assert.match(html, /FynD home/);
  assert.match(html, /Main navigation/);
});

test("public panel shows real fields and labels actions as previews", () => {
  const html = renderToStaticMarkup(<ProfilePanel user={user} onClose={() => {}} />);
  assert.match(html, /Maya Lin/);
  assert.match(html, /A public test bio/);
  assert.match(html, /240 m from search centre/);
  assert.match(html, /Send a Wave/);
  assert.match(html, /Direct Ping/);
  assert.match(html, /coming soon/);
  assert.match(html, /Close profile/);
  assert.match(html, /not live tracking/);
});

test("private panel never renders a bio even if supplied in the data", () => {
  const html = renderToStaticMarkup(<ProfilePanel user={{ ...user, visibility: "PRIVATE", bio: "SECRET_BIO" }} onClose={() => {}} />);
  assert.doesNotMatch(html, /SECRET_BIO/);
  assert.match(html, /Private profile/);
  assert.match(html, /Maya Lin/);
});

test("avatar uses initials for missing or unsupported image URLs", () => {
  const html = renderToStaticMarkup(<PersonAvatar name="Maya" photoUrl="javascript:alert(1)" />);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, />M<\/span>/);
});
