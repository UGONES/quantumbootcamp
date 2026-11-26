import { createHmac, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
export const MAX_HOURS = 60;
export function amountForHours(hours: number): number { return Math.round((100000 * hours / MAX_HOURS) * 100) / 100; }
export function signReference(id: string, hours: number, secret: string): string {
  return createHmac("sha256", secret).update(`${id}:${hours}`).digest("hex").slice(0, 32);
}
export function readSignedReference(ref: string, secret: string): { id: string; hours: number } | null {
  const m = /^QEBOOTCAMP-([a-f0-9]{32})-(\\d{1,2})-([a-f0-9]{32})$/.exec(ref);
  if (!m) return null; const hours = Number(m[2]); if (!Number.isInteger(hours) || hours < 1 || hours > MAX_HOURS) return null;
  const a = Buffer.from(signReference(m[1], hours, secret), "hex"), b = Buffer.from(m[3], "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null; return { id: m[1], hours };
}
export function getDb() { if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured."); return neon(process.env.DATABASE_URL); }
export async function fetchFlutterwaveTransaction(id: string) {
  const key = process.env.FLW_SECRET_KEY; if (!key) throw new Error("FLW_SECRET_KEY is not configured.");
  if (!/^\\d{1,24}$/.test(id)) throw new Error("Invalid Flutterwave transaction ID.");
  const r = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(id)}/verify`, { headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" } });
  const d = await r.json() as { status?: string; message?: string; data?: any };
  if (!r.ok || d.status !== "success" || !d.data) throw new Error(d.message || "Flutterwave verification failed."); return d.data;
}
export async function confirmPaidReservation(tx: any, ref: string, signed: { id: string; hours: number }) {
  if (tx.status !== "successful" || tx.currency !== "NGN" || tx.tx_ref !== ref || Number(tx.amount) < amountForHours(signed.hours))
    throw new Error("Payment is not successful, is not NGN, or does not cover the selected hours.");
  const sql = getDb();
  const rows = await sql`SELECT result_status, receipt_reference FROM qe_confirm_paid_reservation(${signed.id},${ref},${String(tx.id)},${Number(tx.amount)},${String(tx.currency)},${String(tx.payment_type || "unknown")})`;
  const row = rows[0] as { result_status: string; receipt_reference: string | null } | undefined;
  if (!row) throw new Error("The database did not return a reservation result."); return row;
}
export function safeEqual(a: string, b: string) { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); }
