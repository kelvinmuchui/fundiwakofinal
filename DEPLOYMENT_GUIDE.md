# FundiWako Deployment Guide

## 1. Environment

Copy `.env.local.example` to the platform secret manager and set:

- `MONGODB_URI`
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `ENCRYPTION_KEY`
- SMTP variables
- M-Pesa sandbox or production credentials
- `MPESA_CALLBACK_URL`
- SMS provider credentials

Never commit `.env.local` or service credentials.

## 2. Database

1. Verify MongoDB network allowlists and replica set connectivity.
2. Run `npm run create-indexes`.
3. Confirm unique indexes and TTL OTP collection behavior.
4. Schedule and test point-in-time backups and restores.
5. Use production MongoDB credentials with minimum required privileges.

## 3. Authentication

1. Generate a 32-byte or stronger `NEXTAUTH_SECRET`.
2. Generate a stable 32-byte base64 `ENCRYPTION_KEY`.
3. Require HTTPS for all public traffic.
4. Restrict admin account creation to an existing secure admin workflow.
5. Configure password reset and email delivery.

## 4. Payments

1. Start in `sandbox` with `MPESA_MOCK_MODE=false`.
2. Configure real Daraja sandbox credentials and public callback URL.
3. Test success, cancelled, failed, duplicate and mismatched callbacks.
4. Verify transaction receipt uniqueness and wallet/booking state changes.
5. Test payout only after escrow reconciliation is proven.
6. Change to `production` only after sandbox sign-off.

## 5. SMS

Configure either:

- `AFRICAS_TALKING_USERNAME` and `AFRICAS_TALKING_API_KEY`, or
- `SMS_WEBHOOK_URL` for an authenticated internal provider endpoint.

Confirm delivery, cooldown, expiry and attempt limits with a non-production phone.

## 6. Build and deploy

```bash
npm ci
npm run lint
npm test
npx tsc --noEmit
npm run build
npm run start
```

Treat lint/build/test failures as launch blockers.

## 7. Post-deployment

- Verify sitemap and robots URLs.
- Verify authentication redirects.
- Confirm TLS and security headers.
- Configure application error monitoring.
- Monitor MongoDB, payment callbacks, payout callbacks and SMS delivery.
- Keep audit logs without credentials or OTP values.
