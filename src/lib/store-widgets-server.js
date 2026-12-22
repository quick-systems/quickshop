import { cache } from "react";

import { prisma } from "@/lib/prisma";
import { PLAN_FIELDS, planOf } from "@/lib/plans";
import {
  RECENT_DAYS,
  WIDGET_LIMITS,
  announcementView,
  brandingView,
  communityView,
  goalView,
  liveCustomCss,
  monthStartUtc,
  normaliseStorefront,
  recentView,
} from "@/lib/store-widgets";

const DAY = 24 * 60 * 60 * 1000;

/** The shop's widget settings and its owner's plan, read once per request (page body and metadata share it). */
export const storefrontSettings = cache((id) =>
  typeof id === "string" && id
    ? prisma.shop.findUnique({
        where: { id },
        select: { id: true, currency: true, locale: true, networkIp: true, storefront: true, customCss: true, owner: { select: { ...PLAN_FIELDS } } },
      })
    : null,
);

/**
 * The amount raised this UTC calendar month: paid orders of this shop in its currency, refunds excluded.
 * One aggregate query; the number never leaves the server in percent mode (see goalView).
 */
export async function monthlyRaised(shop, now = new Date(), db = prisma) {
  const result = await db.order.aggregate({
    where: { shopId: shop.id, refundedAt: null, currency: shop.currency, createdAt: { gte: monthStartUtc(now) } },
    _sum: { price: true },
  });
  return Number(result?._sum?.price ?? 0);
}

/** The newest purchases of the last RECENT_DAYS days, with only what the widget shows. */
export function recentOrders(shop, count, now = new Date(), db = prisma) {
  return db.order.findMany({
    where: { shopId: shop.id, refundedAt: null, createdAt: { gte: new Date(now.getTime() - RECENT_DAYS * DAY) } },
    orderBy: { createdAt: "desc" },
    take: Math.min(count, WIDGET_LIMITS.recentMax),
    select: { productName: true, nickname: true, createdAt: true },
  });
}

/**
 * Everything the storefront renders from the widget settings. home: false (a product page) skips the goal
 * and recent purchases, which only the store home shows.
 */
export async function loadStoreWidgets(id, { home = true, now = new Date() } = {}) {
  const shop = await storefrontSettings(id);
  if (!shop) return null;
  const plan = planOf(shop.owner);
  // The favicon was checked to be this shop's own upload when it was saved; here it only has to be https.
  const settings = normaliseStorefront(shop.storefront, { currency: shop.currency });
  const [raised, rows] = await Promise.all([
    home && settings.goal.enabled ? monthlyRaised(shop, now) : null,
    home && settings.recent.enabled ? recentOrders(shop, settings.recent.count, now) : null,
  ]);
  return {
    announcement: announcementView(settings, now),
    goal: home ? goalView(settings.goal, raised, { currency: shop.currency }) : null,
    recent: home ? recentView(settings.recent, rows, { now, locale: shop.locale }) : null,
    community: communityView(settings, shop.networkIp),
    branding: brandingView(settings, plan),
    customCss: liveCustomCss(shop.customCss, settings, plan),
  };
}

/** The store's own icon for the page head, when its owner's plan includes branding. */
export async function storeFavicon(id) {
  const shop = await storefrontSettings(id);
  if (!shop) return null;
  const settings = normaliseStorefront(shop.storefront, { currency: shop.currency });
  return brandingView(settings, planOf(shop.owner)).favicon;
}
