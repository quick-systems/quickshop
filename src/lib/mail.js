import nodemailer from "nodemailer";

const HOST = process.env.SMTP_HOST;
const PORT = Number(process.env.SMTP_PORT ?? 465);
const USER = process.env.SMTP_USER;
const PASS = process.env.SMTP_PASSWORD;
const FROM = process.env.SMTP_FROM || `quickshop <${USER}>`;

export function isMailConfigured() {
  return !!(HOST && USER && PASS);
}

/**
 * Sends one email over the configured SMTP account. Returns false (never throws)
 * when mail is not configured or there is no recipient, so callers can fire it
 * without guarding every path.
 */
export async function sendMail({ to, subject, html, attachments }) {
  if (!isMailConfigured() || !to) return false;
  const transporter = nodemailer.createTransport({
    host: HOST,
    port: PORT,
    secure: PORT === 465,
    auth: { user: USER, pass: PASS },
  });
  await transporter.sendMail({ from: FROM, to, subject, html, attachments });
  return true;
}
