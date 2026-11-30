import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getDb, safeEqual } from "./_lib/payment.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store, max-age=0, must-revalidate");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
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
    console.error("[admin-reservations] Failed to load reservation register:", error);
    return res.status(500).json({
      error: "Could not load the reservation register. Check DATABASE_URL, database availability, and the Vercel Function logs."
    });
  }
}
