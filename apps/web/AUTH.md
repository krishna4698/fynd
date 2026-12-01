# Authentication screens

Routes: `/signup` and `/signin`. `/` redirects to `/signup`.

From the repository root:

```sh
pnpm install
pnpm --filter web dev
```

Dependencies are declared in package.json; installation and the lockfile update
are intentionally left to the developer. Styling uses Tailwind v4 utilities.

The API defaults to http://localhost:4000. To change it, set
`NEXT_PUBLIC_API_URL` in apps/web/.env.local. Set the backend's `WEB_ORIGIN`
to http://localhost:3000 (or your actual frontend origin), and run the backend.

- Signup posts to `/api/auth/register`, then offers a sign-in link.
- Signin posts to `/api/auth/login`, includes cookies, and shows success.
- Access tokens stay in memory, not localStorage. Until frontend refresh is implemented,
  reload requires another login. The success screen links to `/explore` using
  client-side navigation, which preserves the in-memory token.
- No GPS permission request or automatic discovery opt-in happens during auth.
- Validation matches the current backend, including its 8-character minimum.
- React Hook Form handles field validation without frontend Zod. Backend Zod
  remains authoritative. TanStack Query's `useMutation` handles the request,
  pending, error, and success states; Axios sends the HTTP POST requests with
  cookies and a 15-second timeout. API, network, and timeout errors are shown in the form.

After installing, verify with `pnpm --filter web check-types` and
`pnpm --filter web build`. Test empty/invalid fields, duplicate signup, incorrect
credentials, successful signup/login, API unavailable, password visibility,
keyboard focus, and mobile layout. Use a development database for auth tests.

The local avatar assets came from image URLs in the supplied Stitch export.
The decorative map is an SVG/HTML component, not live location data. Demo state
switchers, fabricated usage counts, and inaccurate privacy claims were omitted.
