# Quantum Eagles Bootcamp — launch checklist

## Required before public registration

- [ ] Confirm the exact programme start date.
- [ ] Confirm the exact physical venue/address in Okofia, Nnewi.
- [ ] Replace `[Phone / WhatsApp number]` with the official contact number.
- [ ] Confirm whether `quantumeagles.offcial@gmail.com` is intentionally spelled `offcial` or provide the corrected official address.
- [ ] Approve the cancellation, refund, rescheduling and missed-session policy and publish the final terms.
- [ ] Have the privacy notice and terms reviewed for the actual programme and applicable Nigerian requirements.
- [ ] Confirm the bootcamp curriculum, timetable and advertised fee are final.

## Infrastructure

- [ ] Create Neon PostgreSQL project and execute `database/schema.sql`.
- [ ] Save the Neon pooled connection string as `DATABASE_URL`.
- [ ] Create Flutterwave test credentials and configure NGN payment methods.
- [ ] Set `FLW_SECRET_KEY`, `FLW_SECRET_HASH`, `DATABASE_URL`, `ADMIN_API_TOKEN` and `SITE_URL` in Vercel.
- [ ] Set Flutterwave webhook URL to `https://YOUR-DOMAIN/api/flutterwave-webhook`.
- [ ] Configure the same webhook secret hash in Flutterwave and Vercel.
- [ ] Deploy the project root to Vercel.
- [ ] Confirm HTTPS and that `/`, `/register.html`, `/privacy.html`, `/terms.html`, `/receipt.html` and `/admin.html` load.

## Test payments (Flutterwave test mode)

- [ ] Test 1-hour and 60-hour payments.
- [ ] Test invalid registration data and omitted consent.
- [ ] Test that the sixth valid registration attempt from the same network fingerprint within 15 minutes is rate-limited.
- [ ] Test pending bank transfer, later settlement and retry on receipt page.
- [ ] Test failed checkout and ensure it releases the seat.
- [ ] Test wrong amount, wrong currency, invalid reference and mismatched transaction ID.
- [ ] Test duplicate webhook delivery.
- [ ] Test concurrent requests for the final available seat.
- [ ] Test a payment received after all seats are allocated; verify `capacity_reached` and manual-resolution workflow.
- [ ] Test invalid admin token and valid admin verification.
- [ ] Confirm no paid receipt is shown for pending, failed, expired or capacity-reached payments.

## Go live

- [ ] Switch Vercel to Flutterwave live secret key only after all test cases pass.
- [ ] Recheck webhook secret hash and webhook URL in live Flutterwave settings.
- [ ] Run one controlled low-value live transaction and verify the receipt and admin register.
- [ ] Confirm support contact details and publish the final flyer.
- [ ] Keep a daily eye on `capacity_reached`, pending and failed reservations during launch.
