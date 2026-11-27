# Build and validation report — v1.2.0

## Checks completed in the build workspace

- Dependency-free project smoke check passed for all required files.
- Inline JavaScript syntax parsed successfully for the landing page, registration page, receipt page, administrator page, and service worker.
- JSON parsing passed for `package.json`, `manifest.json` and `vercel.json`.
- TypeScript strict no-emit compilation passed using temporary local type declarations for the unavailable `@vercel/node` and `@neondatabase/serverless` packages, together with the installed Node.js type definitions.
- Payment helper tests passed for all eight displayed price tiers, invalid-hour rejection, Nigerian phone normalization, signed reference verification, tamper rejection and constant-time comparison.
- Strict TypeScript compilation covered every API TypeScript file (not only the shared helper).
- HTML documents were parsed and checked for missing titles and duplicate IDs; no duplicate IDs were found.
- No accidental doubled regex escapes remain in the payment and registration source files.

## Checks not possible in this workspace

- `npm install` could not complete because the package registry connection timed out in this build environment. No fake dependency packages or temporary type stubs are included in the deliverable.
- No real Neon database credentials were supplied, so the SQL schema and transaction/locking behaviour were not executed against a live PostgreSQL instance.
- No Flutterwave test or live secret keys were supplied, so checkout creation, bank-transfer settlement and webhook delivery were not exercised against Flutterwave.
- No Vercel project credentials were supplied, so deployment and production headers were not verified on a live deployment.

## Required before production

1. Run `npm install` and `npm run check` in the project directory on a machine with registry access.
2. Execute `database/schema.sql` in the target Neon database.
3. Configure the five environment variables documented in `.env.example`.
4. Configure the Flutterwave webhook and test all cases in `LAUNCH-CHECKLIST.md` using test credentials.
5. Confirm the start date, exact venue, phone/WhatsApp number, email spelling and cancellation/refund policy before publishing the flyer or accepting live payments.

The deliverable is a completed and hardened project package, but live payment and production deployment cannot be certified without the external accounts and credentials above.
