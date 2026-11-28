## v1.2.3 runtime fix
- `package.json` — declared `"type": "module"` and advanced version to 1.2.3 so Vercel Node.js treats generated API `.js` files as ES modules.
- `scripts/check-project.mjs` — verifies the ES module declaration remains present.
- `CHANGELOG.md` and `BUILD-REPORT.md` — documented the runtime fix and validation.

## v1.2.2 incremental update
- `admin.html`: added structured API error formatting for nested/string/object error payloads.
- `scripts/check-project.mjs`: added regression checks for structured error formatting.
- `package.json`: version updated to 1.2.2.

# Files changed in v1.2.0

## Updated existing files

- `.env.example` — clarified each secret and Neon pooled database URL.
- `.gitignore` — corrected to one exclusion per line and retained `.env.example`.
- `README.md` — full installation, database, payment, admin, deployment and testing guide.
- `RECEIPT-VERIFICATION-GUIDE.md` — student and administrator receipt verification steps and state meanings.
- `admin.html` — expired-hold metric, amount due/paid, token clear action and responsive summary.
- `api/_lib/payment.ts` — shared amount, phone, signed-reference, Flutterwave and constant-time comparison logic.
- `api/create-payment.ts` — server validation, consent enforcement, phone normalization, rate limit, signed reservation, integer-NGN checkout and safe error handling.
- `api/verify-payment.ts` — independent Flutterwave verification, historical checkout compatibility, database matching and receipt issuance.
- `api/flutterwave-webhook.ts` — constant-time webhook hash verification and server-side transaction re-verification.
- `api/admin-reservations.ts` — authenticated register, expired hold status and no-store response.
- `api/admin-verify.ts` — authenticated transaction/receipt verification and payment amount details.
- `database/schema.sql` — upgrade-safe amount-paid column, rate-limit function, serialized 50-seat allocation and idempotent payment confirmation.
- `index.html` — responsive tablet layout, metadata, privacy/terms links; original flyer content and design retained.
- `register.html` — whole-naira checkout prices, privacy/terms consent links and consent payload; original form pattern retained.
- `receipt.html` — retry action for pending transfers and privacy link.
- `manifest.json` — additional PWA metadata.
- `sw.js` — versioned cache, offline fallback, safe cache cleanup and exclusion of receipt/admin/API traffic.
- `vercel.json` — security headers, API no-store, service-worker headers and admin no-index/no-store.
- `package.json` — version 1.2.0, Node.js 20+ engine and project-check scripts.

## New files

- `privacy.html` — participant privacy notice.
- `terms.html` — registration and payment terms, with unconfirmed organiser policies clearly disclosed.
- `offline.html` — offline fallback page.
- `scripts/check-project.mjs` — dependency-free JSON, file, inline-JavaScript and project-integrity checks.
- `LAUNCH-CHECKLIST.md` — pre-launch, infrastructure, payment testing and go-live checklist.
- `CHANGELOG.md` — release summary.
- `FILES-CHANGED.md` — this file.
- `BUILD-REPORT.md` — validation results and remaining external launch requirements.

## Preserved unchanged

- Supplied Quantum Eagles logo and PWA icons in `assets/`.
- Existing 50-seat programme concept, 60-hour/₦100,000 programme price, six-week schedule, original flyer copy and registration fields.
- Existing static HTML + TypeScript Vercel API + PostgreSQL + Flutterwave architecture.


## v1.2.1 cumulative fixes
- `admin.html` — safely reads API response text, parses JSON only when valid, reports HTTP status and a short non-JSON response preview, and blocks empty-token submissions.
- `api/admin-reservations.ts` — explicit missing-token configuration response, normalized token header handling, JSON/no-store headers, and safe logged database diagnostics.
- `api/admin-verify.ts` — same explicit token/config handling and safe logged verification diagnostics.
- `vercel.json` — enabled `cleanUrls`.
- `index.html`, `register.html`, `receipt.html` — updated internal links to extensionless routes.
- `api/create-payment.ts` — Flutterwave redirect now returns to `/receipt`.
- `sw.js` — updated clean route cache paths, admin/receipt bypass, and cache version.
- `README.md`, `RECEIPT-VERIFICATION-GUIDE.md`, `LAUNCH-CHECKLIST.md` — updated routes and troubleshooting.
- `scripts/check-project.mjs`, `package.json`, `CHANGELOG.md` — expanded checks and versioned cumulative update.
