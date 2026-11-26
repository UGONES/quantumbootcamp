# Quantum Eagles Bootcamp website — v1.1.0

## Included
- `index.html`: supplied Quantum Eagles bootcamp flyer converted into a responsive landing page.
- `register.html`: clean registration form with one-hour minimum payment selection.
- `receipt.html`: issues a paid reservation receipt only after server-side verification.
- `admin.html`: private administrator receipt verification and paid-seat register.
- `api/`: TypeScript payment creation, transaction verification, webhook and administrator endpoints.
- `database/schema.sql`: Neon PostgreSQL schema and atomic 50-seat allocation functions.
- `manifest.json`, `sw.js`, `vercel.json`, assets and app icons.

## Install on Windows
Install Node.js 20+. Extract the ZIP, open PowerShell in the project folder and run:

```powershell
cd "$HOME\Downloads\quantum-eagles-bootcamp-web-v1-1"
npm install
npm run typecheck
Copy-Item .env.example .env.local
npm run dev
```

`npm install` installs production and development dependencies. `npm run install:dev` is also provided.

## Required database setup
This version uses Neon PostgreSQL for persistent registrations and paid-seat records. Create a Neon project at https://neon.tech/, open its SQL Editor, run the complete `database/schema.sql`, and set the connection string as `DATABASE_URL` locally and in Vercel. Payment checkout will fail closed if the database is not configured.

The SQL functions use a PostgreSQL advisory lock to allocate a maximum of 50 paid or active pending seats. A pending checkout holds a seat for two hours. Flutterwave bank-transfer instructions are configured to expire after one hour. If a payment succeeds after its hold expires and all seats have since been allocated, the record is marked `capacity_reached`; it must be reviewed promptly for refund/resolution and no reservation receipt is issued.

## Flutterwave and Vercel environment variables
Configure all five variables in `.env.local` and Vercel Project Settings → Environment Variables:
- `FLW_SECRET_KEY`: Flutterwave secret key (test key for testing).
- `FLW_SECRET_HASH`: exact webhook secret hash configured in Flutterwave.
- `DATABASE_URL`: Neon PostgreSQL connection string.
- `ADMIN_API_TOKEN`: long, random administrator secret.
- `SITE_URL`: deployed HTTPS origin, no trailing slash.

Configure the Flutterwave webhook URL as `https://YOUR-DOMAIN/api/flutterwave-webhook`. The webhook checks `verif-hash` and independently re-verifies the transaction with Flutterwave. Never expose server secrets in browser code or commit `.env` files.

Deploy the project root to Vercel. Vercel serves the static HTML/assets and deploys TypeScript handlers under `/api`.

## How students receive paid reservation receipts
1. Student completes the registration form and selects 1–60 learning hours.
2. Backend creates a signed transaction reference and a pending database record/seat hold.
3. Student pays using a method offered by Flutterwave. Bank transfer is available only if enabled for the merchant/currency/account.
4. Flutterwave redirects to `/receipt.html`.
5. The page sends the transaction ID and reference to `/api/verify-payment`.
6. Server checks Flutterwave transaction status is `successful`, currency is `NGN`, reference matches, and amount meets the selected hours.
7. Database confirms the reservation and allocates the seat. Only then does the API return a unique `QE-R-...` receipt reference.
Pending/failed transfers, screenshots and browser storage are not proof of payment. A pending bank transfer must settle successfully before a paid receipt is shown.

## How administrators verify a paid seat
1. Open `https://YOUR-DOMAIN/admin.html`.
2. Enter the `ADMIN_API_TOKEN` configured in Vercel.
3. Click **Load reservation register** to see paid seats, pending holds and capacity issues.
4. Enter a student's `QE-R-...` receipt reference or their Flutterwave transaction ID.
5. Click **Verify against Flutterwave**. The server checks the real Flutterwave transaction, validates its signed Quantum Eagles reference, matches it to the database, and displays the student's name, amount, hours, payment method, transaction ID and receipt status.
6. Independently cross-check in https://dashboard.flutterwave.com/ → Transactions when necessary. Search by transaction ID/reference and confirm successful status, NGN currency and amount. Do not accept screenshots or transfer slips alone.

## Payment rules
Programme fee is ₦100,000 for 60 hours. Minimum reservation payment is one hour = ₦1,666.67. Amounts are computed server-side. Only successful NGN transactions meeting the selected-hour amount can be receipted. The seat limit is enforced in the database, not browser storage.

## Before going live
Run `npm install` and `npm run typecheck`; apply the SQL schema; configure test credentials; test card, bank transfer, pending, failed, underpayment, invalid reference, duplicate webhook and administrator access; then switch to live credentials only after successful tests.

The supplied flyer still has placeholders for the programme start date, venue and phone/WhatsApp number. These must be filled before launch. The source email is `quantumeagles.offcial@gmail.com`; confirm that its spelling is intentional.
