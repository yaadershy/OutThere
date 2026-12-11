# OutThere

> Life beyond the usual.

[Architecture and API](#4-application-architecture) · [Setup](#5-setup-and-installation-instructions) · [Run and test](#6-instructions-to-run-the-application) · [Demo](#7-screenshots-or-short-demonstration)

## 1. Project name and description

OutThere is a MERN application for discovering small, real-world adventures. Users choose what fits their day, get a personalised side quest, and record completed experiences in a private journal and Adventure Passport.

## 2. Features and functionality

| Area | Implemented features |
| --- | --- |
| Account | Registration, sign-in, sign-out, profile, and saved discovery preferences |
| Discovery | Get recommendations and rerolls across 100 curated quests matched to mood, time, INR budget, company, setting, difficulty, and interests. Accept a quest from its adventure ticket. |
| Dashboard | Complete or abandon active quests and view recent completions, earned XP, and most-completed categories |
| Private journal | Filter and paginate completed adventures and edit reflections, ratings, and optional image URLs |
| Adventure Passport | Category stamps, eight achievement milestones, and progress derived from completed adventures |

The public landing page shows example quests and a labelled sample passport.

## 3. Technologies used

| Layer | Technologies |
| --- | --- |
| Frontend | React, React Router, Vite, Tailwind CSS, and Lucide |
| API and persistence | Node.js, Express, MongoDB, Mongoose, and Zod |
| Authentication | bcrypt, JWT, HTTP-only cookies, and MongoDB-backed sessions |
| Testing | Vitest 4.1.12, React Testing Library, and jsdom on the client. Node.js test runner, Supertest, and disposable MongoDB on the server. |

## 4. Application architecture

```mermaid
flowchart LR
  UI["React pages and auth state"] --> Client["Shared fetch client"]
  Client -->|"Same-origin /api/v1"| API["Express routes"]
  API --> Middleware["Origin checks, session verification and Zod validation"]
  Middleware --> Controllers["Controllers"]
  Controllers --> Services["Recommendation, adventure and passport services"]
  Services --> Models["Mongoose models"]
  Models --> DB[("MongoDB")]
```

Vite proxies API requests to Express during development. In production, Express serves `client/dist` and the API from the same origin. Login issues a 30-minute JWT in an HTTP-only, SameSite=Lax cookie with Secure enabled over HTTPS. Protected routes verify the JWT and its live MongoDB session. Logout revokes that session, and state-changing API requests require the configured browser origin.

### Repository structure

```text
package.json         Shared install, development, build, and test scripts
client/
  public/images/      Landing page artwork
  src/api/           Same-origin API client
  src/auth/          Session state
  src/components/    Shared layout and feature components
  src/content/       Landing content and preference options
  src/pages/         Public and authenticated screens
  test/              API configuration and React interaction tests
server/
  src/config/        Environment and MongoDB configuration
  src/routes/        API route definitions
  src/middleware/    Authentication, validation, and error responses
  src/controllers/   HTTP handlers
  src/services/      Business logic and database operations
  src/validation/    Zod request schemas
  src/models/        Mongoose schemas and indexes
  src/seed/          Quest catalog and idempotent seeder
  test/              Unit and HTTP integration tests
  test-support/      Supertest helpers and disposable MongoDB runner
docs/screenshots/     Captures from a local demo run
```

### Database models

| Model | Responsibility |
| --- | --- |
| `User` | Profile, unique normalised email, bcrypt hash, discovery preferences, and the previous recommendation |
| `Quest` | Seeded quest metadata, activation status, estimated time and cost, safety notes, and XP reward. A unique slug makes seeding repeatable. |
| `Adventure` | Owner, quest, lifecycle status, journal fields, and snapshots of category, estimated cost, and promised XP. A partial unique index limits each user to one active attempt per quest. |
| `Session` | JWT ID, owner, and expiry. A TTL index cleans up expired sessions. |

Completion atomically updates an owned adventure from `accepted` to `completed` and records XP once. Repeated completion requests return the saved adventure. The passport aggregates completed records for milestones, stamps, and XP totals.

### REST API overview

Paths are relative to `/api/v1`. Protected routes use the session cookie. For direct write requests, send an `Origin` matching `APP_ORIGIN` and use JSON for request bodies.

| Method and path | Purpose |
| --- | --- |
| `GET /health` | API and database readiness |
| `POST /auth/register`, `POST /auth/login` | Create an account or sign in |
| `GET /auth/me`, `PATCH /auth/preferences` | Read the signed-in profile or update preferences |
| `POST /auth/logout` | Revoke the current session |
| `POST /recommendations`, `POST /recommendations/reroll` | Get a ranked recommendation or reroll |
| `POST /adventures` | Accept a quest by `questId` |
| `GET /adventures/active`, `GET /adventures/history` | List active or terminal adventures with pagination |
| `GET /adventures/:id` | Read an owned adventure |
| `POST /adventures/:id/complete`, `POST /adventures/:id/abandon` | Finish an accepted adventure |
| `GET /adventures/journal`, `PATCH /adventures/:id/journal` | List journal entries by category and page, or edit a completed entry |
| `GET /adventures/progress` | Get completion totals, XP, category counts, stamps, and achievement progress |

Errors use `{ "error": { "code": "...", "message": "..." } }`. Unknown and unowned adventures return `404`, and conflicting lifecycle actions return `409`.

### Recommendation algorithm

1. Filter to active quests that fit the time, budget, company, and setting. Exclude quests already active for the user.
2. Avoid the previous recommendation when another eligible quest exists. Among those alternatives, prefer quests the user has not completed in the last 14 days.
3. Score candidates by mood match (30%), interest match (25%), novelty (20%), category ratings (15%), and difficulty match (10%). Missing ratings receive a neutral score. Ratings and older novelty use the latest 100 completions.
4. Randomly draw from up to five quests within 0.15 of the top score, weighted by score. An empty pool returns `200` with `quest: null` and `reason: "NO_ELIGIBLE_QUESTS"`.

The recommender uses JavaScript and the curated catalog. It calls no external AI service.

## 5. Setup and installation instructions

Use Node.js 22.12 or newer, npm, and a reachable MongoDB instance. Run the following commands from the repository root.

```bash
npm run install:all
cp server/.env.example server/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Put the generated value in `JWT_SECRET` in your local `server/.env` and configure your MongoDB URI. In PowerShell, copy the environment file with `Copy-Item server/.env.example server/.env`. Use `npm.cmd` if PowerShell blocks the npm shim.

### Environment variables

| Variable | Scope | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Server | Required application database URI |
| `JWT_SECRET` | Server | Required 32-byte base64url signing key. Keep it server-only. |
| `APP_ORIGIN` | Server | Exact browser origin, with no path or trailing slash. Defaults to `http://localhost:5173` in development. Production requires HTTPS. |
| `NODE_ENV` | Server | Defaults to `development`. Set to `production` to serve the built client. |
| `HOST`, `PORT` | Server | Bind address and port. Default to `127.0.0.1` and `5000`. |
| `TRUST_PROXY` | Server | Optional list of trusted proxy IPs or CIDRs, separated by commas |
| `VITE_API_BASE_URL` | Client | Public same-origin API path. Defaults to `/api/v1`. |
| `API_PROXY_TARGET` | Client dev server | Express proxy target. Defaults to `http://127.0.0.1:5000`. |
| `MONGOD_BINARY` | Test runner | Optional path to a compatible local MongoDB executable for offline testing |

Use the provided [.env examples](server/.env.example) for server values and [client defaults](client/.env.example) when changing the Vite proxy. Keep secrets out of client variables and version control.

## 6. Instructions to run the application

Start MongoDB, seed the catalog, and launch the API and Vite together from the repository root.

```bash
npm --prefix server run seed
npm run dev
```

Open [localhost:5173](http://localhost:5173) and register to try **Discover → Accept → Complete → Journal → Passport**. Check MongoDB readiness at [the proxied health endpoint](http://localhost:5173/api/v1/health). The seed is idempotent and reports inserted and existing quests.

For production, configure the server environment with `NODE_ENV=production`, an HTTPS `APP_ORIGIN`, `MONGODB_URI`, and `JWT_SECRET`. Serve the app behind an HTTPS reverse proxy.

```bash
npm run build
npm --prefix server start
```

### Testing

Reverified on 11 December 2026 with Node.js 22.17.0.

| Command | Verified result |
| --- | --- |
| `npm test` | 55 passed, 0 failed, 0 skipped across both suites |
| `npm --prefix client test` | 20 passed, 0 failed, 0 skipped |
| `npm --prefix server test` | 35 passed, 0 failed, 0 skipped against disposable MongoDB 8.0.40 |
| `npm --prefix client run build` | Production build passed |

`npm run verify` installs dependencies, builds the production client, and runs both suites. The full server suite launches a loopback-only MongoDB process with temporary storage. The first run can download MongoDB. Use `MONGOD_BINARY` for an offline run, or `npm --prefix server run test:unit` to skip the database-backed suites. Client tests exercise real React components with intercepted fetch responses.

## 7. Screenshots or short demonstration

Captured from the running application with a disposable MongoDB instance and a demo account. The flow began with a seeded recommendation and ended with a saved journal entry and an earned passport stamp.

![OutThere landing page showing the Life beyond the usual hero and illustrated travel postcard](docs/screenshots/landing.jpg)

[Quest discovery](docs/screenshots/discovery.jpg) · [Saved journal entry](docs/screenshots/journal.jpg) · [Adventure Passport](docs/screenshots/passport.jpg)

**Recorded demonstration and hosted deployment** are pending.

## 8. AI development experience — Code0

During the development of OutThere, I used Code0 for repository review, security analysis, bug identification, and test review and implementation. ChatGPT assisted with the initial implementation and additional code verification.

The table below documents the specific tasks performed using Code0, how its suggestions contributed to development, the checks I independently performed, and the final outcomes.

I independently reviewed and verified the implementation on 10 December 2026, followed by additional command-line testing and browser-based validation on 11 December 2026.

## 9. Specific Code0 development tasks

| Task | Code0 assistance | Independent verification and outcome |
| --- | --- | --- |
| Architecture review | Compared the codebase with the assessment plan and inspected routes, schemas, and seed data. | Confirmed the JavaScript architecture, MongoDB-backed JWT sessions, weighted recommendations, and 100 catalog entries with unique slugs. |
| Authentication and authorization review | Traced registration, session creation and revocation, origin checks, and adventure ownership. | Inspected the authentication and owner-scoped queries. The server suite passed its authentication, unauthorized access, and cross-user ownership cases. |
| Server bug hunting and regression tests | Reviewed security headers and expanded cases for password limits, pagination, journal validation, and recommendation boundaries. | Local Chrome exposed a CSP regression for HTTP journal images. The fix supports these previews on HTTP deployments and requires HTTPS for external image sources on HTTPS deployments. A server regression test covers both policies. All 35 server tests passed. |
| Client tests and dependency review | Added API-client and page coverage for the dashboard, passport, and login redirects. Used Vitest 3 during collection troubleshooting. | Dependency audit found three advisories in the downgraded tree. The patched Vitest 4.1.12 ran all 20 client tests successfully, and the client install reported zero vulnerabilities. The dashboard test now confirms completed quests leave the active list and progress is refreshed. |

Independent browser checks on 11 December 2026 covered protected-route redirects, registration, discovery and reroll, acceptance, cancellation of the abandon confirmation, completion, journal persistence and image rendering, passport progress, mobile navigation at 390px, and logout. The Vite proxy returned HTTP 200 from the health endpoint. Hosted HTTPS behaviour remains unverified.

## Known limitations

- Quests come from a curated catalog. Price and time estimates vary by location, and completion is self-reported.
- The journal accepts image URLs. Image uploads and live location tracking are outside this release.
- Login throttling is per Express process. Multi-replica deployment requires shared or edge rate limiting.
- Legacy adventures with no captured cost contribute to completion and XP totals. Zero Budget Hero counts adventures with a recorded zero cost.

## Future enhancements

- Expand regional catalog coverage and add optional accessibility metadata.
- Add account recovery and email verification.
- Add persistent browser end-to-end tests for the complete discovery and journal flow.
