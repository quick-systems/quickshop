// What a discount code would take off a cart, before checkout: the storefront shows it next to the code field.
// Nothing is reserved here and checkout checks everything again. Buyers only learn whether the code fits their
// cart: never how often it was used, by whom, or how many uses are left.
import { prisma } from "@/lib/prisma";
import { rateLimit, tooMany, getClientKey } from "@/lib/ratelimit";
import { normaliseLocale } from "@/lib/locales";
import { storefrontMessage } from "@/lib/storefront-i18n";
import { formatMoney, minorUnitFactor } from "@/lib/currencies";
import { isPublished, pickVariant, unitPrice } from "@/lib/product-config";
import { applyPromo, promoKind } from "@/lib/promo-rules";

export const dynamic = "force-dynamic";

const MAX_ITEMS = 20;
const MAX_QTY = 64;

// Reasons a buyer can act on with the cart in front of them. Everything else (unknown, expired, not started yet,
// used up) gets the same answer. The per-player limit is left to checkout, so the preview never answers for a
// nickname the visitor typed, and cannot be used to learn how often another player used a code.
const CLEAR_REASONS = new Set(["min_cart", "no_eligible_items"]);
const GENERIC = "That code is not valid";

export async function POST(request, { params }) {
  const { id: shopId } = await params;

  const clientKey = getClientKey(request);
  // Per visitor first: the shop id comes from the URL, so per-shop keys alone could be multiplied at will.
  const visitor = await rateLimit(`storefront:${clientKey}`, 60, 60);
  if (!visitor.ok) return tooMany(visitor.retryAfter);
  // Tighter, and closed when the limiter is down: every answer here says something about a guessed code.
  const rl = await rateLimit(`promo:${shopId}:${clientKey}`, 10, 60, { failClosed: true });
  if (!rl.ok) return tooMany(rl.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: true, message: "Bad request" }, { status: 400 });
  }

  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { id: true, currency: true, locale: true, game: true, onboardingCompleted: true },
  });
  if (!shop) return Response.json({ error: true, message: storefrontMessage(body?.locale, "Unknown shop") }, { status: 404 });
  const locale = normaliseLocale(shop.locale);
  const say = (message, vars) => storefrontMessage(locale, message, vars);
  if (!shop.onboardingCompleted) return Response.json({ error: true, message: say("This shop is not open yet") }, { status: 409 });

  const codeInput = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  const wanted = new Map();
  for (const item of (Array.isArray(body?.items) ? body.items : []).slice(0, MAX_ITEMS)) {
    const productId = typeof item?.product_id === "string" ? item.product_id : null;
    if (!productId) continue;
    const variantId = typeof item?.variant_id === "string" && item.variant_id ? item.variant_id : null;
    const key = `${productId}:${variantId ?? ""}`;
    const quantity = Math.min(MAX_QTY, Math.max(1, Math.round(Number(item?.quantity) || 1)));
    const line = wanted.get(key) ?? { productId, variantId, quantity: 0 };
    line.quantity = Math.min(MAX_QTY, line.quantity + quantity);
    wanted.set(key, line);
  }
  if (!wanted.size) return Response.json({ error: true, message: say("Your cart is empty") }, { status: 400 });

  const now = new Date();
  const found = await prisma.product.findMany({
    where: { id: { in: [...new Set([...wanted.values()].map((line) => line.productId))] }, shopId },
    select: { id: true, price: true, compareAtPrice: true, hidden: true, maxPerOrder: true, categoryId: true, config: true },
  });
  const byId = new Map(found.filter((product) => isPublished(product, now)).map((product) => [product.id, product]));

  const currency = shop.currency;
  const unit = minorUnitFactor(currency);
  const lines = [];
  for (const [key, line] of wanted) {
    const product = byId.get(line.productId);
    if (!product) continue;
    const variant = pickVariant(product, line.variantId);
    if (variant === undefined) continue;
    const { price, sale } = unitPrice(product, variant, now);
    const quantity = product.maxPerOrder ? Math.min(product.maxPerOrder, line.quantity) : line.quantity;
    lines.push({ key, productId: product.id, categoryId: product.categoryId, unitMinor: Math.round(price * unit), quantity, onSale: Boolean(sale) });
  }
  if (!lines.length) return Response.json({ error: true, message: say("None of those products exist") }, { status: 404 });

  const totalMinor = lines.reduce((sum, line) => sum + line.unitMinor * line.quantity, 0);
  const money = (minor) => formatMoney(minor / unit, currency);
  const invalid = (message, vars) =>
    Response.json({
      error: false,
      valid: false,
      message: say(message, vars),
      discountLabel: null,
      totalBefore: money(totalMinor),
      totalAfter: money(totalMinor),
    });

  if (!codeInput) return invalid(GENERIC);
  const code = await prisma.promoCode.findFirst({
    where: { shopId, code: codeInput },
    select: { id: true, discountPercent: true, usageLimit: true, usedCount: true, expiresAt: true, rules: true },
  });
  if (!code) return invalid(GENERIC);

  const result = applyPromo(code, lines, { now, currency });
  if (!result.ok) return CLEAR_REASONS.has(result.reason) ? invalid(result.message, result.vars) : invalid(GENERIC);

  const afterMinor = result.lines.reduce((sum, line) => sum + line.unitMinor * line.quantity, 0);
  const discountLabel = promoKind(code) === "amount" ? `-${money(result.discountMinor)}` : `-${code.discountPercent}%`;
  return Response.json({
    error: false,
    valid: true,
    message: null,
    discountLabel,
    discount: money(result.discountMinor),
    totalBefore: money(totalMinor),
    totalAfter: money(afterMinor),
  });
}
