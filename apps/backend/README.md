# FynD backend

Signup and login API using Express, Zod, bcrypt (cost 10), JWT access tokens,
and PostgreSQL through the shared `db` package.

## Refresh session

`POST /api/auth/refresh` uses the `refreshToken` HttpOnly cookie issued by login.
No access token or request body is required. All API requests require
`X-FynD-Client: web`. A supplied Origin must match `WEB_ORIGIN`. CORS permits only
that frontend origin. Include these headers when testing with Postman.

On success it returns `{ user }` and replaces both HttpOnly cookies. Tokens are
not returned in JSON.
The previous refresh token is consumed/revoked, its replacement is stored only
as a hash, and the same session keeps its original expiry. A reused token revokes
the session and all its refresh tokens. Invalid refresh credentials clear both cookies;
database/server errors do not. Rotation is serialized using the session row in a
database transaction. No schema migration is required.

Refresh has its own 120-request/15-minute IP limit, separate from the shared
20-attempt signup/login limit. Cookie options remain HttpOnly, SameSite=Strict,
the refresh cookie uses Path=/api/auth and the access cookie uses Path=/api.
Both use Secure in production. Cross-site deployments require a
separate cookie/CSRF configuration review.

The web frontend coordinates refresh with a shared promise and, where available,
Web Locks across same-origin tabs. Clients must coordinate refresh: replaying the same old
token deliberately invalidates the session. A lost rotation response may require
sign-in again; do not blindly retry a consumed refresh token.

The refresh unit/HTTP tests use a mocked transaction and never connect to the
database. Real PostgreSQL concurrency and rollback still require integration testing.

## Setup

From the repository root, install dependencies:

```sh
pnpm --filter backend add "db@workspace:*" bcrypt zod jsonwebtoken cookie-parser cors dotenv express-rate-limit
pnpm --filter backend add -D @types/bcrypt @types/jsonwebtoken @types/cookie-parser @types/cors @types/node tsx typescript
```

Copy `apps/backend/.env.example` to `apps/backend/.env`. Set `DATABASE_URL`
and a random `JWT_ACCESS_SECRET` of at least 32 characters. Generate a secret with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

The database package CLI reads `packages/db/.env`; its `DATABASE_URL` must point
to the same database as the backend. Deploy the existing migrations, build the
shared database package, then start the API:

```sh
pnpm --filter db exec prisma migrate deploy
pnpm --filter db build
pnpm --filter backend dev
```

## Endpoints

`POST /api/auth/register`

```json
{"email":"rahul@example.com","username":"rahul","password":"a-long-password-you-choose"}
```

Returns 201 and safe user details. Duplicate email/username returns 409. Only
`User` is created: no profile or location, and discovery remains off.
Emails/usernames are normalized to lowercase. Passwords require 8 characters
and at most 72 UTF-8 bytes, and are never trimmed or lowercased.

`POST /api/auth/login`

```json
{"email":"rahul@example.com","password":"a-long-password-you-choose"}
```

Login accepts email and password and returns safe user details. Invalid
credentials return 401. Creates a 30-day web session and stores only the SHA-256
hash of a random refresh token. The 15-minute access JWT and refresh token are
sent as separate HttpOnly, SameSite=Strict cookies. Axios uses
`withCredentials: true`; no tokens are stored in frontend JavaScript.

Cookie settings assume the production web frontend and API share a site
(for example `app.example.com` and `api.example.com`) and use HTTPS.
`WEB_ORIGIN` is the exact allowed frontend origin, without a trailing slash.

`GET /api/auth/me` is protected by `requireAuth` and reads the access cookie.
Returns `{ "userId": "..." }`. Bearer headers are no longer used for this web API.
Missing/invalid/expired tokens and ended sessions return 401. Middleware verifies
the JWT signature, algorithm, issuer, audience, expiry, and UUID claims, then
checks that its session belongs to the user, is unrevoked, and has not expired.
Protected handlers can read `req.auth.userId` and `req.auth.sessionId`.

Missing/expired access cookies return `ACCESS_TOKEN_MISSING` or
`ACCESS_TOKEN_EXPIRED` with 401, allowing the frontend to refresh and retry once.
Other authentication failures must not trigger rotation. Logout, email verification,
and password reset are not implemented yet. These routes are currently for
web clients; native token storage/transport will be added with mobile auth.

The auth router allows 20 requests per IP per 15 minutes using an in-memory
limiter. Multiple API instances will need a shared limiter store. Behind a
reverse proxy, configure Express `trust proxy` for the actual deployment;
do not blindly trust forwarded headers.

## Location endpoints

All location endpoints require the access cookie and `X-FynD-Client: web`:

| Method | Path | Purpose |
| --- | --- | --- |
| PATCH | `/api/v1/locations/settings` | Set `locationUpdatesEnabled` (boolean) |
| GET | `/api/v1/locations/settings` | Return the update preference |
| PUT | `/api/v1/locations/me` | Save or replace your latest position |
| GET | `/api/v1/locations/me` | Return your stored position, or `location: null` |

PUT accepts numeric `latitude`, numeric `longitude`, and an ISO `recordedAt`
timestamp from GPS. It rejects positions older than five minutes, timestamps
over thirty seconds in the future, and updates older than the saved position.
Updates must be enabled first; otherwise PUT returns 409. A transaction locks
the user while checking permission and saving, coordinating concurrent settings
changes. Repeating the same position and timestamp does not extend expiry.
New positions expire after 24 hours; expiry does not automatically delete rows.
GET /me returns your own saved position even when expired or updates are off.
These endpoints do not change `locationMode`. PATCH /settings also accepts
`nearbyDiscoveryEnabled` independently; GET /settings returns both preferences.
Deletion is not implemented here. The existing migration
adding `locationUpdatesEnabled` must be applied before using these endpoints.

## Running checks

`POST /api/v1/locations/nearby` accepts numeric `latitude`, `longitude`, and
integer `radiusMeters` (1–10000) with the same cookie authentication. Coordinates
are used only as the search centre and are not saved. It returns the closest
100 discoverable users with unexpired positions, excluding the caller. Neither
`locationMode` nor `locationUpdatesEnabled` filters these results. Private
profiles omit bio; users without profiles are included with nullable profile
fields. Coordinates are returned as stored, with their capture timestamp.

Response: `{ "users": [], "truncated": false }`. `truncated` indicates additional
matches beyond the 100 returned markers; it is not a cluster count or pagination
mechanism. Viewport loading and server-side clustering are not implemented.

The new PostGIS SQL migration enables the extension, checks coordinate ranges,
and adds a GiST expression index. The PostgreSQL server must have PostGIS
available and the migration role must be permitted to enable it. The expression
index is maintained in custom SQL, not represented in the Prisma schema. Use
reviewed migrations rather than db push to manage this feature. The nearby
endpoint requires this migration to be applied; creating the migration file
does not enable PostGIS in an existing database.

```sh
pnpm --filter backend check-types
pnpm --filter backend test
pnpm --filter backend build
```

Validation and middleware tests run without a database; middleware tests mock
session lookup. The integration test is skipped unless
`AUTH_TEST_DATABASE_URL` is set to a separate PostgreSQL test database with the
schema already migrated. It checks real signup/login, privacy defaults,
duplicates, rejected credentials, password hashing, signed JWTs, cookies, and
stored token hashes. It creates and removes only its uniquely named test user.
Never point this variable at production.

PowerShell example, from the repository root:

```powershell
$env:AUTH_TEST_DATABASE_URL = 'postgresql://USER:PASSWORD@localhost:5432/fynd_test'
pnpm --filter backend test
```
