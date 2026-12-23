import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { isCurrency } from "@/lib/currencies";
import { shopAccessWhere } from "@/lib/shop-access";
import { legalGate, SELLER_DOCUMENTS } from "@/lib/legal";
import { cleanShopName } from "@/lib/shop-settings";
import { PLAN_FIELDS } from "@/lib/plans";
import { limitCheck, planDenied } from "@/lib/entitlements";
import { isLocale, normaliseLocale } from "@/lib/locales";

const CLOSED = Symbol("closed");

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const shops = await prisma.shop.findMany({
    where: shopAccessWhere(user.id),
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      logo: true,
      theme: true,
      themePalette: true,
      currency: true,
      locale: true,
      game: true,
      ownerId: true,
      lastPluginAt: true,
    },
  });

  // server_connected: a plugin has polled for the shop at least once, so the list can flag stores that take
  // payments but cannot deliver yet. The time itself stays on the shop and servers endpoints.
  return ok({
    shops: shops.map(({ ownerId, lastPluginAt, ...shop }) => ({ ...shop, owned: ownerId === user.id, server_connected: Boolean(lastPluginAt) })),
  });
}

export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const cleaned = cleanShopName(body?.name);
  if (cleaned.error) return fail(cleaned.error);
  const { name } = cleaned;

  const currency = isCurrency(body?.currency) ? String(body.currency).toUpperCase() : "PLN";
  if (body?.locale !== undefined && !isLocale(body.locale)) return fail("Unsupported language");
  const locale = normaliseLocale(body?.locale);

  const gate = await legalGate(user.id, SELLER_DOCUMENTS);
  if (gate) return gate;

  const shop = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quickshop:shops:${user.id}`}))`;
    const live = await tx.user.updateMany({
      where: { id: user.id, deletedAt: null, deletionRequestedAt: null },
      data: { updatedAt: new Date() },
    });
    if (live.count === 0) return CLOSED;
    const owner = await tx.user.findUnique({ where: { id: user.id }, select: { ...PLAN_FIELDS } });
    // Stores kept from a bigger plan stay; the limit only stops opening another one.
    const owned = await tx.shop.count({ where: { ownerId: user.id } });
    const denial = limitCheck(owner, "shops", owned);
    if (denial) return { denial };
    return tx.shop.create({
      data: { ownerId: user.id, name, currency, locale, game: "MINECRAFT" },
      select: { id: true, name: true, currency: true, locale: true },
    });
  });
  if (shop === CLOSED) return fail("This account is being deleted", 409);
  if (shop.denial) return planDenied(shop.denial);

  return ok({ shop, shop_id: shop.id }, { status: 201 });
}
