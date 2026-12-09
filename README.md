# FynD

**A privacy-first, location-based social discovery and networking platform.**

FynD helps people opt in to sharing their presence, explore who is nearby on an interactive map, control their profile visibility, and connect in real time — built on a single shared backend and PostgreSQL database in a TypeScript monorepo.

---

## Vision & What We Are Building

FynD combines the live map experience of Snap Map with strict, user-controlled privacy:
- **Consent-first location sharing:** Location updates and nearby discovery are disabled by default, expire automatically, and store only the latest position (no movement history).
- **Interactive map discovery:** Pan any area or use your own saved coordinates to discover nearby people within a chosen radius, rendered with custom avatar markers on open-source map tiles.
- **Social connections & real-time communication (in progress):** Friends, blocking, real-time pings, 1-to-1 WebSocket chat, and push notifications across Web and Mobile.

---

## What Has Been Built So Far

### 1. Authentication & Session Management
- **Backend (`apps/backend`):**
  - User registration, login, and rotating refresh-token flow (`POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `GET /api/auth/me`)
  - `bcrypt` password hashing, Zod validation, and endpoint-specific rate limiting
  - Short-lived JWT access tokens (`15m`) + SHA-256 hashed refresh tokens stored per `Session` with automatic session revocation on token reuse
  - `httpOnly` cookie authentication with CORS credentials support
- **Web (`apps/web`):**
  - Sign In (`/signin`), Sign Up (`/signup`), silent token refresh via Axios interceptors, and protected route layout

### 2. Location Sharing & Geospatial Discovery
- **Backend (`apps/backend` + PostgreSQL/PostGIS):**
  - Opt-in location and discovery toggles (`GET /api/locations/settings`, `PATCH /api/locations/settings`)
  - Latest-position upsert with 24-hour expiry and stale-timestamp protection (`PUT /api/locations/me`, `GET /api/locations/me`)
  - PostGIS-powered nearby search (`POST /api/locations/nearby` using `ST_DWithin` and `ST_Distance`) up to 10 km, filtering out expired locations and discovery-disabled users
- **Web (`apps/web`):**
  - Interactive `/explore` screen built with **MapLibre GL** and **OpenFreeMap** tiles
  - Radius selector (`1 km`, `2 km`, `5 km`, `10 km`), *"Search this area"* map panning, *"Use my location"* browser geolocation capture, circular avatar markers, and profile inspection panel

### 3. User Profiles & Privacy Controls
- **Backend (`apps/backend`):**
  - Profile retrieval and editing (`GET /api/userprofile`, `PATCH /api/userprofile/update`, `GET /api/userprofile/:userId`)
  - `PUBLIC` / `PRIVATE` visibility enforcement (private bios are withheld from nearby discovery responses)
- **Web (`apps/web`):**
  - Responsive Profile (`/profile`), Edit Profile (`/profile/edit`), and Settings (`/settings`) pages with desktop sidebar and mobile navigation

### 4. Database & Monorepo Foundation
- **Database (`packages/db`):**
  - **Prisma 7** (`@prisma/adapter-pg`) with PostgreSQL + PostGIS migrations
  - Models: `User`, `UserProfile`, `Session`, `RefreshToken`, `Location`
  - Idempotent geospatial seed script (`prisma/seed.ts`) generating nearby test users around configurable coordinates
- **Monorepo:** Turborepo + `pnpm` workspaces with shared TypeScript and ESLint configs

---

## Roadmap (What's Next)

- [ ] **Friends & Safety:** Friend requests, friend list management, and user blocking
- [ ] **Real-Time Communication (Socket.IO):** Authenticated WebSocket layer for live chat, typing indicators, read receipts, and presence
- [ ] **Pings & Notifications:** Real-time friend pings and Firebase Cloud Messaging (FCM) push notifications
- [ ] **Mobile App (`apps/mobile`):** React Native TypeScript client connected to the same backend APIs and sockets

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Monorepo** | Turborepo, pnpm workspaces, TypeScript |
| **Web (`apps/web`)** | Next.js 16, React 19, Tailwind CSS v4, TanStack Query, React Hook Form, Axios, MapLibre GL |
| **Backend (`apps/backend`)** | Node.js, Express 5, Zod, JWT (`jsonwebtoken`), `bcrypt`, `express-rate-limit` |
| **Database (`packages/db`)** | PostgreSQL (PostGIS), Prisma 7 (`@prisma/adapter-pg`) |
| **Mobile (`apps/mobile`)** | React Native, TypeScript *(planned)* |

---

## Repository Structure

```text
FynD/
├── apps/
│   ├── backend/          # Express 5 REST API (auth, locations, userprofile)
│   ├── web/              # Next.js 16 web client (/explore, /profile, /settings, /signin, /signup)
│   └── mobile/           # React Native mobile client (upcoming)
├── packages/
│   ├── db/               # Prisma 7 schema, migrations, seed script, and shared PrismaClient
│   ├── ui/               # Shared UI components
│   ├── eslint-config/    # Shared ESLint configurations
│   └── typescript-config/# Shared TypeScript configurations
├── turbo.json
└── pnpm-workspace.yaml
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 24`
- **pnpm** `11.x`
- **PostgreSQL** with the **PostGIS** extension enabled (e.g. Neon or local Postgres)

### 1. Install dependencies
```bash
pnpm install
```

### 2. Configure environment variables
- **`packages/db/.env`**
  ```env
  DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DB_NAME?sslmode=verify-full"
  ```
- **`apps/backend/.env`**
  ```env
  DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DB_NAME?sslmode=verify-full"
  JWT_ACCESS_SECRET="replace-with-at-least-32-characters-random-secret"
  WEB_ORIGIN="http://localhost:3000"
  PORT=4000
  NODE_ENV="development"
  ```
- **`apps/web/.env.local`** *(optional — defaults to `http://localhost:4000`)*
  ```env
  NEXT_PUBLIC_API_URL="http://localhost:4000"
  ```

### 3. Run migrations, build `db`, and (optionally) seed test users
```bash
pnpm --filter db db:migrate
pnpm --filter db build
pnpm --filter db db:seed
```

### 4. Start the apps
```bash
# Run all workspace dev servers via Turborepo
pnpm dev

# Or run backend and web individually
pnpm --filter backend dev
pnpm --filter web dev
```

### Useful Workspace Scripts
```bash
pnpm build         # Build all apps and packages
pnpm check-types   # Type-check all workspaces
pnpm lint          # Lint across the monorepo
pnpm format        # Format code with Prettier
```
