import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
    confirmPaidReservation,
    fetchFlutterwaveTransaction,
    readSignedReference,
    safeEqual
} from "./_lib/payment";

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return res.status(405).send("Method not allowed.");
    }

    const secret = process.env.FLW_SECRET_KEY || "";
    const webhookHash = process.env.FLW_SECRET_HASH || "";
    const suppliedHash = String(req.headers["verif-hash"] || "");
    if (!secret || !webhookHash || !safeEqual(suppliedHash, webhookHash)) {
        return res.status(401).send("Invalid webhook signature.");
    }

    try {
        const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
        const transactionId = String(body.data?.id || "");
        const reference = String(body.data?.tx_ref || "");
        const notifiedStatus = String(body.data?.status || "").toLowerCase();
        const signed = readSignedReference(reference, secret);

        // Pending/failed notifications are not receipt-worthy. Flutterwave can send
        // another webhook when an asynchronous transfer later settles successfully.
        if (notifiedStatus && notifiedStatus !== "successful") {
            return res.status(200).send("Payment is not successful yet.");
        }

        // Acknowledge unrelated/invalid events; only signed Quantum Eagles references are processed.
        if (!/^\d{1,24}$/.test(transactionId) || !signed) {
            return res.status(200).send("Ignored.");
        }

        const transaction = await fetchFlutterwaveTransaction(transactionId);
        if (String(transaction.id) !== transactionId || transaction.tx_ref !== reference) {
            return res.status(200).send("Ignored.");
        }
        await confirmPaidReservation(transaction, reference, signed);
        return res.status(200).send("Verified.");
    } catch {
        // Non-2xx tells Flutterwave to retry transient failures.
        return res.status(500).send("Verification temporarily unavailable.");
    }
}
