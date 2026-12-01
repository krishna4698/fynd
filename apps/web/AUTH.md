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
- Both access and refresh tokens are HttpOnly cookies. JavaScript never stores
  them. Axios sends credentials and `X-FynD-Client: web` on API requests.
- A missing/expired access cookie triggers one shared `/api/auth/refresh` call,
  followed by one retry. Invalid signatures and revoked sessions are not refreshed.
  There is no timer and no token persistence in Redux or localStorage.
- `lib/auth.ts` shares a pending refresh promise within the tab. A request version
  avoids a second refresh for a delayed old 401. Web Locks serialize refreshes
  across supported same-origin tabs; `/me` is rechecked inside the lock so another
  tab's refreshed cookies are reused. Without Web Locks, only same-tab requests
  are coordinated. No automatic retry of the refresh request itself is performed.
- `app/(protected)/layout.tsx` checks `/api/auth/me` for all protected pages.
  Explore lives in that group without changing its `/explore` URL. Add future
  private pages there; signin/signup stay outside and are never blocked by a
  session bootstrap request. Protected API routes still require backend middleware.
- Private query keys start with `["private", userId]`. A final protected 401 clears
  the displayed session/private queries. Login also resets old session queries.
- Strict backend reuse detection remains enabled, with no grace window. A lost
  refresh response may require signing in again. Multi-tab cookie behavior still
  needs real-browser verification; adapter tests only simulate the lock protocol.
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
