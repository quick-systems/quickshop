import { prisma } from "@/lib/prisma";
import { requireUser, ok } from "@/lib/api";

/** Replaces users/stats.php. Identity comes from the session, not a query param. */
export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const [shops, orderAgg] = await Promise.all([
    prisma.shop.count({ where: { ownerId: user.id } }),
    prisma.order.aggregate({
      where: { shop: { ownerId: user.id } },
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
    },
  });
}
