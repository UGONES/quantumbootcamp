## v1.2.2 validation
- Admin structured-error formatter added and included in project smoke checks.
- Run `npm run check:project` after extracting the ZIP.

# Build and validation report — v1.2.1

## v1.2.1 changes and checks completed

- Admin page now reads response text and parses JSON safely. Vercel-generated HTML/plain-text failures are displayed with HTTP status and a short response preview rather than causing an `Unexpected token` JSON parsing exception.
- Admin APIs now return an explicit JSON 503 when `ADMIN_API_TOKEN` is missing, use normalized token header handling, set JSON/no-store headers, and log internal failures for inspection in Vercel Function logs.
- Enabled Vercel clean URLs and updated navigation links, Flutterwave payment return URL, service-worker precache/bypass routes, and cache version.
- Added no-store response headers for clean `/admin` and `/receipt` routes.
- `node scripts/check-project.mjs` passed after the updates.
- TypeScript syntax transpilation passed for all 6 API TypeScript files using the installed TypeScript compiler.
- Inline JavaScript syntax and JSON configuration checks are included in the project smoke check.

## Dependency and integration checks not completed in this workspace

- `npm install --ignore-scripts --no-audit --no-fund` timed out while reaching the package registry. Therefore a fresh dependency-backed `npm run check` / strict typecheck could not be completed for this v1.2.1 package. A direct `tsc --noEmit` attempt was blocked because `@types/node` and project dependencies were not installed.
- No Neon database credentials were supplied, so the SQL schema and live database connection were not exercised.
- No Flutterwave credentials were supplied, so checkout, bank-transfer settlement, transaction verification and webhook delivery were not tested against Flutterwave.
- No Vercel project credentials were supplied, so production deployment and actual response headers/routes were not verified.

## Required before production

1. Run `npm install` and `npm run check` on a machine with package-registry access.
2. Confirm `ADMIN_API_TOKEN`, `DATABASE_URL`, `FLW_SECRET_KEY`, `FLW_SECRET_HASH` and `SITE_URL` are set for the correct Vercel environment, then redeploy.
3. Execute `database/schema.sql` in the target Neon database.
4. Test admin access with a valid and invalid token; inspect Vercel Function logs if the register endpoint reports a database error.
5. Configure the Flutterwave webhook and test all cases in `LAUNCH-CHECKLIST.md` using test credentials.
6. Confirm programme details and legal/policy disclosures before accepting live payments.

This package is not a claim of successful live payment processing or production deployment.


## v1.2.3 — Vercel runtime module correction
- Root cause identified from production Vercel logs: the generated `/var/task/api/admin-reservations.js` contained ES module `import` syntax but Node loaded it as CommonJS.
- Corrected by setting `"type": "module"` in the root `package.json`; this applies consistently to all TypeScript API functions after Vercel transpilation.
- Added a regression check in `scripts/check-project.mjs`.
- Local smoke check validates project files and the module declaration. Production execution still requires deploying this release to Vercel.
