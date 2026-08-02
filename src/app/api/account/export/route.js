import nodemailer from "nodemailer";

import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { escapeHtml } from "@/lib/utils";

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = Number(process.env.SMTP_PORT ?? 465);
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASSWORD = process.env.SMTP_PASSWORD;
const SMTP_FROM = process.env.SMTP_FROM || `quickshop <${SMTP_USER}>`;

/**
 * Gathers everything quickshop stores about the signed-in user and emails it as
 * a formatted data package. API keys are listed but their secret values are
 * never included.
 */
export async function POST() {
  const { user, error } = await requireUser();
  if (error) return error;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) {
    return fail("Email is not configured on this instance", 503);
  }
  if (!user.email) return fail("Your account has no email to send to", 400);

  const [shops, credentials, withdrawals] = await Promise.all([
    // Full shop records with every child row nested, so the export is a complete
    // copy of the shops, products, orders, codes, vouchers and categories.
    prisma.shop.findMany({
      where: { ownerId: user.id },
      include: {
        products: true,
        orders: true,
        promoCodes: true,
        vouchers: true,
        categories: true,
      },
    }),
    prisma.credential.findMany({
      where: { userId: user.id },
      // Deliberately not selecting `value` - the secret is never exported.
      select: { id: true, label: true, createdAt: true, lastUsedAt: true },
    }),
    prisma.withdrawal.findMany({ where: { userId: user.id } }),
  ]);

  const totals = shops.reduce(
    (acc, s) => {
      acc.products += s.products.length;
      acc.orders += s.orders.length;
      acc.promoCodes += s.promoCodes.length;
      acc.vouchers += s.vouchers.length;
      return acc;
    },
    { products: 0, orders: 0, promoCodes: 0, vouchers: 0 }
  );

  const data = {
    exportedAt: new Date().toISOString(),
    account: {
      id: user.id,
      name: user.name,
      email: user.email,
      plan: user.accountType === "PRO" ? "Pro" : "Basic",
      createdAt: user.createdAt,
      stripeCustomerId: user.stripeCustomerId ?? null,
      stripeSubscriptionId: user.stripeSubscriptionId ?? null,
    },
    totals: { shops: shops.length, ...totals, withdrawals: withdrawals.length },
    shops,
    credentials,
    withdrawals,
  };

  const html = renderEmail(data);

  try {
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
    });

    await transporter.sendMail({
      from: SMTP_FROM,
      to: user.email,
      subject: "Your quickshop data export",
      html,
      attachments: [
        {
          filename: "quickshop-data.json",
          content: JSON.stringify(data, null, 2),
          contentType: "application/json",
        },
      ],
    });
  } catch (e) {
    console.error("data export email failed:", e);
    return fail("Could not send the export email", 502);
  }

  return ok({ sent: true });
}

function renderEmail(data) {
  const row = (label, value) =>
    `<tr><td style="padding:6px 12px;color:#8a8a90;">${escapeHtml(label)}</td><td style="padding:6px 12px;color:#fff;font-weight:600;">${escapeHtml(value)}</td></tr>`;

  const shopRows =
    data.shops.length === 0
      ? `<tr><td style="padding:10px 12px;color:#8a8a90;">No shops.</td></tr>`
      : data.shops
          .map(
            (s) =>
              `<tr><td style="padding:8px 12px;color:#fff;font-weight:700;">${escapeHtml(s.name)}</td>` +
              `<td style="padding:8px 12px;color:#8a8a90;">${s.products.length} products · ${s.orders.length} orders · ${s.promoCodes.length} codes · ${s.vouchers.length} vouchers · ${s.categories.length} categories</td></tr>`
          )
          .join("");

  return `
  <div style="background:#0a0a0c;padding:32px;font-family:Arial,Helvetica,sans-serif;color:#ddd;">
    <div style="max-width:560px;margin:0 auto;background:#0d0d0f;border:1px solid #1c1c22;border-radius:16px;overflow:hidden;">
      <div style="padding:24px 28px;border-bottom:1px solid #1c1c22;">
        <p style="margin:0;font-size:11px;letter-spacing:3px;color:#a855f7;">QUICKSHOP</p>
        <h1 style="margin:8px 0 0;font-size:22px;color:#fff;">Your data export</h1>
        <p style="margin:8px 0 0;font-size:13px;color:#8a8a90;">Everything quickshop stores about your account.</p>
      </div>
      <div style="padding:24px 28px;">
        <p style="margin:0 0 8px;font-size:11px;letter-spacing:2px;color:#8a8a90;">ACCOUNT</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${row("Name", data.account.name || "-")}
          ${row("Email", data.account.email)}
          ${row("Plan", data.account.plan)}
          ${row("Reference", data.account.id)}
        </table>

        <p style="margin:24px 0 8px;font-size:11px;letter-spacing:2px;color:#8a8a90;">SHOPS (${data.shops.length})</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">${shopRows}</table>

        <p style="margin:16px 0 0;font-size:13px;color:#8a8a90;">Across all shops: <span style="color:#fff;font-weight:600;">${data.totals.products}</span> products, <span style="color:#fff;font-weight:600;">${data.totals.orders}</span> orders, <span style="color:#fff;font-weight:600;">${data.totals.promoCodes}</span> promo codes, <span style="color:#fff;font-weight:600;">${data.totals.vouchers}</span> vouchers.</p>

        <p style="margin:24px 0 8px;font-size:11px;letter-spacing:2px;color:#8a8a90;">API KEYS (${data.credentials.length})</p>
        <p style="margin:0;font-size:13px;color:#8a8a90;">${data.credentials.length} key(s). Secret values are never exported.</p>

        <p style="margin:24px 0 8px;font-size:11px;letter-spacing:2px;color:#8a8a90;">PAYOUTS (${data.totals.withdrawals})</p>
        <p style="margin:0;font-size:13px;color:#8a8a90;">${data.totals.withdrawals} withdrawal(s) on record.</p>

        <p style="margin:24px 0 0;font-size:12px;color:#5a5a60;">The complete machine-readable copy - every shop, product, order (with items and buyer nickname), promo code, voucher, category and payout - is attached as quickshop-data.json.</p>
      </div>
    </div>
  </div>`;
}
