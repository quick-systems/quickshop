import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { billingDocuments } from "@/lib/billing-documents";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  if (!isStripeConfigured() || !user.stripeCustomerId) {
    return ok({ customer: false, invoices: [], creditNotes: [] });
  }

  try {
    const documents = await billingDocuments(getStripe(), user.stripeCustomerId);
    return ok({ customer: true, ...documents });
  } catch (err) {
    console.error("billing documents failed:", err?.code ?? err?.message ?? err);
    return fail("Could not load your invoices", 502);
  }
}
