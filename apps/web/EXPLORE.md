# Explore map

The protected layout includes a shared Explore / Profile / Settings navigation
rail (a compact top bar on mobile). The logo links to `/explore`. Profile and
Settings currently have clearly labeled placeholder pages, not profile APIs.

Select a person in the list or on the map to open the right-side preview panel.
It shows the returned profile fields, distance from the search centre and saved
location timestamp. Private bios stay hidden. Close it with the close button or
Escape while focused inside it. Wave and Direct Ping only show a coming-soon
message; they do not send requests or notifications.

Install declared dependencies with `pnpm install` at the repository root, then
start the web app and backend. Sign in and use the Open Explore link. Refreshing
the page checks the shared cookie session and refreshes expired access through
the single-flight Axios flow. Future private pages use the same protected layout.

MapLibre renders OpenFreeMap's Liberty style. Keep its attribution visible.
Library CSS is imported in the root layout; application styling uses Tailwind.
The installed dependency is required before type checks or builds can pass.

## Behaviour

- Map pan/zoom does not write location data. Search this area sends the map
  centre to POST /api/locations/nearby. Changing radius searches that same centre.
- Distance labels refer to the search centre, not necessarily the device.
- Use my location asks browser permission, enables updates, then saves GPS
  coordinates. These are separate API requests, not an atomic transaction.
- Nearby discovery remains a separate opt-in. Existing enabled discovery makes
  newly saved coordinates visible. Turning updates off does not hide location.
- Own locations expire after the backend's 24-hour period. No live tracking,
  WebSockets, viewport loading, or clustering is implemented.
- Results are limited by the backend to 100 users and a 10 km radius.
- The desktop sidebar scrolls independently. On mobile the map appears above
  the controls and results; this is not yet a draggable bottom-sheet design.
- External tile hosting receives map requests. User profiles come from FynD's API.

## Verification

`node --test apps/web/tests/geolocation.test.mjs` checks the browser-location helper.
After installation, run `pnpm --filter web check-types` and `pnpm --filter web build`.
Manually test:

1. Sign in, navigate to Explore, and confirm the map renders with attribution.
2. Deny GPS permission: no settings/coordinate writes should happen.
3. Allow GPS: verify PATCH settings then PUT me; discovery must stay unchanged.
4. Pan Delhi to Punjab and Search this area: only nearby search should fire;
   saved Delhi coordinates must remain unchanged.
5. Change radius, select cards/markers, inspect private/public profile previews.
6. Check empty results, truncated results, offline map/API and expired tokens.
7. Check mobile layout and keyboard access to marker buttons and controls.
