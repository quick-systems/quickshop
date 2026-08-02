import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { getBaseUrl } from "@/lib/stripe";
import { rateLimit, tooMany, getClientIp } from "@/lib/ratelimit";

/** How long a confirmation link stays valid. */
const TOKEN_TTL_MS = 30 * 60 * 1000;

const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

function renderConfirmation(name, link) {
  return `
    <div style="padding:50px 20px; font-family: Arial, sans-serif; font-size:16px; color:#ddd; background:#111; text-align:center;">
      <h2 style="color:#d32f2f;">Confirm account removal</h2>
      <p>Hello, <b>${escapeHtml(name || "there")}</b>,</p>
      <p>To confirm account removal, click the button below. The link expires in 30 minutes.</p>
      <a href="${link}"
         style="display:inline-block; padding:10px 20px; background-color:#d32f2f; color:#fff; text-decoration:none; border-radius:10px;">
         Delete Account
      </a>
      <p style="margin-top:20px;">If you didn't request account removal, ignore this message.</p>
      <hr>
      <small>quickshop</small>
    </div>
  `;
}

/**
 * Issues the account-deletion confirmation token and emails the link.
 *
 * The token is generated, stored and mailed entirely server-side: it is never
 * returned to the browser, so possession of a session is not enough to delete
 * an account - the user has to prove they still control the mailbox. The
 * expiry is packed into the token itself, which avoids a schema change for a
 * column only this flow would use.
 */
export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;

  // Someone with a session should not be able to mailbomb their own address.
  const limit = await rateLimit(`delete-request:${user.id}:${getClientIp(request)}`, 3, 600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  if (!isMailConfigured()) {
    return fail("Email is not configured, so account removal cannot be confirmed", 503);
  }

  const token = `${randomBytes(24).toString("hex")}.${Date.now() + TOKEN_TTL_MS}`;
  await prisma.user.update({ where: { id: user.id }, data: { deleteToken: token } });

  const link = `${getBaseUrl()}/app/account/delete/confirm?token=${encodeURIComponent(token)}`;

  try {
    await sendMail({
      to: user.email,
      subject: "Confirm account removal - quickshop",
      html: renderConfirmation(user.name, link),
    });
  } catch (mailError) {
    console.error("delete-request: sending the confirmation email failed:", mailError);
    // Don't leave a live token behind for an email that never arrived.
    await prisma.user.update({ where: { id: user.id }, data: { deleteToken: null } });
    return fail("Couldn't send the confirmation email", 502);
  }

  return ok({ sent: true });
}
