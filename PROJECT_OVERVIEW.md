# FundiWako — Project Overview and Workflow

> A practical orientation guide for a developer or AI assistant joining this codebase. It describes the implementation found in the repository; integrations that are mocked or not verified are called out explicitly.

## 1. What the project does

FundiWako is a Kenya-focused services marketplace. It connects people and businesses that need work done (clients) with skilled local artisans (fundis), such as plumbers, electricians, carpenters, painters, and other service providers.

The site supports two related ways to find work:

1. **Book a fundi:** A client searches fundi profiles and requests a service. The fundi can accept with a quote; the client can fund the agreed amount through an escrow-oriented M-Pesa flow; the fundi completes the work; and the client confirms completion and can leave a review.
2. **Post a marketplace job:** A client posts a job with its category, location, budget, and requirements. Fundis submit proposals. The application also has contracts and milestone data structures for work awarded from a proposal.

The platform also includes profiles and portfolios, messaging, ratings, wallets and transactions, disputes, connections, recommendations, internships/recruitment, and an admin workspace.

## 2. People and roles

| Role | Main activities |
|---|---|
| **Visitor** | Browse the public site, search fundis, view public information, and start registration or sign-in. |
| **Client** | Maintain a client profile; search and compare fundis; request bookings; post jobs; message providers; make payments; manage wallet activity; raise disputes; and review completed work. |
| **Fundi** | Apply/register as a service provider; maintain a professional profile, skills, portfolio, and certificates; respond to bookings and proposals; communicate with clients; and manage work. |
| **Admin** | Review fundi applications, manage users and postings, view marketplace activity and statistics, and administer supported platform workflows. |

Authentication uses NextAuth's credentials provider. Users sign in with email or a Kenyan phone number and a password. Passwords are hashed with bcrypt; the session uses a JWT and carries the user's id and role. Page redirects are handled in `proxy.ts` for selected workspace routes; API handlers also perform their own session and role checks.

## 3. Architecture at a glance

```text
Browser
  │
  ├── Public pages and role workspaces (Next.js App Router)
  │     ├── Server-rendered page data where appropriate
  │     └── React client components for forms, filters, dashboards, and interactions
  │
  ├── /api/* (Next.js Route Handlers)
  │     ├── Authenticate session and check role/ownership
  │     ├── Validate request data (mostly Zod schemas)
  │     └── Call shared application/service helpers
  │
  ├── Shared libraries (lib/)
  │     ├── MongoDB access and domain helpers
  │     ├── Auth, validation, logging, and payment reconciliation
  │     └── Email, M-Pesa, encryption, search, and catalog helpers
  │
  ├── MongoDB (users, bookings, jobs, messages, transactions, etc.)
  │
  └── External services (configured integrations)
        ├── Safaricom Daraja / M-Pesa
        ├── SMTP email
        └── SMS provider hooks
```

### Main technology

- **Framework:** Next.js 16 App Router, React 19, and TypeScript.
- **Styling/UI:** Tailwind CSS, shared React components, and Lucide icons.
- **Persistence:** MongoDB Node.js driver (no ORM is used as the central data layer).
- **Authentication:** NextAuth.js credentials provider, JWT sessions, and bcrypt password hashing.
- **Validation:** Zod and shared schemas in `lib/validation.ts`.
- **Payments:** M-Pesa Daraja client code in `lib/mpesa.ts`, plus transaction and callback handlers.
- **Communication:** REST endpoints for messages; Socket.IO client/provider code is present, but the root provider tree currently only installs `SessionProvider`, so do not assume live socket features are active throughout the site.

### Where to look

| Path | Responsibility |
|---|---|
| `app/` | Route pages, layouts, React components, and API route handlers. |
| `app/api/` | Server-side REST-style endpoints for auth, search, jobs, bookings, payments, messages, profiles, admin, and other features. |
| `app/components/` | Shared UI such as the navbar, search bar, worker cards, booking modal, messaging UI, portfolio gallery, and dashboard route shell. |
| `app/fundi/`, `app/dashboard/`, `app/admin/` | Fundi, client, and admin workspaces. |
| `lib/` | MongoDB access, models, validation, payment/auth helpers, activity/audit logging, service catalog, search, and integration clients. |
| `lib/models/` | TypeScript interfaces describing MongoDB documents; these are not a separate database schema migration system. |
| `scripts/` | Database seeding, index creation, and migration utilities. |
| `tests/` | Node test-runner tests for fundi search matching and payment reconciliation. |
| `proxy.ts` | Route-level redirects for selected authenticated pages and role-specific workspace pages. |

The global layout in `app/layout.tsx` supplies the session provider, site navigation/footer, and workspace shell. The home page is in `app/page.tsx`; it combines service/testimonial data with MongoDB marketplace counts and featured verified fundis.

## 4. Website navigation and user journeys

### Public discovery

1. A visitor lands on `/`.
2. The home page presents service categories, marketplace statistics, featured verified fundis, testimonials, and calls to action.
3. The visitor enters a service and/or location in the search bar. Service suggestions load from `/api/services`; location suggestions are built into the UI.
4. The search bar navigates to `/search?service=…&location=…#results`.
5. The search page calls `/api/location/search` with service, location, minimum rating, and maximum price filters.
6. Results appear as worker cards. A visitor can open a fundi profile, register/sign in, or begin a booking where the relevant action requires an account.

Search results are sourced from MongoDB. Some other parts of the site have fallback/demo data; see [Known limitations](#9-known-limitations-and-verification-status).

### Account registration and sign-in

1. A visitor chooses client registration or “Become a Fundi.”
2. Registration is submitted to `POST /api/auth/register`; the handler validates inputs, checks duplicate email/phone, hashes the password, creates the user, and sends an email verification message.
3. For fundis, registration also creates a pending worker application. Certificate files can be attached to a fundi application and stored in MongoDB.
4. The user signs in through NextAuth's credentials route. The session contains the user's id and role.
5. The app directs clients, fundis, and admins to their role-appropriate workspace. Some protected pages redirect unauthenticated or wrong-role users through `proxy.ts`; APIs independently check authorization.

Email verification and fundi approval are represented in the implementation. Do not infer from the UI alone that every action is blocked until verification/approval: access behavior is enforced separately by individual pages and endpoints.

### Client booking and escrow-oriented payment

```text
Search fundis
  → open a fundi profile
  → client requests a booking (status: pending)
  → fundi accepts with a positive whole-KES quote (status: accepted)
  → client funds the quote through M-Pesa STK Push
  → callback reconciles the transaction and holds escrow funds
  → once funded, fundi starts the job (status: in_progress)
  → fundi marks work complete (completion_requested)
  → client confirms (completed)
  → client can submit/update a 1–5 star review
```

The booking handler enforces role and ownership checks and constrains status transitions. A fundi cannot start until escrow is funded; a client cannot confirm until the fundi requests completion. The payment callback matches the transaction, checks the amount and receipt, handles duplicate callbacks, and marks successful booking funds as held. Disputes and payout-related endpoints also exist.

This describes intended code flow, not proof of a real-money transaction or payout. M-Pesa may be simulated in development or when configured for mock mode.

### Client-posted jobs and proposals

1. A signed-in client creates a job using the jobs UI and `POST /api/jobs`.
2. The job is stored in `marketplace_jobs` with status `open`.
3. Fundis browse open jobs and submit a proposal through `/api/jobs/[id]/proposals`.
4. The client can retrieve proposals for their job; an admin can also view them.
5. The codebase includes marketplace contract records and a contracts endpoint, including milestone status fields.

The proposal endpoint prevents a fundi from proposing on their own client's job and prevents duplicate proposals where the database index enforces uniqueness. Review the relevant route handlers before changing award/contract behavior; not every state transition is summarized here.

### Messaging and social features

- `/messages` and `/messages/[id]` provide conversation and thread views.
- Message endpoints create/find conversations, write messages, update unread counts, and expose conversation/message operations.
- Other endpoints support connections and suggestions, activity feeds, profile views, skill endorsements, and recommendations.
- Socket.IO client/provider code contains online/typing state handling, but it is not mounted in the root provider as currently written. HTTP persistence is the clear implemented baseline.

### Internships, recruitment, and admin

- Internship pages and APIs show corporate postings and accept applications.
- Corporate recruitment/posting tools are separate from client marketplace jobs.
- Admin routes cover overview data, users, fundi applications/certificates, internships, and corporate postings.
- Admin dashboard data is aggregated from MongoDB records such as jobs, bookings, transactions, and activities.

## 5. Main feature areas

- **Marketplace discovery:** service catalog, location search, rating/price filters, fundi profile cards, featured providers, and public profiles.
- **Fundi onboarding and profiles:** registration, pending application review, profile details, skills, certificates, portfolio, availability, and rates.
- **Bookings:** booking requests, quotes, status transitions, contact-access helpers, activity logging, and reviews.
- **Job marketplace:** client job posts, fundi proposals, contracts, and milestone-oriented data.
- **Payments:** booking escrow transactions, wallet top-ups/payments, M-Pesa status/callback handling, and payout routes.
- **Communication:** direct messages, conversations, unread counts, connections, and notifications/activity data.
- **Trust and administration:** verification status, certificates, ratings, disputes, admin user/application management, and overview metrics.
- **Career opportunities:** internships, corporate postings, and internship applications, with admin filtering and unique-applicant counts by TVET institution.
- **Legal/public information:** FAQ, contact, pricing, terms, privacy, and data-protection pages.

## 6. API and data organization

Endpoints use Next.js App Router handlers under `app/api`. Common endpoint groups include:

| Endpoint area | Example responsibility |
|---|---|
| `/api/auth/*` | Credentials session, registration, password reset, and email/phone verification. |
| `/api/location/search`, `/api/workers`, `/api/services` | Find providers and load service catalog data. |
| `/api/bookings` | Create/list bookings and apply permitted status transitions. |
| `/api/jobs/*`, `/api/contracts` | Client job posts, proposals, and contract records. |
| `/api/payments/*`, `/api/wallet/*` | STK push, callbacks, transaction status, wallet, and payouts. |
| `/api/messages/*`, `/api/connections/*` | Conversations, messages, and social connections. |
| `/api/ratings/*`, `/api/disputes/*` | Reviews and dispute workflows. |
| `/api/admin/*` | Admin overview, user, application, and posting management. |

MongoDB collection names used by current handlers include:

`users`, `worker_applications`, `worker_application_certificates`, `services`, `bookings`, `ratings`, `marketplace_jobs`, `marketplace_proposals`, `marketplace_contracts`, `transactions`, `wallets`, `conversations`, `messages`, `activities`, `audit_logs`, `corporate_postings`, and internship/application-related collections.

Collections are accessed through `lib/mongodb.ts` and `lib/db.ts`. The app uses flexible MongoDB documents with TypeScript interfaces in `lib/models/`; for a new field or workflow, inspect both the route handler and the data currently written to that collection. Index setup is available through `npm run create-indexes`.

## 7. Local development

1. Install dependencies with `npm install` (or `npm ci` for a clean lockfile install).
2. Copy `.env.local.example` to `.env.local` and provide local/development values. **Do not share or commit `.env.local` or real credentials.**
3. Ensure MongoDB is reachable; this app uses MongoDB for most user-facing workflows.
4. Start the development server with `npm run dev`, then open `http://localhost:3000`.

Useful scripts:

```bash
npm run dev
npm run lint
npm test
npx tsc --noEmit
npm run build
npm run seed-db
npm run create-indexes
```

The required environment variable names and deployment checklist are documented in `.env.local.example` and `DEPLOYMENT_GUIDE.md`. Typical configuration includes MongoDB, NextAuth, encryption, SMTP, M-Pesa, and SMS-provider settings. Use non-production credentials for local work.

## 8. Guidance for another AI working in this repository

1. Read the relevant route page and its matching API handler before changing a workflow.
2. Trace the shared helpers in `lib/` and the collection/model types before editing data behavior.
3. Preserve session, role, ownership, validation, and status-transition checks in API handlers.
4. Treat payment callbacks as asynchronous and potentially repeated; preserve reconciliation/idempotency behavior.
5. Keep client/server boundaries clear: interactive components use client-side React; database access and secrets belong on the server.
6. Check existing tests and add focused tests for behavior being changed. Run targeted checks, then TypeScript/build checks as appropriate.
7. Avoid reading or exposing `.env.local`; use `.env.local.example` for variable names only.
8. For Next.js-specific changes, consult the installed Next.js documentation under `node_modules/next/dist/docs/`, as this repository uses Next.js 16.

## 9. Known limitations and verification status

The repository's `AUDIT_REPORT.md` (dated 2026-12-03) and `FUNCTIONALITY_CHECKLIST.md` distinguish implemented code from end-to-end verification. In particular:

- The audit recorded a passing TypeScript check and production build, but a repository-wide lint run failed with 121 errors and 47 warnings at that time.
- MongoDB connectivity had intermittent timeouts/resets during the audited build; database-dependent flows therefore need validation in the target environment.
- Real M-Pesa initiation, callbacks, escrow release, and payout were not verified end-to-end. Development/mock responses are not evidence of a real payment.
- Phone OTP behavior was described by the audit as mock/in-memory and not a production SMS-backed verification integration. Confirm the current handler and deployment configuration before relying on it.
- The audit reported that `ENCRYPTION_KEY` was unset in its build environment. Configure and validate it before using features that encrypt sensitive fields.
- Some services, search, or internship paths have fallback/demo data. Confirm whether results are live database records before treating them as production data.
- Most checklist items are marked implemented but still awaiting live database, browser, provider, or role-based verification.

These are verification notes, not a guarantee that every issue is still present or unchanged. Re-run the relevant checks against the current environment before deployment.

## 10. Helpful project documents

- `README.md` — short setup and tech-stack introduction.
- `SETUP.md` — setup notes.
- `DEPLOYMENT_GUIDE.md` and `DEPLOYMENT.md` — deployment configuration and checklist.
- `FUNCTIONALITY_CHECKLIST.md` — feature implementation and verification matrix.
- `AUDIT_REPORT.md`, `PRODUCTION_AUDIT.md`, `PRODUCTION_READINESS_REPORT.md`, and `SECURITY_AUDIT.md` — existing audit/readiness context; each has its own scope and should not be treated as a complete substitute for current testing.
- `COMPLIANCE.md` — compliance-related notes.
- `INTEGRATION_GUIDE.md` — integration notes, some of which may describe earlier implementation phases; verify statements against the current source.
