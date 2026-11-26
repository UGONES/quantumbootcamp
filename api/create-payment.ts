
import { randomBytes } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  amountForHours,
  getDb,
  MAX_HOURS,
  signReference
} from "./_lib/payment";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const secret = process.env.FLW_SECRET_KEY;
    const site = process.env.SITE_URL;

    if (!secret || !site) {
      return res.status(500).json({
        error: "Payment service is not configured."
      });
    }

    const b = typeof req.body === "string"
      ? JSON.parse(req.body)
      : (req.body || {});

    const name = String(b.name || "").trim();
    const email = String(b.email || "").trim().toLowerCase();
    const phone = String(b.phone || "").replace(/^\+/, "").replace(/\s+/g, "");

    const hours = Number(b.hours);

    if (!Number.isInteger(hours) || hours < 1 || hours > MAX_HOURS) {
      return res.status(400).json({
        error: "Select 1 to 60 hours."
      });
    }

    if (
      name.split(/\s+/).length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        error: "A full name and valid email are required."
      });
    }

    if (!/^234[789][01]\d{8}$/.test(phone)) {
      return res.status(400).json({
        error: "Enter a valid Nigerian mobile number."
      });
    }

    const id = randomBytes(16).toString("hex");

    const txRef = `QEBOOTCAMP-${id}-${hours}-${signReference(id, hours, secret)}`;

    const amount = amountForHours(hours);

    const registration = {
      name,
      email,
      phone,
      role: String(b.role || ""),
      school: String(b.school || ""),
      department: String(b.department || ""),
      goals: Array.isArray(b.goals) ? b.goals : [],
      experience: String(b.experience || ""),
      laptop: String(b.laptop || ""),
      projectIdea: String(b.projectIdea || "")
    };

    const sql = getDb();

    const held = await sql`
      SELECT qe_create_pending_reservation(
        ${id},
        ${txRef},
        ${name},
        ${email},
        ${phone},
        ${hours},
        ${amount},
        ${JSON.stringify(registration)}::jsonb
      ) AS result
    `;

    if (held[0]?.result !== "created") {
      return res.status(409).json({
        error: "All 50 seats are currently reserved or paid. Please contact Quantum Eagles."
      });
    }

    const base = site.replace(/\/$/, "");

    const payload = {
      tx_ref: txRef,
      amount,
      currency: "NGN",
      redirect_url: `${base}/receipt.html`,
      payment_options: "card, banktransfer, ussd, account",
      bank_transfer_options: {
        expires: 3600
      },
      customer: {
        email,
        phonenumber: phone,
        name
      },
      customizations: {
        title: "Quantum Eagles Bootcamp",
        description: `${hours} learning hour(s) reservation payment`,
        logo: `${base}/assets/quantum-eagles-logo.png`
      },
      meta: {
        product: "QE_BOOTCAMP",
        hours,
        registration_id: id
      }
    };

    const response = await fetch(
      "https://api.flutterwave.com/v3/payments",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      }
    );

    const result = await response.json() as {
      status?: string;
      message?: string;
      data?: {
        link?: string;
      };
    };

    if (
      !response.ok ||
      result.status !== "success" ||
      !result.data?.link
    ) {
      await sql`
        UPDATE qe_bootcamp_registrations
        SET status = 'failed'
        WHERE registration_id = ${id}
      `;

      return res.status(502).json({
        error: result.message || "Flutterwave could not create checkout."
      });
    }

    return res.status(200).json({
      checkoutUrl: result.data.link,
      amount,
      currency: "NGN"
    });

  } catch (e) {
    return res.status(500).json({
      error: e instanceof Error
        ? e.message
        : "Unable to start payment."
    });
  }
}
