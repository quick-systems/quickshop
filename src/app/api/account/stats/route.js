import { prisma } from "@/lib/prisma";
import { requireUser, ok } from "@/lib/api";
import { keptOrdersForOwner } from "@/lib/orders";

/** Replaces users/stats.php. Identity comes from the session, not a query param. */
export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const [shops, orderAgg, refundAgg] = await Promise.all([
    prisma.shop.count({ where: { ownerId: user.id } }),
    // Refunded orders are excluded: that money went back to the buyer, so it is
    // neither earned nor a sale that stood.
    prisma.order.aggregate({
      where: keptOrdersForOwner(user.id),
      _count: true,
      _sum: { price: true },
    }),
    // Reported alongside rather than dropped silently, so the totals still
    // reconcile against the seller's own order list.
    prisma.order.aggregate({
      where: { shop: { ownerId: user.id }, refundedAt: { not: null } },
      _count: true,
      _sum: { price: true },
    }),
  ]);

  // Earnings are derived from real orders now - the old user.balance column was
  // a leftover from before Stripe paid sellers directly.
  return ok({
    account_type: user.accountType === "PRO" ? "premium" : "basic",
    user_id: user.id,
    stats: {
      shops,
      products_sold: orderAgg._count,
      orders: orderAgg._count,
      earned: Number(orderAgg._sum.price ?? 0),
      refunded_orders: refundAgg._count,
      refunded: Number(refundAgg._sum.price ?? 0),
    },
  });
}
