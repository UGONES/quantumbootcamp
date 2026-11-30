import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  confirmPaidReservation,
  fetchFlutterwaveTransaction,
  getDb,
  readSignedReference,
  safeEqual
} from "./_lib/payment.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store, max-age=0, must-revalidate");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const adminToken = (process.env.ADMIN_API_TOKEN || "").trim();
  const rawSupplied = req.headers["x-admin-token"];
  const suppliedToken = (Array.isArray(rawSupplied) ? rawSupplied[0] : String(rawSupplied || "")).trim();
  if (!adminToken) {
    return res.status(503).json({ error: "Admin access is not configured. Set ADMIN_API_TOKEN in the Vercel environment and redeploy." });
  }
  if (!safeEqual(adminToken, suppliedToken)) {
    return res.status(401).json({ error: "Administrator authentication failed." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const receipt = String(body.receipt_reference || "").trim();
    const transactionId = String(body.transaction_id || "").trim();
    const sql = getDb();
    let transaction: any;
    let reference = "";

    if (transactionId) {
      transaction = await fetchFlutterwaveTransaction(transactionId);
      reference = String(transaction.tx_ref || "");
    } else if (receipt) {
      const found = await sql`
        SELECT flutterwave_transaction_id, tx_ref
        FROM qe_bootcamp_registrations
        WHERE receipt_reference = ${receipt}
        LIMIT 1
      `;
      if (!found[0]) {
        return res.status(404).json({ verified: false, error: "Receipt reference not found in the Quantum Eagles register." });
      }
      if (!found[0].flutterwave_transaction_id) {
        return res.status(409).json({ verified: false, error: "This reservation has no linked successful Flutterwave transaction." });
      }
      reference = String(found[0].tx_ref);
      transaction = await fetchFlutterwaveTransaction(String(found[0].flutterwave_transaction_id));
    } else {
      return res.status(400).json({ error: "Enter a receipt reference or Flutterwave transaction ID." });
    }

    const signed = readSignedReference(reference, process.env.FLW_SECRET_KEY || "");
    if (!signed || String(transaction.tx_ref) !== reference) {
      return res.status(400).json({ verified: false, error: "Not a valid Quantum Eagles payment reference." });
    }

    const linked = await sql`
      SELECT registration_id
      FROM qe_bootcamp_registrations
      WHERE registration_id = ${signed.id} AND tx_ref = ${reference}
      LIMIT 1
    `;
    if (!linked[0]) {
      return res.status(404).json({ verified: false, error: "Transaction is not linked to a Quantum Eagles registration." });
    }

    const result = await confirmPaidReservation(transaction, reference, signed);
    const rows = await sql`
      SELECT receipt_reference, full_name, email, phone, hours, amount_due, amount_paid,
             status, created_at, paid_at
      FROM qe_bootcamp_registrations
      WHERE registration_id = ${signed.id}
      LIMIT 1
    `;
    const registration = rows[0] as any;
    if (!registration) {
      return res.status(404).json({ verified: false, error: "Registration record not found." });
    }

    return res.status(200).json({
      verified: result.result_status === "paid" && !!result.receipt_reference,
      status: result.result_status,
      receiptReference: result.receipt_reference,
      student: {
        name: registration.full_name,
        email: registration.email,
        phone: registration.phone
      },
      hours: Number(registration.hours),
      amountDue: Number(registration.amount_due),
      amountPaid: Number(transaction.amount),
      currency: transaction.currency,
      paymentType: transaction.payment_type || "Flutterwave",
      transactionId: String(transaction.id),
      transactionReference: reference,
      registeredAt: registration.created_at,
      paidAt: registration.paid_at
    });
  } catch (error) {
    console.error("[admin-verify] Payment/receipt verification failed:", error);
    return res.status(500).json({
      verified: false,
      error: "The server could not complete verification. Check DATABASE_URL, FLW_SECRET_KEY, Flutterwave availability, and the Vercel Function logs."
    });
  }
}
