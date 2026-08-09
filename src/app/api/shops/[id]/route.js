import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, requireOwnedShop, ok, fail } from "@/lib/api";
import { isCurrency } from "@/lib/currencies";
import { deleteFromR2 } from "@/lib/r2";
import { convertRate } from "@/lib/fx";
import { keptOrdersForShop } from "@/lib/orders";
import { shopAccessWhere, shopOwnerPlan } from "@/lib/shop-access";


/** Replaces shops/get.php. */
export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const shop = await prisma.shop.findFirst({
    where: { id, ...shopAccessWhere(user.id) },
    select: {
      id: true,
      name: true,
      logo: true,
      theme: true,
      currency: true,
      game: true,
      networkIp: true,
      onboardingCompleted: true,
      ownerId: true,
      // Orders that stood. A refunded one is not a sale, and this count sits
      // next to the earnings figures, which exclude them too.
      _count: { select: { products: true, orders: { where: { refundedAt: null } } } },
    },
  });

  if (!shop) return fail("Unknown shop", 404);

  /**
   * Asked for separately, and allowed to fail.
   *
   * quickshop deploys independently of the migrations that shape its database -
   * those are owned by quickpay and applied by hand - so this app can be live
   * against a schema that does not have the column yet. Selecting it above
   * would turn that ordering into a 500 on the shop's settings page; here the
   * worst case is a status badge that reads "not seen yet" until the migration
   * lands.
   */
  const lastPluginAt = await prisma.shop
    .findUnique({ where: { id }, select: { lastPluginAt: true } })
    .then((row) => row?.lastPluginAt ?? null)
    .catch(() => null);

  // Earnings are derived rather than stored, so they cannot drift. Every window
  // skips refunded orders: the seller handed that money back, so counting it
  // would report earnings they do not have.
  const kept = keptOrdersForShop(id);
  const earnedSince = (ms) =>
    prisma.order.aggregate({
      where: { ...kept, createdAt: { gte: new Date(Date.now() - ms) } },
      _sum: { price: true },
    });

  const [total, today, week, month, refunds] = await Promise.all([
    prisma.order.aggregate({ where: kept, _sum: { price: true } }),
    earnedSince(24 * 60 * 60 * 1000),
    earnedSince(7 * 24 * 60 * 60 * 1000),
    earnedSince(30 * 24 * 60 * 60 * 1000),
    prisma.order.aggregate({
      where: { shopId: id, refundedAt: { not: null } },
      _count: true,
      _sum: { price: true },
    }),
  ]);

  const sum = (result) => Number(result._sum.price ?? 0).toFixed(2);

  const { ownerId, ...rest } = shop;

  return ok({
    shop: {
      ...rest,
      onboarding_completed: shop.onboardingCompleted,
      // Members manage the shop but do not own it, and the UI hides the
      // owner-only controls (delete, team) rather than letting them 403.
      owned: ownerId === user.id,
      // When a server plugin last authenticated for this shop, so the setup
      // page can say whether it is connected without the seller going in game.
      last_plugin_at: lastPluginAt,
      total_earned: sum(total),
      earned_today: sum(today),
      earned_7d: sum(week),
      earned_30d: sum(month),
      refunded_orders: refunds._count,
      refunded: sum(refunds),
    },
  });
}

/** Replaces shops/update.php. */
export async function PATCH(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const current = await requireShop(id, user.id, { id: true, logo: true, currency: true });
  if (!current) return fail("Unknown shop", 404);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const data = {};
  let oldLogo = null;

  if (typeof body?.name === "string") {
    const name = body.name.trim();
    if (!name) return fail("Give the shop a name");
    data.name = name;
  }
  if (body?.logo !== undefined) {
    data.logo = body.logo?.trim() || null;
    // Remember the previous logo so we can free the storage after saving.
    if (data.logo !== current.logo) oldLogo = current.logo;
  }
  if (body?.theme !== undefined) {
    const themeId = body.theme?.trim() || null;

    // Pro-only themes are gated here, not just hidden in the UI, so the check
    // cannot be skipped by calling the API directly.
    if (themeId) {
      const theme = await prisma.theme.findUnique({
        where: { id: themeId },
        select: { id: true, proOnly: true },
      });
      if (!theme) return fail("Unknown theme", 404);
      // Gated on the shop owner's plan, not the caller's: Pro is bought for a
      // shop's benefit, so a Basic member must not lose access to a Pro owner's
      // themes, and a Pro member must not unlock a Basic owner's shop.
      if (theme.proOnly && (await shopOwnerPlan(id)) !== "PRO") {
        return fail("This theme is available on the Pro plan", 403);
      }
    }

    data.theme = themeId;
    // Choosing a theme is the last step of setup.
    if (themeId) data.onboardingCompleted = true;
  }
  let convertFrom = null;
  if (body?.currency !== undefined) {
    const currency = String(body.currency).toUpperCase();
    if (!isCurrency(currency)) return fail("Unsupported currency");
    data.currency = currency;
    // Remember the old currency so product prices can be converted after saving.
    if (currency !== current.currency) convertFrom = current.currency;
  }
  if (body?.networkIp !== undefined) {
    const networkIp = String(body.networkIp || "").trim();
    if (networkIp.length > 100) return fail("Network address is too long");
    data.networkIp = networkIp || null;
  }

  if (Object.keys(data).length === 0) return fail("Nothing to update");

  const shop = await prisma.shop.update({
    where: { id },
    data,
    select: { id: true, name: true, logo: true, theme: true, currency: true, networkIp: true },
  });

  // Free the old image after the new one is saved. Best-effort - a storage
  // hiccup must not fail the save.
  if (oldLogo) deleteFromR2(oldLogo);

  // Currency changed: convert every product price at today's rate so the
  // numbers still mean the same amount of money.
  let converted = 0;
  if (convertFrom) {
    const rate = await convertRate(convertFrom, data.currency);
    if (rate && rate > 0 && rate !== 1) {
      const products = await prisma.product.findMany({ where: { shopId: id }, select: { id: true, price: true } });
      await Promise.all(
        products.map((p) =>
          prisma.product.update({
            where: { id: p.id },
            data: { price: Math.round(Number(p.price) * rate * 100) / 100 },
          })
        )
      );
      converted = products.length;
    }
  }

  return ok({ shop, converted });
}

/** Replaces shops/delete.php. Owner only - a member manages a shop, not its fate. */
export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const shop = await requireOwnedShop(id, user.id, { id: true, logo: true });
  if (!shop) return fail("Unknown shop", 404);

  await prisma.shop.delete({ where: { id } });

  // The shop's logo is now orphaned - clean it up.
  if (shop.logo) deleteFromR2(shop.logo);

  return ok({ deleted: true });
}
