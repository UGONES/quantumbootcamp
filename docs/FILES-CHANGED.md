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
