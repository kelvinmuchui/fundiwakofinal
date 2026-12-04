# FundiWako Project Audit

**Audit date:** 2026-12-03  
**Scope:** Features implemented or modified during the FundiWako assistance sessions, plus current repository build, type-check, and lint results. This is not a complete manual test of every page, API, user role, or production integration.

## Summary

The project currently passes TypeScript checking and completes a production build. The homepage, authentication forms, client/fundi/admin dashboards, portfolio workflow, and client-job visibility have been updated in response to the requested changes.

There are still important issues and unverified behaviors:

- Project-wide ESLint fails with **121 errors and 47 warnings**.
- The production build completes, but the MongoDB connection had timeouts/resets during static generation, and the homepage needed a retry after exceeding the 60-second generation window.
- A build warning reports that `ENCRYPTION_KEY` is not configured; encryption will not work until this is addressed.
- Portfolio writes and real M-Pesa transactions have not been confirmed end-to-end against production services.
- Phone OTP and M-Pesa flows include mock behavior and are not production integrations in their current configuration.

## Work completed

### Homepage and search

- Updated the homepage hero to follow the supplied reference: dark navy and orange branding, worker image, benefits, marketplace figures, and a call to join.
- Preserved the existing FundiWako wordmark/logo treatment and service/location search.
- Added a homepage utility bar and white navigation treatment.
- Search submissions navigate directly to `/search#results`, preserving the entered service and location as query parameters.

### Client, fundi, and admin workspaces

- Redesigned client and fundi dashboards with role-specific navigation and data-driven booking, payment, profile, messaging, portfolio, and certificate information.
- Matched dashboard accents to the website’s navy/orange palette.
- Adjusted dashboard layout and scoped top-padding rules to address obscured content/white gaps in the client, fundi, and admin dashboards.
- Made dashboard sidebars fill the available viewport height through the sign-out control.
- Added a shared workspace shell so supported sidebar destinations render in the dashboard content area while changing the URL. Home/dashboard navigation continues to navigate normally.
- Hid global navigation/footer on workspace routes to avoid duplicating dashboard chrome.
- Updated sign-in redirects to send client, fundi, and admin users to their respective dashboards.

### Portfolio and registration

- Added client-side portfolio image optimization, an upload timeout, and a combined image payload cap; the API enforces the same 3 MB total limit.
- Portfolio API code stores items in MongoDB and supports retrieval and deletion.
- Restored and exported `ensureServiceExists` for registration. It reuses a case-insensitive matching service or inserts a custom service before completing registration.
- Added password visibility controls on sign-in and both client/fundi sign-up flows.
- Added live password mismatch feedback on sign-up and retained submit-time mismatch validation.

### Admin postings

- Added a separate admin table for marketplace jobs posted by clients, alongside company postings.
- Increased the jobs API result limit to 500 for admins; non-admin users remain limited to 50.

## Current validation results

| Check | Result | Notes |
|---|---|---|
| `npx tsc --noEmit` | Pass | TypeScript check completed successfully. |
| `npm run build` | Pass with warnings | Production build exited successfully and listed the application routes. MongoDB had intermittent timeouts/resets; static generation retried the homepage after it exceeded 60 seconds. |
| Targeted ESLint on changed files | Pass with warnings | Portfolio gallery reports seven `@next/next/no-img-element` warnings and no errors. |
| `npm run lint` | Fail | 121 errors and 47 warnings across the repository. Issues include explicit `any`, unused variables, `prefer-const`, JSX entity escaping, `require()` imports, and React hook lint violations. |
| Automated test suite | Not run / not found | No `*.test.*` or `*.spec.*` files were found by the repository search. |
| `git diff --check` | Pass | No whitespace errors in the current working tree. |

The full lint results are repository-wide; this audit did not establish which diagnostics predate the work. The targeted checks provide more relevant validation for the files changed during these tasks.

## Working in code, but not verified end-to-end

- **Portfolio upload:** Client and server implement image optimization, size validation, MongoDB insertion, retrieval, and deletion. A real authenticated upload followed by reload was not completed, so database persistence in the target environment is unconfirmed.
- **Custom-service registration:** The missing helper is restored and the build succeeds, but a complete live registration using a non-catalog service was not performed.
- **Dashboard data:** Dashboard values are connected to APIs/collections in code. Live accuracy depends on MongoDB availability and the records present in that environment.
- **Client-posted jobs in Admin:** The admin API and UI are implemented, but this was not manually verified with a production admin account and real job records.
- **Password visibility and mismatch display:** Targeted lint and TypeScript pass. A live browser interaction test was not completed.
- **Payments:** Payment API routes and UI exist, but real M-Pesa initiation, callback processing, escrow release, and payout have not been verified against live credentials.

## Known issues and limitations

1. **Project-wide lint is failing.** There are 121 errors and 47 warnings across the codebase. This needs a separate cleanup pass; no unrelated lint failures were changed as part of this audit.
2. **Encryption is not configured for the build environment.** The build printed `ENCRYPTION_KEY not set`; sensitive fields that rely on this key will not be encrypted as intended in that environment. Configure the key before production use.
3. **MongoDB availability is unstable in the tested environment.** Build-time data fetching logged connection timeouts and resets before later connections succeeded. This can delay builds and makes live data-dependent flows unreliable until connectivity is stable.
4. **Phone verification is a mock flow.** The OTP endpoint stores codes in process memory, logs the OTP, and exposes it in development responses. It is not backed by a durable shared store or an SMS provider; codes can be lost across restarts or instances.
5. **M-Pesa may run in mock mode.** The integration enables mock mode when mock mode is requested or consumer credentials are absent. Successful mock results are not evidence of real payments.
6. **Fallback/mock search and service data exist.** Some data helpers fall back to mock workers or catalog/testimonial data when MongoDB is unavailable. Results in fallback mode are not necessarily live marketplace data.
7. **Portfolio gallery uses native `<img>` tags.** ESLint reports seven image optimization warnings in the gallery. These are warnings, not build blockers.
8. **Next.js middleware convention is deprecated.** The build recommends migrating from the `middleware` convention to `proxy`; the build still succeeds.

## Recommended next actions

1. Configure and validate `ENCRYPTION_KEY` using the project’s secure environment configuration.
2. Stabilize MongoDB connectivity and repeat authenticated registration, portfolio upload/reload/delete, and dashboard data checks.
3. Use a real M-Pesa sandbox configuration and test initiation, callback, status, and payout paths before enabling production transactions.
4. Replace OTP mock storage/logging with a durable TTL store and an SMS provider before production phone verification.
5. Triage project-wide lint failures, starting with errors rather than warnings.
6. Add focused automated tests for auth redirects and validation, portfolio limits/persistence, job visibility, and payment callbacks.

## Scope note

The repository contains many other routes and product areas, including messaging, bookings, ratings, disputes, recommendations, internships, wallet, and admin management. The production build enumerated these routes, but this audit did not perform a full functional or security review of every endpoint.
