# Paid seat receipt verification

## Student payment and receipt

1. Complete `/register.html` and select 1–60 learning hours.
2. Pay through the Flutterwave hosted checkout. The minimum payment is one hour (₦1,667).
3. Flutterwave returns the browser to `/receipt.html` with transaction details.
4. The receipt page submits the transaction ID and signed reference to `/api/verify-payment`.
5. The server retrieves the transaction directly from Flutterwave and validates its status, ID, reference, NGN currency and amount.
6. PostgreSQL allocates the seat under an advisory lock. Only a successful allocation returns a `QE-R-...` receipt reference.
7. For a bank transfer that was pending at redirect time, wait for settlement and click **Check payment again**. The webhook also processes delayed settlement.

A screenshot, transfer slip, browser query string, checkout link or pending status is not proof of payment. Do not issue a paid receipt manually from these items.

## Administrator verification

1. Open `/admin.html`.
2. Enter the `ADMIN_API_TOKEN` configured in Vercel.
3. Load the register and review paid, active pending, expired and capacity-reached records.
4. Enter a `QE-R-...` receipt reference or Flutterwave transaction ID.
5. Verify against Flutterwave. Check the student, hours, amount due/paid, currency, payment method, transaction ID and transaction reference.
6. Independently cross-check Flutterwave Dashboard → Transactions if required.

## Status meanings

- `pending`: checkout started; payment not confirmed. It may be an active or expired hold.
- `expired`: a pending checkout whose seat hold has expired. It no longer consumes a seat.
- `failed`: Flutterwave definitively failed to create checkout or the checkout creation was rejected.
- `paid`: payment verified and a seat allocated; a receipt reference exists.
- `capacity_reached`: Flutterwave payment verified but no seat was available. No automatic receipt is issued; organiser must resolve the payment promptly.

Never treat `pending`, `expired`, `failed` or `capacity_reached` as a paid seat.
