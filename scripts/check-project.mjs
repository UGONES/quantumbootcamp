import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const required = [
  "index.html", "register.html", "receipt.html", "admin.html",
  "privacy.html", "terms.html", "offline.html", "manifest.json", "vercel.json",
  "sw.js", "database/schema.sql", "api/_lib/payment.ts", "api/create-payment.ts",
  "api/verify-payment.ts", "api/flutterwave-webhook.ts",
  "api/admin-reservations.ts", "api/admin-verify.ts", ".env.example", ".gitignore",
  "README.md", "RECEIPT-VERIFICATION-GUIDE.md", "LAUNCH-CHECKLIST.md", "CHANGELOG.md",
  "package.json", "tsconfig.json", "assets/quantum-eagles-logo.png", "assets/icon-192.png",
  "assets/icon-512.png", "scripts/check-project.mjs"
];
const errors = [];
for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) errors.push(`Missing required project file: ${file}`);
}

for (const file of ["package.json", "manifest.json", "vercel.json"]) {
  try { JSON.parse(fs.readFileSync(path.join(root, file), "utf8")); }
  catch (error) { errors.push(`${file} is not valid JSON: ${error.message}`); }
}

for (const file of ["index.html", "register.html", "receipt.html", "admin.html", "privacy.html", "terms.html", "offline.html", "sw.js"]) {
  if (!fs.existsSync(path.join(root, file))) continue;
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const scripts = file.endsWith(".js") ? [source] : [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1]).filter(Boolean);
  for (let i = 0; i < scripts.length; i++) {
    try { new vm.Script(scripts[i], { filename: `${file}#script-${i + 1}` }); }
    catch (error) { errors.push(`JavaScript syntax error in ${file} script ${i + 1}: ${error.message}`); }
  }
}

for (const file of ["api/_lib/payment.ts", "api/create-payment.ts", "api/verify-payment.ts", "api/flutterwave-webhook.ts"]) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  if (/(?:\\\\[dDsSwW])/.test(source)) errors.push(`Possible doubled regular-expression escape remains in ${file}`);
}

const schema = fs.readFileSync(path.join(root, "database/schema.sql"), "utf8");
for (const token of ["qe_create_pending_reservation", "qe_confirm_paid_reservation", "qe_check_bootcamp_rate_limit", "pg_advisory_xact_lock", "hold_expires_at", "capacity_reached"]) {
  if (!schema.includes(token)) errors.push(`Database schema is missing required reservation logic: ${token}`);
}

const paymentLib = fs.readFileSync(path.join(root, "api/_lib/payment.ts"), "utf8");
if (!paymentLib.includes("Math.ceil(PROGRAMME_FEE_NGN * hours / MAX_HOURS)")) errors.push("Checkout amount must round upward to whole NGN for Flutterwave V3.");
const register = fs.readFileSync(path.join(root, "register.html"), "utf8");
if (!register.includes("1 hour — ₦1,667")) errors.push("Registration page must show the integer minimum checkout amount.");
for (const amount of ["₦3,334", "₦5,000", "₦8,334", "₦16,667", "₦25,000", "₦50,000", "₦100,000"]) {
  if (!register.includes(amount)) errors.push(`Registration page is missing the expected checkout tier ${amount}.`);
}
const createPayment = fs.readFileSync(path.join(root, "api/create-payment.ts"), "utf8");
if (!createPayment.includes("phone_number: phone")) errors.push("Flutterwave customer payload must use phone_number.");
if (!createPayment.includes("qe_check_bootcamp_rate_limit")) errors.push("Registration API must apply the database-backed rate limit.");
if (fs.readFileSync(path.join(root, "admin.html"), "utf8").includes('"₦₦"')) errors.push("Admin amount display contains a duplicated currency symbol.");
if (!register.includes("consent:true")) errors.push("Registration form does not submit consent confirmation.");
if (!register.includes("/privacy.html") || !register.includes("/terms.html")) errors.push("Registration form must link to privacy and payment terms.");

if (errors.length) {
  console.error("PROJECT CHECK FAILED");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`Project smoke checks passed. Checked ${required.length} required files and inline JavaScript syntax.`);
