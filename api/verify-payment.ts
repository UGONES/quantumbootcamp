import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
    amountForHours,
    confirmPaidReservation,
    fetchFlutterwaveTransaction,
    getDb,
    readSignedReference
} from "./_lib/payment";

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return res.status(405).json({ error: "Method not allowed." });
    }

    try {
        const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
        const transactionId = String(body.transaction_id || body.transactionId || "");
        const reference = String(body.tx_ref || body.txRef || "");
        const secret = process.env.FLW_SECRET_KEY || "";
        const signed = readSignedReference(reference, secret);

        if (!/^\d{1,24}$/.test(transactionId) || !signed) {
            return res.status(400).json({
                verified: false,
                error: "Valid transaction ID and signed payment reference are required."
            });
        }

        const transaction = await fetchFlutterwaveTransaction(transactionId);
        if (String(transaction.id) !== transactionId || transaction.tx_ref !== reference) {
            return res.status(400).json({ verified: false, error: "Transaction does not match this reservation." });
        }

        const sql = getDb();
        const rows = await sql`
      SELECT full_name, email, phone, hours, amount_due
      FROM qe_bootcamp_registrations
      WHERE registration_id = ${signed.id} AND tx_ref = ${reference}
      LIMIT 1
    `;
        const registration = rows[0] as {
            full_name: string; email: string; phone: string; hours: number; amount_due: number
        } | undefined;

        if (!registration) {
            return res.status(404).json({ verified: false, error: "Registration record not found." });
        }
        const minimumExactAmount = 100000 * signed.hours / 60;
        if (Number(registration.hours) !== signed.hours ||
            Number(registration.amount_due) < minimumExactAmount - 0.01 ||
            Math.ceil(Number(registration.amount_due) - 1e-9) !== amountForHours(signed.hours)) {
            return res.status(409).json({ verified: false, error: "The stored reservation does not match its signed payment reference." });
        }

        const confirmed = await confirmPaidReservation(transaction, reference, signed);
        if (confirmed.result_status !== "paid" || !confirmed.receipt_reference) {
            return res.status(409).json({
                verified: false,
                status: confirmed.result_status,
                error: "Payment was received but a seat could not be allocated. Contact the organiser with your transaction ID."
            });
        }

        return res.status(200).json({
            verified: true,
            status: "paid",
            receiptReference: confirmed.receipt_reference,
            transactionId: String(transaction.id),
            transactionReference: reference,
            amount: Number(transaction.amount),
            currency: transaction.currency,
            hours: Number(registration.hours),
            paymentType: transaction.payment_type || "Flutterwave",
            customer: {
                name: registration.full_name,
                email: registration.email,
                phone: registration.phone
            }
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const pending = /not successful|below the required|does not cover/i.test(message);
        return res.status(pending ? 409 : 502).json({
            verified: false,
            error: pending
                ? "Payment is not confirmed yet or does not cover the selected hours. If you used bank transfer, wait for settlement and check again."
                : "Payment verification is temporarily unavailable. Please try again shortly."
        });
    }
}
