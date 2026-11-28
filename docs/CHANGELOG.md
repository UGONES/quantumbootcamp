## 1.2.3 — Vercel API module-runtime fix
- Declared the project as an ES module package (`"type": "module"`) so Vercel's transpiled `.js` API functions can execute their `import` statements.
- Added a project smoke check to prevent removal of the module declaration.
- This addresses the Vercel runtime crash `SyntaxError: Cannot use import statement outside a module` reported by the administrator reservations endpoint.

## v1.2.2
- Fixed admin error rendering when an API returns a structured JSON error object; the page now displays its message/details instead of `[object Object]`.

# Changelog

## v1.2.1 — Admin API diagnostics and clean URLs
- Fixed admin-page JSON parsing so Vercel text/HTML error responses produce useful HTTP diagnostics instead of `Unexpected token` exceptions.
- Added explicit missing-`ADMIN_API_TOKEN` responses, no-store JSON headers, and server-side diagnostic logging for admin endpoints.
- Kept the admin token exclusively in the request header and server environment; it is not stored in browser storage.
- Enabled Vercel clean URLs and updated internal links, Flutterwave return URL, PWA cache paths, and cache version.
- Updated launch and receipt-verification documentation and smoke checks.

# Changelog

## 1.2.0 — cumulative completion and hardening

- Preserved the supplied landing page/flyer, registration flow, assets, payment endpoints, receipt page and administrator page.
- Corrected doubled regular-expression escapes that broke server and browser validation.
- Kept already-created v1.1 pending checkout amounts verifiable while new checkouts use whole-naira integer amounts required by Flutterwave V3.
- Added server-side Nigerian phone normalization and strict validation of registration selections, field lengths and consent.
- Centralized price calculation, signed reference validation, Flutterwave transaction verification and safe secret comparison.
- Added request timeouts and safer handling of ambiguous checkout responses.
- Hardened payment confirmation against mismatched references, duplicate/different transaction IDs, underpayment and non-NGN currency.
- Extended the database schema with amount-paid tracking and indexes; retained advisory-lock seat allocation and added idempotent payment confirmation.
- Distinguished expired pending holds from active holds in the admin register.
- Added retry action for students whose bank transfer is still pending at redirect time.
- Added privacy notice, registration/payment terms, offline fallback and expanded PWA cache.
- Added security headers, no-store API/admin responses, correct `.gitignore`, smoke-check script, launch checklist and updated documentation.
- Kept unknown contact details, start date, exact venue and organiser refund policy as items requiring confirmation; no business facts were fabricated.
