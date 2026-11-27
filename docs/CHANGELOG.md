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
