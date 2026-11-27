import { createHmac, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const MAX_HOURS = 60;
export const MAX_SEATS = 50;
export const PROGRAMME_FEE_NGN = 100000;

export function amountForHours(hours: number): number {
  if (!Number.isInteger(hours) || hours < 1 || hours > MAX_HOURS) {
    throw new Error(`Hours must be an integer between 1 and ${MAX_HOURS}.`);
  }
  // Flutterwave V3 Standard checkout documents amount as an integer. Round up
  // to the next whole naira so no selected-hour payment is undercharged.
  return Math.ceil(PROGRAMME_FEE_NGN * hours / MAX_HOURS);
}

export function normalizeNigerianPhone(value: unknown): string {
  const raw = String(value ?? "").trim().replace(/[\s()-]/g, "");
  if (raw.startsWith("+")) return raw.slice(1);
  if (raw.startsWith("0")) return `234${raw.slice(1)}`;
  return raw;
}

export function signReference(id: string, hours: number, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${id}:${hours}`)
    .digest("hex")
    .slice(0, 32);
}

export function readSignedReference(
  ref: string,
  secret: string
): { id: string; hours: number } | null {
  if (!secret || typeof ref !== "string") return null;
  const match = /^QEBOOTCAMP-([a-f0-9]{32})-(\d{1,2})-([a-f0-9]{32})$/.exec(ref);
  if (!match) return null;

  const hours = Number(match[2]);
  if (!Number.isInteger(hours) || hours < 1 || hours > MAX_HOURS) return null;

  const expected = Buffer.from(signReference(match[1], hours, secret), "hex");
  const supplied = Buffer.from(match[3], "hex");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;

  return { id: match[1], hours };
}

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return neon(url);
}

export async function fetchFlutterwaveTransaction(id: string): Promise<any> {
  const key = process.env.FLW_SECRET_KEY;
  if (!key) throw new Error("FLW_SECRET_KEY is not configured.");
  if (!/^\d{1,24}$/.test(id)) throw new Error("Invalid Flutterwave transaction ID.");

  const response = await fetch(
    `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(id)}/verify`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json"
      },
      signal: AbortSignal.timeout(15000)
    }
  );

  let payload: { status?: string; message?: string; data?: any };
  try {
    payload = await response.json() as { status?: string; message?: string; data?: any };
  } catch {
    throw new Error("Flutterwave returned an unreadable verification response.");
  }

  if (!response.ok || payload.status !== "success" || !payload.data) {
    throw new Error(payload.message || "Flutterwave transaction verification failed.");
  }
  return payload.data;
}

export async function confirmPaidReservation(
  transaction: any,
  reference: string,
  signed: { id: string; hours: number }
): Promise<{ result_status: string; receipt_reference: string | null }> {
  // Accept the exact historical two-decimal price for already-created v1.1
  // checkouts, while new checkouts use whole-naira ceiling amounts.
  const minimumExactAmount = PROGRAMME_FEE_NGN * signed.hours / MAX_HOURS;
  if (
    transaction.status !== "successful" ||
    String(transaction.currency).toUpperCase() !== "NGN" ||
    transaction.tx_ref !== reference ||
    Number(transaction.amount) < minimumExactAmount - 0.01 ||
    !/^\d{1,24}$/.test(String(transaction.id ?? ""))
  ) {
    throw new Error("Payment is not successful, does not match this reservation, or does not cover the selected hours.");
  }

  const sql = getDb();
  const rows = await sql`
    SELECT result_status, receipt_reference
    FROM qe_confirm_paid_reservation(
      ${signed.id},
      ${reference},
      ${String(transaction.id)},
      ${Number(transaction.amount)},
      ${String(transaction.currency)},
      ${String(transaction.payment_type || "unknown")}
    )
  `;
  const row = rows[0] as { result_status: string; receipt_reference: string | null } | undefined;
  if (!row) throw new Error("The database did not return a reservation result.");
  return row;
}

export function safeEqual(left: string, right: string): boolean {
  if (!left || !right) return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
