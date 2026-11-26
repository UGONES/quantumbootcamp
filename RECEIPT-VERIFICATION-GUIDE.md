# Paid seat receipt verification

## Student
A receipt is generated only after the backend verifies a successful Flutterwave transaction in NGN, checks the signed transaction reference and minimum selected-hour amount, and allocates one of the 50 seats in PostgreSQL. Pending bank transfers do not qualify. Wait for settlement and reload the receipt return page.

## Administrator
1. Open `/admin.html`.
2. Enter the `ADMIN_API_TOKEN` value stored in Vercel.
3. Load the reservation register.
4. Search by `QE-R-...` receipt reference or Flutterwave transaction ID.
5. Confirm status is `paid`, then check student name, email, phone, hours, amount, currency, transaction ID and reference.
6. Independently cross-check in the Flutterwave Dashboard → Transactions if necessary.

`pending` means not paid; `failed` means checkout failed; `capacity_reached` means the payment requires urgent manual resolution and no reservation receipt was issued. Never accept screenshots as proof on their own.
