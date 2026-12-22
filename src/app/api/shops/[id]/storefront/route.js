import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { featureCheck, planDenied } from "@/lib/entitlements";
import { PLAN_FIELDS, planAllows, planOf } from "@/lib/plans";
import { ownShopUploadKey } from "@/lib/r2";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { ROLE_DENIED, shopForCapability } from "@/lib/shop-roles";
import {
  ANNOUNCEMENT_TONES,
  GOAL_DISCLOSURES,
  WIDGET_LIMITS,
  customCssNeedsPlan,
  liveCustomCss,
  normaliseStorefront,
  paidChanges,
  parseStorefront,
  storedStorefront,
} from "@/lib/store-widgets";
import { monthlyRaised } from "@/lib/store-widgets-server";
import { MAX_THEME_CSS, checkCustomCss, safeThemeCss } from "@/lib/theme-css";
import { releaseShopUpload } from "@/lib/uploads";

export const dynamic = "force-dynamic";

// Store widgets and the store's own CSS. Members whose role has the "storefront" capability edit the widgets;
// branding (hidden credit, favicon) and custom CSS stay with the owner, like the rest of the look.
//
// Plan policy: a save that adds or changes a paid part needs that feature on the owner's live plan
// (paidChanges and customCssNeedsPlan in src/lib/store-widgets.js); turning a part off or clearing it is
// always allowed. After a downgrade the saved goal, recent purchases and announcement schedule keep working
// (grandfathered); custom CSS and branding follow the live plan when the store renders, so the CSS stops
// rendering (it stays stored) and the credit and the logo icon come back.

const SELECT = {
  id: true,
  ownerId: true,
  currency: true,
  locale: true,
  networkIp: true,
  storefront: true,
  customCss: true,
  owner: { select: { ...PLAN_FIELDS } },
};
const PAID_FEATURES = ["scheduledPromotions", "advancedAppearance", "branding", "customCss"];
const MAX_BODY = MAX_THEME_CSS + 16 * 1024;
const WRITES_PER_WINDOW = 30;
const WRITE_WINDOW_SECONDS = 600;
const NO_STORE = { headers: { "Cache-Control": "no-store" } };
const OWNER_ONLY = "Only the shop owner can change branding and custom CSS";

const ownUploadFor = (shopId) => (url) => Boolean(ownShopUploadKey(url, shopId));
const settingsOf = (shop) => normaliseStorefront(shop.storefront, { currency: shop.currency, ownUpload: ownUploadFor(shop.id) });

async function context(params) {
  const { user, error } = await requireUser();
  if (error) return { error };
  const { id } = await params;
  if (typeof id !== "string" || !id || id.length > 64) return { error: fail("Unknown shop", 404) };
  const found = await shopForCapability(id, user.id, "storefront", SELECT);
  if (!found.shop) return { error: fail("Unknown shop", 404) };
  if (found.denied) return { error: fail(ROLE_DENIED, 403) };
  return { user, shop: found.shop, isOwner: found.role === "owner" };
}

async function describe(shop, isOwner) {
  const plan = planOf(shop.owner);
  const storefront = settingsOf(shop);
  return {
    storefront,
    // Members see whether custom CSS is on, not the CSS itself.
    customCss: isOwner ? shop.customCss ?? "" : null,
    customCssStored: Boolean(shop.customCss?.trim()),
    customCssLive: Boolean(liveCustomCss(shop.customCss, storefront, plan)),
    isOwner,
    plan,
    features: Object.fromEntries(PAID_FEATURES.map((feature) => [feature, planAllows(plan, feature)])),
    currency: shop.currency,
    locale: shop.locale,
    networkIp: shop.networkIp ?? null,
    raised: await monthlyRaised(shop),
    limits: { ...WIDGET_LIMITS, customCss: MAX_THEME_CSS },
    tones: ANNOUNCEMENT_TONES,
    disclosures: GOAL_DISCLOSURES,
  };
}

async function readLimited(request, max) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let size = 0;
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    out += decoder.decode(value, { stream: true });
  }
  return out + decoder.decode();
}

const invalid = (message, extra = {}) => Response.json({ error: true, message, ...extra }, { status: 400, ...NO_STORE });

export async function GET(request, { params }) {
  const ctx = await context(params);
  if (ctx.error) return ctx.error;
  return ok(await describe(ctx.shop, ctx.isOwner), NO_STORE);
}

export async function PATCH(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);
  const ctx = await context(params);
  if (ctx.error) return ctx.error;
  const { user, shop, isOwner } = ctx;

  const limit = await rateLimit(`shop-storefront:${user.id}`, WRITES_PER_WINDOW, WRITE_WINDOW_SECONDS);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY) return fail("Custom CSS is larger than 64 KB", 413);
  let body;
  try {
    const raw = await readLimited(request, MAX_BODY);
    if (raw === null) return fail("Custom CSS is larger than 64 KB", 413);
    body = JSON.parse(raw);
  } catch {
    return fail("Body must be JSON");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Body must be a JSON object");
  if (body.storefront === undefined && body.customCss === undefined) return fail("Nothing to update");

  const before = settingsOf(shop);
  let after = before;
  if (body.storefront !== undefined) {
    const parsed = parseStorefront(body.storefront, shop.storefront, { currency: shop.currency, ownUpload: ownUploadFor(shop.id) });
    if (!parsed.ok) return invalid(parsed.errors[0].message, { errors: parsed.errors });
    after = parsed.storefront;
  }

  let css;
  if (body.customCss !== undefined) {
    if (body.customCss !== null && typeof body.customCss !== "string") return invalid("Custom CSS must be text");
    css = typeof body.customCss === "string" && body.customCss.trim() ? body.customCss : null;
    if (css !== null) {
      const checked = checkCustomCss(css);
      if (!checked.ok) return invalid(checked.errors[0] ?? "Custom CSS is not valid", { errors: checked.errors, issues: checked.issues });
      if (safeThemeCss(css) === null) return invalid("Custom CSS is not valid");
    }
  }
  const cssChanged = css !== undefined && (css ?? "") !== (shop.customCss ?? "");

  if (!isOwner) {
    const ownerParts = JSON.stringify(after.branding) !== JSON.stringify(before.branding) || after.customCssPaused !== before.customCssPaused || cssChanged;
    if (ownerParts) return fail(OWNER_ONLY, 403);
  }

  const needed = paidChanges(before, after);
  if (cssChanged && customCssNeedsPlan(shop.customCss, css)) needed.push("customCss");
  for (const feature of needed) {
    const denial = featureCheck(shop.owner, feature);
    if (denial) return planDenied(denial);
  }

  const stored = storedStorefront(after);
  const data = { storefront: stored ?? Prisma.DbNull };
  if (cssChanged) data.customCss = css;
  const saved = await prisma.shop.update({ where: { id: shop.id }, data, select: SELECT });

  // A favicon replaced or removed is deleted from storage, unless the store still uses it elsewhere (its logo).
  const oldFavicon = before.branding.favicon;
  if (oldFavicon && oldFavicon !== after.branding.favicon) await releaseShopUpload(oldFavicon, shop.id).catch(() => false);

  return ok(await describe(saved, isOwner), NO_STORE);
}
