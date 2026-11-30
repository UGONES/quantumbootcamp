# Quantum Eagles Bootcamp Website — v1.2.5

A static, responsive bootcamp website with a Vercel TypeScript API, Flutterwave hosted checkout, Neon PostgreSQL reservation ledger, paid-receipt verification, and a private administrator register.

## Project structure

```text
.
├── index.html                  # Original flyer/landing page, linked to registration
├── register.html               # Registration and 1–60-hour payment form
├── receipt.html                # Payment return page; receipt only after verification
├── admin.html                  # Private reservation register and transaction verifier
├── privacy.html                # Registration privacy notice
├── terms.html                  # Registration/payment terms and launch disclosures
├── offline.html                # PWA offline fallback
├── manifest.json               # Installable web app metadata
├── sw.js                       # Static-page cache; never caches payment/admin/receipt APIs
├── vercel.json                 # Deployment and security headers
├── api/
│   ├── create-payment.ts        # Validates registration, holds seat, creates checkout
│   ├── verify-payment.ts       # Independently verifies transaction and issues receipt
│   ├── flutterwave-webhook.ts  # Handles asynchronous payment settlement
│   ├── admin-reservations.ts   # Authenticated reservation register
│   ├── admin-verify.ts         # Authenticated independent payment/receipt verification
│   └── _lib/payment.ts         # Shared amount, signing, database and Flutterwave logic
├── database/schema.sql         # PostgreSQL schema and atomic seat allocation functions
├── assets/                     # Supplied Quantum Eagles logo and PWA icons
└── scripts/check-project.mjs   # Dependency-free static smoke checks
```

## Requirements

- Node.js 20 or newer.
- A Vercel account/project.
- A Neon PostgreSQL database (or compatible PostgreSQL endpoint supported by `@neondatabase/serverless`).
- A Flutterwave merchant account with API credentials and the desired NGN payment methods enabled.

## Local setup on Windows PowerShell

Extract the ZIP, open PowerShell in the project root, then run:

```powershell
npm install
Copy-Item .env.example .env.local
npm run check
npm run dev
```

`npm run check` runs the dependency-free project smoke checks and TypeScript type-check. `npm run dev` starts the Vercel development server. If PowerShell says scripts are blocked, use `npm.cmd` instead of `npm`.

## Database setup (Neon)

1. Create a PostgreSQL project at https://neon.com/.
2. Open the Neon SQL Editor.
3. Run the complete `database/schema.sql` file. It is designed to be re-run and includes an upgrade for the `amount_paid` column from the earlier v1.1 schema.
4. Copy the pooled connection string from Neon’s **Connect** dialog and place it in `DATABASE_URL` in `.env.local` and Vercel. Keep `sslmode=require`.
5. Never put the database URL in browser JavaScript or commit `.env.local`.

The registration API also applies a database-backed limit of five valid registration attempts per network fingerprint per 15 minutes. It stores a keyed HMAC fingerprint rather than a plain IP address and purges rows older than one day when a later registration attempt runs the limiter. The database uses a PostgreSQL advisory transaction lock to serialize seat allocation. A seat counts as occupied when a reservation is paid or its pending checkout hold has not expired. The maximum is 50. Checkout holds last two hours; the bank-transfer instruction is configured for one hour. Expired holds stop consuming capacity but remain in the register for audit history.

## Environment variables

Configure these in `.env.local` for local development and Vercel → Project → Settings → Environment Variables for Preview and Production as appropriate.

| Variable | Purpose |
|---|---|
| `FLW_SECRET_KEY` | Flutterwave secret API key. Use test credentials before launch. |
| `FLW_SECRET_HASH` | Exact webhook secret hash configured in Flutterwave settings. |
| `DATABASE_URL` | Neon PostgreSQL pooled connection string. |
| `ADMIN_API_TOKEN` | Private administrator API token. |
| `SITE_URL` | Public site origin, e.g. `https://your-project.vercel.app`, with no trailing slash. |

Generate an administrator token in PowerShell using Node.js:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Use the generated value as `ADMIN_API_TOKEN`. Do not use a value from a code sample. Keep all five values private. `FLW_SECRET_KEY` and `FLW_SECRET_HASH` are different credentials.

## Flutterwave configuration

1. Start with Flutterwave test-mode credentials.
2. Confirm the merchant account supports the intended NGN payment options. The request asks for `card`, `banktransfer`, `ussd`, and `account`; Flutterwave only displays methods enabled for the merchant and supported for the currency/region.
3. In Flutterwave Dashboard → Settings → Webhooks, set the webhook URL to `https://YOUR-DOMAIN/api/flutterwave-webhook`.
4. Configure a random webhook secret hash and copy the exact value into `FLW_SECRET_HASH`.
5. Enable the relevant payment event notifications.
6. Confirm the deployed `SITE_URL` matches the public HTTPS origin.

The backend creates a signed unique `tx_ref`. It does not trust the browser return URL or webhook body as proof of payment: it re-queries Flutterwave’s transaction verification endpoint and checks successful status, NGN currency, transaction ID, exact reference and minimum amount before asking PostgreSQL to allocate a seat.

## Reservation and receipt rules

- The programme price is ₦100,000 for 60 learning hours. The hourly equivalent is ₦1,666.67; checkout amounts are rounded upward to whole naira to meet Flutterwave V3 amount requirements.
- The server calculates the checkout amount as `ceil(100000 × selected hours ÷ 60)` in whole naira. It rounds upward to prevent underpayment and to match Flutterwave V3 Standard’s integer amount field.
- The minimum checkout payment is one hour: ₦1,667 (the underlying hourly rate is ₦1,666.67).
- The form permits 1–60 hours and requires registration details and privacy consent.
- A pending checkout temporarily holds one of 50 seats.
- A receipt reference (`QE-R-...`) is issued only after Flutterwave independently reports a successful NGN payment covering the selected hours and PostgreSQL successfully allocates a seat.
- Pending bank transfers do not qualify. A student can use **Check payment again** on the return page after the transfer settles.
- The webhook supports delayed settlement and independently verifies the transaction before updating the database.
- If a successful payment arrives after all 50 seats are occupied, the row is flagged `capacity_reached`; no receipt is issued. The organiser must resolve this promptly, including any refund or alternative arrangement. The system does not automatically refund payments.

## Administrator operations

1. Open `/admin` on the deployed site (the physical file remains `admin.html`).
2. Enter the `ADMIN_API_TOKEN` from Vercel.
3. Click **Load reservation register** to view paid seats, active holds, expired holds and capacity issues.
4. Enter either a receipt reference or Flutterwave transaction ID and click **Verify against Flutterwave**.
5. Confirm the displayed student, hours, amount, currency, payment method, transaction ID and reference.
6. Independently cross-check in the Flutterwave Dashboard → Transactions when needed.
7. Clear the token from the page when finished and close the browser tab. The admin page does not save the token to local storage.

The admin endpoint is protected by a server-side token and responses are marked `no-store`. Do not share the token or publish it in source control. The admin page reads API response text safely before parsing JSON, so Vercel-generated HTML/text errors are shown as diagnostic messages instead of an `Unexpected token` JSON parsing exception. If the API reports missing admin configuration, add `ADMIN_API_TOKEN` to the correct Vercel environment and redeploy. If it reports a register/database error, inspect `DATABASE_URL`, execute `database/schema.sql`, and review the `admin-reservations` function logs.

## Deploy to Vercel

1. Push the project folder to a private or public Git repository (never include `.env.local`).
2. Import the repository into Vercel; set the project root to this folder.
3. Add all five environment variables for the target environment.
4. Deploy. Vercel serves the HTML/assets and exposes the TypeScript files under `/api` as serverless functions.
5. Run the SQL schema in Neon before testing checkout.
6. Configure the Flutterwave webhook after the deployment URL is known.
7. Test the complete flow with Flutterwave test credentials before switching to live credentials.

## Test plan before launch

| Test | Expected result |
|---|---|
| Missing required field / invalid email / invalid Nigerian phone | Registration rejected; no checkout created |
| 1-hour selection | Checkout amount is ₦1,667 |
| 2-hour selection | Checkout amount is ₦3,334 |
| 3-hour selection | Checkout amount is ₦5,000 |
| 5-hour selection | Checkout amount is ₦8,334 |
| 60-hour selection | Checkout amount is ₦100,000 |
| 0, negative, decimal or over-60 hours | API rejects request |
| Consent omitted | API rejects request |
| Five valid attempts from the same network fingerprint in 15 minutes | Further valid registration attempts return HTTP 429 |
| All 50 seats held/paid | New reservation rejected |
| Two users attempt the last seat concurrently | Only one pending reservation is created |
| Flutterwave checkout creation fails definitively | Pending record marked failed; seat released |
| Payment pending / bank transfer not yet settled | No receipt issued |
| Successful payment, correct amount and reference | One seat allocated; receipt issued |
| Underpayment, wrong currency, wrong transaction ID or altered reference | No receipt issued |
| Duplicate webhook for the same successful transaction | Same reservation/receipt remains; no second seat allocated |
| Same reference with a different transaction ID | Confirmation rejected |
| Payment succeeds when capacity is full | `capacity_reached`; no automatic receipt; admin action required |
| Invalid admin token | Admin API returns 401 |
| Offline navigation | Cached programme pages/offline fallback work; payment endpoints remain unavailable |

Run the local static checks with:

```powershell
npm run check:project
npm run typecheck
```

A real payment test still requires valid Flutterwave test credentials, a reachable deployed HTTPS webhook, and the configured PostgreSQL database. Do not claim production payment readiness based only on local compilation.

## Launch details that still require organiser confirmation

The flyer and registration page now publish the confirmed phone/WhatsApp contact `09033064526` and venue `Faculty Building, EHS Classroom 1, Okofia, Nnewi, Anambra State`. The cohort start date is still to be announced. The source email is `quantumeagles.offcial@gmail.com`; confirm that spelling is intentional before relying on it. The cancellation, refund, rescheduling and missed-session policy still needs an organiser-approved written version before live payments are accepted.
