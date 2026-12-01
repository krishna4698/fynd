# Authentication architectures: memory vs cookies

> Current implementation update: FynD now uses **B3: both tokens in HttpOnly
> cookies with explicit frontend single-flight refresh**. The shared protected
> layout checks `/me`; Axios refreshes missing/expired access once and retries.
> Web Locks coordinate supported same-origin browser tabs. Strict backend replay
> detection remains unchanged: no grace window or backend-inline refresh was added.
> The older implementation descriptions below are retained as study material.

An understandable guide for FynD and interview preparation.

Reviewed against this repository on 1 December 2026. **Update: the frontend refresh implementation described below has since been removed at the user's request. This guide preserves the architecture comparison for study; descriptions of AuthProvider, interceptors and frontend refresh tests are historical, not the current code state.** The app currently uses basic in-memory access-token login without automatic restoration. The backend refresh endpoint remains. Architecture B is a planned alternative, not implemented code. Examples describe our own authentication service, not a complete OAuth protocol.

## 1. The answer in one minute

We are comparing:

- **A: Access token in JavaScript memory + refresh token in an HttpOnly cookie.** The frontend attaches the access token to API requests. It calls `/refresh` to restore or renew authentication.
- **B: Both tokens in HttpOnly cookies.** The browser attaches cookies automatically when cookie rules permit. The backend reads the access cookie. Refresh can still use an explicit `/refresh` request, or it can happen inside backend middleware.

The most important distinction:

> Where tokens are stored and who coordinates refresh are two different decisions.

Cookies do not rotate themselves. Redux does not make tokens persistent automatically. React Query retries are not a refresh-token coordination strategy.

Neither design means “zero waiting,” “no security concerns,” or “no frontend authentication code.” They put different responsibilities in different places.

## 2. First understand the three objects

| Object | Simple meaning | FynD implementation |
| --- | --- | --- |
| Access token | Short-lived proof used to access protected APIs | Signed JWT, valid for 15 minutes |
| Refresh token | Longer-lived credential used to obtain replacement tokens | Random opaque value; its SHA-256 hash is stored in the database |
| Session | Server-side record of one login | Has a user, expiry, and revocation state; lasts up to 30 days |

The JWT includes `sub` (user ID) and `sid` (session ID). A signed JWT is not necessarily encrypted: do not put secrets in its payload.

An access token is not the session itself. Several successive access and refresh tokens can belong to the same session:

```text
Login creates session S1
       |
       +-- access A1 + refresh R1
                  |
                  | successful refresh
                  v
           access A2 + refresh R2       still session S1
                  |
                  | successful refresh
                  v
           access A3 + refresh R3       still session S1
```

In FynD, successful refresh consumes/revokes the old refresh token and creates a replacement. It does **not** create another session or extend the original 30-day session deadline.

Replacing A1 with A2 does not independently revoke A1. A1 can remain valid until its own expiry unless the session is revoked. Our middleware checks the session in the database on every protected request, so session revocation can reject even an unexpired JWT.

## 3. Architecture A — access in memory, refresh in cookie

### Components and ownership

```text
BROWSER                                      BACKEND                   DATABASE

React UI
   |
AuthProvider: loading / signed in / signed out
   |
JavaScript memory: user + access token
   |
Axios protected client --------------------> requireAuth ------------> Session
   |       Authorization: Bearer A1              |
   |                                            v
   |                                       Protected handler
   |
Separate login/refresh client -------------> Auth routes ------------> Session
          browser attaches refresh cookie       |                     RefreshToken
                                                |
HttpOnly cookie jar <---------------------------+
                         Set-Cookie: refreshToken=R2
```

The cookie jar belongs to the browser, not React state. JavaScript does not need to read the refresh token to send it: the browser handles eligible cookies on credentialed requests.

“In memory” here means a module variable in `apps/web/lib/auth.ts`. Reloading the document clears it. Client-side navigation normally does not reload the document. Another tab has its own memory.

Redux or Context could expose session information to components, but they do not change these persistence rules. In FynD, Context exposes the user and a subscription connects React to the in-memory session.

### A1. Login

```text
User submits email/password
  -> Frontend POST /api/auth/login
  -> Backend checks password
  -> Backend creates session + refresh-token hash
  -> Response JSON: user, accessToken, expiresIn
     Response Set-Cookie: HttpOnly refreshToken
  -> Browser stores refresh cookie
  -> Frontend stores access token and user in memory
  -> UI shows signed-in state
```

The raw refresh token is not returned to frontend JavaScript in the JSON response.

### A2. Normal protected request

```text
GET /api/locations/settings
  -> Axios reads valid access token from memory
  -> Adds Authorization: Bearer A1
  -> Backend verifies signature, expiry, issuer and audience
  -> Backend checks the session is active
  -> Handler returns location settings
```

Our refresh cookie has `Path=/api/auth`; it is not sent to `/api/locations` by the browser. Those requests authenticate with the bearer header, not the refresh cookie.

### A3. Access token expires while using the app

There are two paths in the current frontend:

```text
Before sending a protected request:
  Access missing or within 5 seconds of expiry?
    Yes -> POST /api/auth/refresh using cookie
           -> backend rotates R1 to R2 and returns A2
           -> frontend stores A2
           -> original request goes out with A2
    No  -> send original request with current access token

If a sent protected request returns 401:
  -> reuse a newer token if another request already refreshed
     otherwise call /refresh
  -> retry the original request once
  -> another 401 ends the in-memory session; no infinite retry loop
```

There is no “refresh every 15 minutes” timer. Refresh happens when needed for a request, and during page-load restoration. An idle page does not keep refreshing just because time passes.

The backend is authoritative. The frontend's expiry check only avoids some failed requests; it cannot prove that a session is still valid.

### A4. Browser page refresh

```text
User presses reload
  -> old JavaScript memory disappears
  -> refresh cookie remains, if still valid and available
  -> AuthProvider shows "Checking your session"
  -> POST /api/auth/refresh
       Success -> save returned access token/user -> render app
       401     -> show signed-out UI
       Network/server failure -> show retry option
```

Even if the previous access token had ten minutes left, the new document no longer has it. Restoring through the cookie issues a replacement. That is expected in this architecture.

### Advantages of A

- Regular protected endpoints use an explicitly attached bearer token rather than automatic cookie authentication.
- The long-lived refresh credential stays outside JavaScript access.
- The access token is not left in localStorage after the document closes.
- One Axios implementation handles refresh for all protected API helpers.
- Bearer authentication is a useful common API interface for web and future native clients, although native refresh storage needs a separate design.
- Refresh is an explicit endpoint, making its limits, failures and tests easier to isolate.

### Disadvantages of A

- Frontend needs bootstrap state, in-memory session handling, interceptors and refresh coordination.
- Reload requires a restoration request; the current provider waits for it before rendering children.
- A working backend is needed for that initial restoration check, including on the current sign-in screen.
- Active malicious JavaScript can potentially capture/use the access token. Memory is not an XSS-proof vault.
- Tabs have separate access-token memory but share the refresh cookie, so rotation needs cross-tab coordination too.
- Cookie delivery constraints still apply to login and refresh.

## 4. Architecture B — both tokens in HttpOnly cookies

### Components and ownership

```text
BROWSER                                      BACKEND                   DATABASE

React UI + user/loading state
   |
Axios withCredentials ---------------------> Cookie-reading auth ----> Session
   |                                            |
Browser cookie jar                              +--> Protected handler
   +-- HttpOnly accessToken                     |
   +-- HttpOnly refreshToken                    +--> Refresh service -> RefreshToken
                                                |
Cookie jar <------------------------------------+
                  Set-Cookie for replacement tokens
```

In this design, frontend JavaScript receives user information, not raw tokens. Both cookies should actually be HttpOnly; ordinary JavaScript-readable cookies do not provide that protection.

### B1. Login

```text
POST /api/auth/login with email/password
  -> Backend verifies credentials and creates session
  -> Set-Cookie: accessToken=A1; HttpOnly; ...
  -> Set-Cookie: refreshToken=R1; HttpOnly; ...
  -> JSON contains safe user information
  -> Browser stores cookies
  -> Frontend updates user state
```

### B2. Normal protected request

```text
Frontend requests /api/locations/settings
  -> Browser includes eligible access cookie
  -> Backend reads req.cookies.accessToken
  -> Verifies JWT and active session
  -> Handler returns settings
```

No frontend code attaches an Authorization header. But **this alone does not handle expiry**. Choose B3 or B4 below.

### B3. Explicit refresh endpoint — cookies, but frontend-coordinated

```text
Protected API -> 401 for expired/missing access
  -> Frontend shares one POST /api/auth/refresh
  -> Browser sends refresh cookie
  -> Backend rotates refresh token and sets both new cookies
  -> Frontend retries original request once
```

Removed frontend responsibilities: access-token storage, expiry calculation and bearer-header attachment.

Remaining responsibilities: a refresh promise, retry interceptor, session bootstrap, loading/error state, and signed-out handling. Therefore, **putting both tokens in cookies does not necessarily remove the refresh interceptor**.

The refresh cookie can remain restricted to `/api/auth` in this variant.

### B4. Automatic refresh in backend middleware — your proposed alternative

```text
Protected request reaches backend with cookies
  |
  +-- Valid access token + active session
  |      -> set req.auth -> run handler
  |
  +-- Access token absent or expired
  |      -> validate refresh credential and active session
  |      -> coordinate rotation safely
  |      -> commit rotation in database
  |      -> set replacement access + refresh cookies on response
  |      -> set req.auth from verified server-side result
  |      -> run original handler in this same request
  |
  +-- No valid authentication
         -> 401; clear invalid cookies as appropriate
```

An expired access cookie may already have disappeared from the browser, so middleware must handle **missing**, not just expired, access tokens. Malformed/tampered JWTs should have an explicit rejection policy, not be confused with normal expiry.

The middleware does not wait for the browser to send the new cookies back. It already has the validated identity and can populate `req.auth` directly.

**Important cookie-path change:** For middleware on `/api/locations` to use the refresh cookie, that cookie must also be eligible for `/api/locations`, for example with `Path=/api`. Our current `/api/auth` path would not work for this design. Cookie Path controls delivery; it is not a complete security boundary.

### B5. Browser page refresh

```text
Reload -> React's user state is gone, cookies remain
  -> Frontend requests a current-user endpoint
       (proposed example: GET /api/auth/me with safe profile fields)
  -> Browser sends cookies
  -> Backend authenticates; B4 can refresh internally if necessary
  -> Frontend receives user data and renders signed-in UI
```

Cookies surviving reload does not mean React automatically knows the username. A user bootstrap request or correctly implemented server-rendered user data is still needed.

### Advantages of B

- Neither token needs to be exposed to frontend JavaScript.
- Browser handles credential attachment.
- Access credentials survive document reload while the cookie remains valid.
- B4 removes frontend token refresh/retry orchestration; authentication work moves to the backend.
- Can fit a browser-focused, same-site deployment well.

### Disadvantages of B

- Protected APIs now authenticate through automatically sent cookies, so CSRF protection becomes central across those endpoints.
- B4 makes middleware responsible for database writes, rotation races, response cookies and failure policy.
- B4 exposes the refresh cookie to more request paths than the endpoint-scoped design.
- Multi-instance backend coordination is not solved by a JavaScript promise in one server process.
- Cookie domain, path, SameSite and deployment rules must be correct.
- Native Android does not automatically acquire browser-cookie behavior; its HTTP client and secure credential storage still need implementation.

## 5. The hardest part: concurrent requests and rotation

Suppose three requests carry R1 because the access token has expired:

```text
Request A: R1 -> rotation succeeds -> R2 created
Request B: R1 -> old token is already consumed
Request C: R1 -> old token is already consumed
```

Our current backend treats reuse of a consumed refresh token as a security event and revokes the session. This is intentional replay detection, but accidental duplicate refreshes can trigger it too.

**A database lock prevents two rotations from consuming R1 successfully. It does not magically give B and C the successful replacement.** They still arrive carrying R1.

### Why React Query retries are not enough

If B's reuse has revoked the session, retrying with R2 will not repair it. R2 belongs to the revoked session. Competing responses can also overwrite or clear cookies in an unexpected order.

Retries are useful for selected transient failures, not as the correctness mechanism for token rotation. Mutations also require care: a request whose response was lost may already have changed data. Use idempotency mechanisms where duplicate execution matters.

### What A currently does

- A shared promise coalesces refreshes within one tab.
- Web Locks serialize refresh requests across supported same-origin tabs.
- Separate login/refresh Axios calls avoid interceptor recursion.
- A protected request is retried at most once by the auth interceptor.

Limits: Web Locks are not available in every environment; the fallback only coordinates one tab. Different frontend origins do not share this lock. A lost rotation response can leave the browser holding an already-consumed token. These are remaining failure modes, not guarantees of seamless recovery.

### What B4 would need before implementation

A deliberate server-side policy for concurrent refreshes, including across backend instances. Options include carefully bounded replay/grace handling or a distributed single-flight mechanism that can safely deliver the same replacement result to legitimate overlapping requests.

These options introduce security and storage trade-offs. A backend that stores only refresh-token hashes cannot reconstruct an already-issued raw replacement token from that hash. Returning the same replacement would need additional protected state or a different protocol.

Do not simply remove replay detection or add an in-process lock and call the problem solved. The current strict refresh service cannot be plugged into automatic middleware unchanged and assumed concurrency-safe for users.

## 6. Security: what each design does and does not protect

### XSS: malicious script running inside your app

An HttpOnly cookie cannot be read through `document.cookie`, but injected script may still make authenticated requests from the compromised page. HttpOnly reduces direct credential theft; it does not make the application XSS-safe. Both designs still need XSS prevention. See [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

In A, the access token is handled by JavaScript; in B, both credentials can remain outside direct JavaScript access. That is a real advantage of B, not proof that B is automatically secure overall.

### CSRF: another site trying to trigger authenticated browser actions

In A, regular protected APIs require a bearer header the frontend explicitly attaches. However, cookie-based login/refresh/logout paths still need protection appropriate to their behavior.

In B, protected requests authenticate through cookies, expanding the surface requiring CSRF defenses. Use an intentional combination of origin checks, appropriate SameSite policy and CSRF-token protection where needed. CORS is not a substitute for CSRF protection. See [MDN session management](https://developer.mozilla.org/en-US/docs/Web/Security/Authentication/Session_management).

### Cookie and deployment rules

- `HttpOnly`: prevents direct JavaScript cookie reads.
- `Secure`: restricts transport to secure connections, with browser-specific localhost exceptions.
- `SameSite`: controls cross-site cookie sending; `None` requires `Secure`.
- `Path`: determines which request paths receive the cookie.
- `Expires`/`Max-Age`: controls browser retention, not server-side session validity.

Cross-origin Axios requests need `withCredentials: true` and compatible server CORS headers, including an explicit allowed origin. Cross-origin and cross-site are different concepts: subdomains can be cross-origin yet same-site. Browser third-party-cookie restrictions can still block cross-site cookies. See [MDN Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) and [third-party cookies](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies).

FynD currently sets the refresh cookie as HttpOnly, SameSite Strict, Secure in production, with `/api/auth` as its path. The explicit refresh Origin check is currently commented out. That needs security review before deployment; this document does not enable it or claim protection it does not provide.

## 7. Side-by-side comparison

| Question | A: memory access + cookie refresh | B4: both cookies + backend refresh |
| --- | --- | --- |
| Who attaches access credentials? | Axios interceptor | Browser cookie handling |
| Who coordinates refresh? | Frontend, backend validates/rotates | Backend |
| What survives reload? | Refresh cookie | Both cookies, subject to expiry |
| Reload bootstrap | `/refresh` restores token and user | Current-user request authenticates via cookies |
| Direct token access from JS | Access token only | Neither, when both are HttpOnly |
| Frontend complexity | Higher | Lower token-handling complexity |
| Backend middleware complexity | Verification + session check | Verification + session check + refresh coordination |
| Refresh credential sent to location routes? | No with current path | Must be, for inline refresh there |
| CSRF scope | Especially cookie-auth endpoints | All cookie-auth protected actions |
| Expired-token latency | Refresh round trip, sometimes failed request first | Refresh DB work within original request |
| Rotation races disappear? | No; frontend coordination reduces them | No; deliberate server coordination required |
| Native app portability | Bearer access interface reusable | Cookie transport needs native handling or a separate interface |

B3 lies between these: cookie storage like B4, explicit refresh coordination like A.

## 8. Logout, errors and practical expectations

For either design, a complete logout should revoke the server session, clear relevant cookies with matching scope, clear frontend user state and remove private cached data. Deleting a frontend variable alone is not server-side logout. This is a requirement for a logout feature, not a claim that a complete logout flow is already implemented here.

| Situation | Intended handling |
| --- | --- |
| Refresh token expired/revoked | End authenticated session; ask user to sign in |
| Backend temporarily unreachable | Show recoverable error; do not call it invalid credentials |
| Permission denied to a resource | Return/handle 403; refreshing should not grant permission |
| Access rejected | Renew only according to auth policy; bounded retry |
| Response lost after rotation | May require reauthentication under strict replay policy |

Neither architecture has zero latency. A can add a refresh network round trip. B4 can avoid that extra round trip but still performs database and token work before completing the request.

## 9. Where the current FynD implementation lives

| File | Responsibility |
| --- | --- |
| [apps/web/lib/auth.ts](apps/web/lib/auth.ts) | In-memory session, Axios clients, refresh promise, bearer header and one retry |
| [apps/web/components/auth/auth-provider.tsx](apps/web/components/auth/auth-provider.tsx) | Restore on page load, expose user, loading/retry UI, clear location queries on user change |
| [apps/web/app/providers.tsx](apps/web/app/providers.tsx) | Mount React Query and authentication providers |
| [apps/web/lib/locations.ts](apps/web/lib/locations.ts) | Location calls through protected Axios client |
| [apps/backend/src/modules/auth/auth.routes.ts](apps/backend/src/modules/auth/auth.routes.ts) | Login/refresh HTTP responses and refresh cookie |
| [apps/backend/src/modules/auth/auth.service.ts](apps/backend/src/modules/auth/auth.service.ts) | Credentials, sessions, transactional refresh rotation and reuse detection |
| [apps/backend/src/middleware/auth.middleware.ts](apps/backend/src/middleware/auth.middleware.ts) | Bearer JWT validation and active-session check |
| [apps/backend/src/utils/tokens.ts](apps/backend/src/utils/tokens.ts) | Token creation, hashing and lifetimes |
| [apps/web/tests/auth.test.mjs](apps/web/tests/auth.test.mjs) | Mocked frontend auth-flow tests |

The existing tests do not prove live browser cookie behavior, multi-tab correctness or multi-instance backend correctness. Those need integration testing in the deployment topology.

## 10. Which should we choose?

**For FynD now: keep A.** It matches the implemented bearer API and explicit refresh service. It avoids changing the middleware into a rotating-cookie system just to reduce frontend lines of code. This is a project-fit decision, not a claim that A is universally more secure.

For a browser-focused product where keeping both credentials outside JavaScript is important, B is a reasonable option. Choose B3 for explicit refresh coordination, or design B4's concurrency behavior deliberately before adopting it.

A further option, outside this comparison, is one opaque session cookie with server-side session management, or a backend-for-frontend holding upstream tokens. A web app does not inherently need two browser-held tokens just because JWTs exist.

## 11. Interview-ready explanation

### A 30-second answer

> In our application, the access token stays in memory and the refresh token is an HttpOnly cookie. Axios sends the access token as a bearer header. On reload or access expiry, the frontend calls a refresh endpoint; the server validates the session, rotates the refresh token and returns a new access token. Concurrent requests share one refresh operation. Both tokens could instead be HttpOnly cookies, which reduces JavaScript token exposure, but cookie-authenticated APIs need CSRF defenses. If refresh moves into middleware, concurrency and rotation become backend responsibilities rather than disappearing.

### Common follow-up questions

**Why not store the access token in Redux?**

You can, but Redux is still JavaScript memory unless persisted. It does not solve reload persistence or provide a special security boundary. Our small session store avoids another dependency.

**Does each refresh create a new session?**

No. Our refresh replaces credentials within the same session and retains its original expiry.

**Is JWT authentication completely stateless here?**

No. JWT verification checks the signed credential, and our middleware also queries the session database to support session revocation.

**Why store a hash of the refresh token?**

The server can hash the submitted token and look it up without storing the original bearer secret. Our refresh values are cryptographically random, unlike human passwords; password hashing uses bcrypt separately.

**Why not just let React Query retry failed refreshes?**

Retrying cannot undo session revocation caused by token reuse. Coordination must prevent or deliberately handle overlapping rotations.

**Does both-cookies mean no frontend auth logic?**

No. The frontend still needs user/loading state, errors, signed-out behavior and private-cache cleanup. Only backend-inline refresh removes frontend refresh orchestration.

**Does the browser cookie automatically work in Android?**

No. Native HTTP clients need deliberate credential persistence and transport. Reuse backend session rules, but design native secure storage and refresh coordination separately.

**What is the main design lesson?**

> Choose token storage, transport, refresh coordination and revocation policy separately. Fewer frontend lines do not necessarily mean a simpler or safer authentication system.
