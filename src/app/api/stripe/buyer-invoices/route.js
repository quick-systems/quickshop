import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { findAccountForUser } from "@/lib/stripe-accounts";
import { setBuyerInvoices } from "@/lib/billing-documents";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;
  if (!isStripeConfigured()) return fail("Payments are not configured", 503);
  if (user.deletionRequestedAt) return fail("This account is being deleted", 409);

  const body = await request.json().catch(() => null);
  if (typeof body?.enabled !== "boolean") return fail("enabled must be true or false");

  const accountId = await findAccountForUser(user.id);
  if (!accountId) return fail("Connect Stripe first", 409);

  try {
    const buyerInvoices = await setBuyerInvoices(getStripe(), accountId, body.enabled);
    return ok({ buyerInvoices });
  } catch (err) {
    console.error("buyer invoice setting failed:", err?.code ?? err?.message ?? err);
    return fail("Stripe did not save the setting. Try again in a moment.", 502);
  }
}
