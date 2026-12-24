import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, requireOwnedShop, ok, fail } from "@/lib/api";
import { isCurrency } from "@/lib/currencies";
import { deleteShopUpload, deleteShopUploads } from "@/lib/r2";
import { releaseShopUpload } from "@/lib/uploads";
import { convertRate } from "@/lib/fx";
import { NOT_REFUNDED, keptOrdersForShop } from "@/lib/orders";
import { shopAccessWhere, shopOwnerPlan } from "@/lib/shop-access";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { pendingCheckouts } from "@/lib/pending-checkouts";
import { connectedAccountGone, forgetGoneAccount } from "@/lib/stripe-gone";
import { isOffered } from "@/lib/theme-public";
import { hasProThemes } from "@/lib/plans";
import { cleanShopName, convertCodeRules, convertGoal, convertProductPrices, MAX_NETWORK_ADDRESS } from "@/lib/shop-settings";
import { hasPalette, themeFromData } from "@/lib/theme-schema";
import { isLocale } from "@/lib/locales";
import { PLAN_FIELDS } from "@/lib/plans";
import { servesCustomDomain } from "@/lib/custom-domain-server";
import { seoUpdate } from "@/lib/store-seo";
import { STORE_SEO_FIELDS, forgetStoreSeo } from "@/lib/store-seo-server";

const MAX_LOGO_LENGTH = 500;

function isLogoUrl(value) {
  if (value.length > MAX_LOGO_LENGTH) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

const OPEN_ORDER_DAYS = 120;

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
      themePalette: true,
      currency: true,
      locale: true,
      game: true,
      networkIp: true,
      onboardingCompleted: true,
      ownerId: true,
      ...STORE_SEO_FIELDS,
      customDomain: true,
      customDomainVerifiedAt: true,
      owner: { select: PLAN_FIELDS },
      _count: { select: { products: true, orders: { where: { refundedAt: null } } } },
    },
  });

  if (!shop) return fail("Unknown shop", 404);

  const lastPluginAt = await prisma.shop
    .findUnique({ where: { id }, select: { lastPluginAt: true } })
    .then((row) => row?.lastPluginAt ?? null)
    .catch(() => null);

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

  const { ownerId, owner, customDomain, customDomainVerifiedAt, ...rest } = shop;
  // The custom domain only matters to the search settings once it is live (verified, on a plan with custom domains).
  const domainLive = servesCustomDomain(shop);

  return ok({
    shop: {
      ...rest,
      custom_domain: domainLive ? customDomain : null,
      onboarding_completed: shop.onboardingCompleted,
      owned: ownerId === user.id,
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

export async function PATCH(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const current = await requireShop(id, user.id, { id: true, logo: true, currency: true, theme: true, themePalette: true, ownerId: true, preferredDomain: true, storefront: true });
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
    const cleaned = cleanShopName(body.name);
    if (cleaned.error) return fail(cleaned.error);
    data.name = cleaned.name;
  }
  if (body?.logo !== undefined) {
    if (body.logo !== null && typeof body.logo !== "string") return fail("Logo must be an image URL");
    const logo = body.logo?.trim() || null;
    if (logo && logo !== current.logo && !isLogoUrl(logo)) return fail("Logo must be an https image URL");
    data.logo = logo;
    if (data.logo !== current.logo) oldLogo = current.logo;
  }
  if (body?.theme !== undefined || body?.themePalette !== undefined) {
    if (body.theme !== undefined && body.theme !== null && typeof body.theme !== "string") return fail("Unknown theme", 404);
    if (body.themePalette !== undefined && body.themePalette !== null && typeof body.themePalette !== "string") return fail("Unknown palette");
    const themeId = body.theme !== undefined ? body.theme?.trim() || null : current.theme;
    if (current.ownerId !== user.id) return fail("Only the shop owner can change the theme", 403);

    let theme = null;
    if (themeId) {
      theme = await prisma.theme.findUnique({
        where: { id: themeId },
        select: { id: true, proOnly: true, data: true, status: true, visibility: true },
      });
      if (!theme) return fail("Unknown theme", 404);
      if (!isOffered(theme) && current.theme !== themeId) return fail("Unknown theme", 404);
      if (theme.proOnly && !hasProThemes(await shopOwnerPlan(id))) {
        return fail("This theme comes with the Pro and Network plans", 403);
      }
    }

    const definition = theme ? themeFromData(theme.data) : null;
    let palette = null;
    if (body.themePalette !== undefined) {
      palette = body.themePalette?.trim() || null;
      if (palette === "default") palette = null;
      if (palette && (!definition || !hasPalette(definition, palette))) return fail("Unknown palette", 404);
    } else if (themeId === current.theme || (definition && hasPalette(definition, current.themePalette))) {
      palette = current.themePalette ?? null;
    }

    if (body.theme !== undefined) {
      data.theme = themeId;
      if (themeId) data.onboardingCompleted = true;
    }
    if (palette !== (current.themePalette ?? null)) data.themePalette = palette;
    else if (body.theme === undefined) data.themePalette = palette;
  }
  let convertFrom = null;
  if (body?.locale !== undefined) {
    if (!isLocale(body.locale)) return fail("Unsupported language");
    data.locale = body.locale;
  }
  if (body?.currency !== undefined) {
    const currency = String(body.currency).toUpperCase();
    if (!isCurrency(currency)) return fail("Unsupported currency");
    data.currency = currency;
    if (currency !== current.currency) convertFrom = current.currency;
  }
  if (body?.networkIp !== undefined) {
    const networkIp = String(body.networkIp || "").trim();
    if (networkIp.length > MAX_NETWORK_ADDRESS) return fail("Network address is too long");
    data.networkIp = networkIp || null;
  }

  if (body?.seo !== undefined || body?.server !== undefined) {
    const seo = seoUpdate(body.seo, body.server);
    if (seo.error) return fail(seo.error);
    const preferred = seo.data.preferredDomain;
    if (preferred !== undefined && preferred !== (current.preferredDomain ?? "custom") && current.ownerId !== user.id) {
      return fail("Only the shop owner can change the preferred address", 403);
    }
    Object.assign(data, seo.data);
  }

  if (Object.keys(data).length === 0) return fail("Nothing to update");

  // Every amount kept in the store's currency moves with it: product, option and sale prices, fixed amounts and
  // minimum carts of codes, and the monthly goal. The rate comes before any write, so a failed lookup changes nothing.
  let products = [];
  let codes = [];
  if (convertFrom) {
    const rate = await convertRate(convertFrom, data.currency);
    const [productRows, codeRows] = await Promise.all([
      prisma.product.findMany({ where: { shopId: id }, select: { id: true, price: true, compareAtPrice: true, config: true } }),
      prisma.promoCode.findMany({ where: { shopId: id }, select: { id: true, rules: true } }),
    ]);
    products = productRows.map((row) => ({ id: row.id, data: convertProductPrices(row, rate, data.currency) }));
    codes = codeRows.map((row) => ({ id: row.id, rules: convertCodeRules(row.rules, rate, data.currency) })).filter((code) => code.rules);
    const storefront = convertGoal(current.storefront, rate, data.currency);
    if ((products.length || codes.length || storefront) && !(rate > 0)) {
      return fail("Today's exchange rate could not be loaded, so nothing was changed. Try again in a few minutes.", 503);
    }
    if (storefront) data.storefront = storefront;
  }

  const update = prisma.shop.update({
    where: { id },
    data,
    select: { id: true, name: true, logo: true, theme: true, themePalette: true, currency: true, locale: true, networkIp: true, ...STORE_SEO_FIELDS },
  });
  // The new currency and the converted amounts are written in one transaction, so checkout never prices
  // the old numbers in the new currency and a failed write leaves the shop as it was.
  const [shop] = products.length || codes.length
    ? await prisma.$transaction([
        update,
        ...products.map((product) => prisma.product.update({ where: { id: product.id }, data: product.data })),
        ...codes.map((code) => prisma.promoCode.update({ where: { id: code.id }, data: { rules: code.rules } })),
      ])
    : [await update];

  if (oldLogo) await releaseShopUpload(oldLogo, id);
  forgetStoreSeo(id);

  return ok({ shop, converted: products.length });
}

export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const shop = await requireOwnedShop(id, user.id, { id: true, logo: true });
  if (!shop) return fail("Unknown shop", 404);

  if (user.stripeAccountId && isStripeConfigured()) {
    let pending = 0;
    try {
      pending = await pendingCheckouts(getStripe(), user.stripeAccountId, id);
    } catch (checkError) {
      console.error(`open checkout check for shop ${id} failed:`, checkError?.message || checkError);
      // The Stripe account was deleted or disconnected: no checkout on it can be paid any more, so there is
      // nothing to wait for. It is unlinked, so the seller sees Stripe as not connected and can connect again.
      if (!(await connectedAccountGone(getStripe(), user.stripeAccountId))) {
        return fail("Could not check this shop's checkouts with Stripe. Try again in a few minutes.", 503);
      }
      await forgetGoneAccount(user.id, user.stripeAccountId);
    }
    if (pending) {
      return fail(`${pending} checkout(s) of this shop are still open or waiting for a delayed payment. Wait until they are paid or expire before deleting the shop.`, 409);
    }
  }

  const openSince = new Date(Date.now() - OPEN_ORDER_DAYS * 24 * 60 * 60 * 1000);
  const blocked = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "quicksystems"."shops" WHERE "id" = ${id} FOR UPDATE`;
    const [disputed, undelivered] = await Promise.all([
      tx.order.count({ where: { shopId: id, disputeId: { not: null }, disputeClosedAt: null } }),
      tx.order.count({ where: { shopId: id, delivered: false, createdAt: { gte: openSince }, ...NOT_REFUNDED } }),
    ]);
    if (disputed) return `${disputed} order(s) have an open Stripe dispute. Wait until Stripe closes it before deleting the shop.`;
    if (undelivered) return `${undelivered} paid order(s) are not delivered yet. Deliver or refund them before deleting the shop.`;
    await tx.shop.delete({ where: { id } });
    return null;
  });
  if (blocked) return fail(blocked, 409);

  if (shop.logo) await deleteShopUpload(shop.logo, id);
  await deleteShopUploads(id);
  forgetStoreSeo(id);

  return ok({ deleted: true });
}
