import { createHmac, randomBytes } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  amountForHours,
  getDb,
  MAX_HOURS,
  MAX_SEATS,
  normalizeNigerianPhone,
  signReference
} from "./_lib/payment.js";

const allowedRoles = new Set(["Student", "Lecturer", "Other"]);
const allowedGoals = new Set([
  "Hobby", "Business", "Talent / skill", "Career", "Research / teaching"
]);
const allowedExperience = new Set([
  "None — complete beginner",
  "Some — I have tried a little",
  "Intermediate — I have built something"
]);
const allowedLaptop = new Set(["Yes", "No", "Not sure"]);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const secret = process.env.FLW_SECRET_KEY;
    const site = process.env.SITE_URL;
    if (!secret || !site) {
      return res.status(500).json({ error: "Payment service is not configured." });
    }

    let siteOrigin: string;
    try {
      const configuredSite = new URL(site);
      const localHttp = configuredSite.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(configuredSite.hostname);
      if (configuredSite.protocol !== "https:" && !localHttp) throw new Error("SITE_URL must use HTTPS.");
      siteOrigin = configuredSite.origin;
    } catch {
      return res.status(500).json({ error: "SITE_URL must be a valid HTTPS site origin." });
    }

    let body: any;
    try {
      body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    } catch {
      return res.status(400).json({ error: "Request body must contain valid JSON." });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ error: "Invalid registration details." });
    }

    const name = String(body.name || "").trim().replace(/\s+/g, " ");
    const email = String(body.email || "").trim().toLowerCase();
    const phone = normalizeNigerianPhone(body.phone);
    const hours = Number(body.hours);

    if (!Number.isInteger(hours) || hours < 1 || hours > MAX_HOURS) {
      return res.status(400).json({ error: `Select 1 to ${MAX_HOURS} hours.` });
    }
    if (name.length < 3 || name.length > 120 || name.split(" ").length < 2 ||
        email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "A full name and valid email are required." });
    }
    if (!/^234[789][01]\d{8}$/.test(phone)) {
      return res.status(400).json({ error: "Enter a valid Nigerian mobile number." });
    }
    if (body.consent !== true) {
      return res.status(400).json({ error: "Consent is required to process this registration." });
    }

    const role = String(body.role || "");
    const experience = String(body.experience || "");
    const laptop = String(body.laptop || "");
    const goals: string[] = Array.isArray(body.goals)
      ? [...new Set<string>(body.goals.map((value: unknown) => String(value)))]
      : [];
    const school = String(body.school || "").trim();
    const department = String(body.department || "").trim();
    const projectIdea = String(body.projectIdea || "").trim();

    if (!allowedRoles.has(role) || !allowedExperience.has(experience) ||
        !allowedLaptop.has(laptop) || goals.length < 1 || goals.length > allowedGoals.size ||
        goals.some((goal: string) => !allowedGoals.has(goal)) ||
        school.length > 160 || department.length > 160 || projectIdea.length > 1500) {
      return res.status(400).json({ error: "Review the programme and registration selections and try again." });
    }

    const id = randomBytes(16).toString("hex");
    const txRef = `QEBOOTCAMP-${id}-${hours}-${signReference(id, hours, secret)}`;
    const amount = amountForHours(hours);
    const registration = {
      name,
      email,
      phone,
      role,
      school,
      department,
      goals,
      experience,
      laptop,
      projectIdea,
      consent: true,
      consentRecordedAt: new Date().toISOString()
    };

    const sql = getDb();
    const forwardedFor = req.headers["x-forwarded-for"];
    const clientIp = String(Array.isArray(forwardedFor) ? forwardedFor[0] : (forwardedFor || "unknown"))
      .split(",")[0]
      .trim();
    const requestFingerprint = createHmac("sha256", secret).update(clientIp).digest("hex");
    const rateLimit = await sql`
      SELECT qe_check_bootcamp_rate_limit(${requestFingerprint}, 5, 15) AS allowed
    `;
    if (rateLimit[0]?.allowed !== true) {
      return res.status(429).json({ error: "Too many registration attempts from this network. Please wait 15 minutes and try again." });
    }

    const held = await sql`
      SELECT qe_create_pending_reservation(
        ${id}, ${txRef}, ${name}, ${email}, ${phone}, ${hours}, ${amount},
        ${JSON.stringify(registration)}::jsonb
      ) AS result
    `;

    if (held[0]?.result !== "created") {
      return res.status(409).json({
        error: `All ${MAX_SEATS} seats are currently reserved or paid. Please contact Quantum Eagles.`
      });
    }

    const base = siteOrigin;
    const checkoutPayload = {
      tx_ref: txRef,
      amount,
      currency: "NGN",
      redirect_url: `${base}/receipt`,
      payment_options: "card, banktransfer, ussd, account",
      bank_transfer_options: { expires: 3600 },
      customer: { email, phone_number: phone, name },
      customizations: {
        title: "Quantum Eagles Bootcamp",
        description: `${hours} learning hour(s) reservation payment`,
        logo: `${base}/assets/quantum-eagles-logo.png`
      },
      meta: { product: "QE_BOOTCAMP", hours, registration_id: id }
    };

    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(checkoutPayload),
      signal: AbortSignal.timeout(20000)
    });

    let result: { status?: string; message?: string; data?: { link?: string } };
    try {
      result = await response.json() as { status?: string; message?: string; data?: { link?: string } };
    } catch {
      // A gateway timeout/invalid response is ambiguous. Leave the short-lived hold
      // to expire instead of assuming Flutterwave did not create a checkout session.
      return res.status(502).json({ error: "Flutterwave returned an unreadable checkout response. Please retry after a moment." });
    }

    if (!response.ok || result.status !== "success" || !result.data?.link) {
      await sql`
        UPDATE qe_bootcamp_registrations
        SET status = 'failed'
        WHERE registration_id = ${id} AND status = 'pending'
      `;
      return res.status(502).json({ error: result.message || "Flutterwave could not create checkout." });
    }

    return res.status(200).json({ checkoutUrl: result.data.link, amount, currency: "NGN" });
  } catch (error) {
    return res.status(500).json({
      error: "Unable to start payment. Please retry shortly or contact the organiser."
    });
  }
}
