import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getDb, safeEqual } from "./_lib/payment";

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "Method not allowed." });
    }

    const adminToken = process.env.ADMIN_API_TOKEN || "";
    const suppliedToken = String(req.headers["x-admin-token"] || "");
    if (!safeEqual(adminToken, suppliedToken)) {
        return res.status(401).json({ error: "Administrator authentication failed." });
    }

    try {
        const sql = getDb();
        const summary = await sql`
      SELECT
        COUNT(*) FILTER (WHERE status = 'paid')::int AS paid,
        COUNT(*) FILTER (WHERE status = 'pending' AND hold_expires_at > now())::int AS pending,
        COUNT(*) FILTER (WHERE status = 'pending' AND hold_expires_at <= now())::int AS expired,
        COUNT(*) FILTER (WHERE status = 'capacity_reached')::int AS capacity_reached
      FROM qe_bootcamp_registrations
    `;
        const reservations = await sql`
      SELECT
        receipt_reference, full_name, email, phone, hours, amount_due, amount_paid,
        CASE WHEN status = 'pending' AND hold_expires_at <= now() THEN 'expired' ELSE status END AS status,
        flutterwave_transaction_id, created_at, hold_expires_at, paid_at
      FROM qe_bootcamp_registrations
      ORDER BY created_at DESC
      LIMIT 200
    `;

        return res.status(200).json({ summary: summary[0], reservations });
    } catch (error) {
        return res.status(500).json({
            error: error instanceof Error ? error.message : "Could not load reservation register."
        });
    }
}
