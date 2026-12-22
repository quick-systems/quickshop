// Store reports and exports. The aggregation is plain functions over order rows, so tests cover the money math
// without a database; loadReport and the export loaders read only the columns they need, inside a date window the
// owner's plan allows (analyticsDays), and never more than REPORT_ORDER_CAP orders.
//
// Money is kept per currency and in hundredths, so amounts in different currencies are never added together and
// sums do not drift. A refunded order counts in the refund figures only: it is left out of revenue, products,
// discount codes and buyers, the same way the dashboard totals leave it out.
import { minorUnitFactor } from "@/lib/currencies";
import { msg } from "@/lib/msg";
import { disputeState, heldByDispute } from "@/lib/orders";
import { shopOwner } from "@/lib/entitlements";
import { analyticsDaysFor, planOf } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { shopForCapability } from "@/lib/shop-roles";

export const REPORT_ORDER_CAP = 20000;
export const REPORT_ROW_CAP = 100;
export const DEFAULT_REPORT_DAYS = 30;

const DAY = 86400000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Who may see a store's reports: the owner, or a member whose role has "reports". status 404 when the store is
 * not theirs, 403 when the role does not allow it. The plan is the owner's, whoever asks.
 */
export async function reportAccess(shopId, userId, db = prisma) {
  const access = await shopForCapability(shopId, userId, "reports", { id: true, name: true, currency: true }, db);
  if (!access.shop) return { status: 404 };
  if (access.denied) return { status: 403, role: access.role };
  const owner = await shopOwner(shopId, db);
  if (!owner) return { status: 404 };
  return { shop: access.shop, role: access.role, isOwner: access.role === "owner", owner, plan: planOf(owner) };
}

const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : null);
const number = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const toCents = (amount) => Math.round(number(amount) * 100);
const fromCents = (cents) => Math.round(cents) / 100;
const normalIp = (value) => String(value ?? "").trim().toLowerCase();

export const dayKey = (date) => new Date(date).toISOString().slice(0, 10);

/** A YYYY-MM-DD date as midnight UTC, or null when it is not a real calendar day. */
export function parseDay(value) {
  if (typeof value !== "string" || !DATE.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || dayKey(date) !== value ? null : date;
}

const startOfDay = (date) => {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

/**
 * The days a report or export covers, in UTC: from and to (YYYY-MM-DD, both included), or the last `days` days
 * up to today. Nothing reaches further back than the plan's analyticsDays; clamped says the asked range was cut.
 * end is exclusive, for a createdAt < end query.
 */
export function reportWindow(plan, { from, to, days } = {}, now = new Date()) {
  const maxDays = analyticsDaysFor(plan);
  const today = startOfDay(now);
  const earliest = new Date(today.getTime() - (maxDays - 1) * DAY);
  let clamped = false;

  let last = parseDay(to) ?? today;
  if (last > today) last = today;
  if (last < earliest) {
    last = earliest;
    clamped = true;
  }

  let first = parseDay(from);
  if (!first) {
    const asked = Math.floor(Number(days)) || DEFAULT_REPORT_DAYS;
    if (asked > maxDays) clamped = true;
    const span = Math.min(maxDays, Math.max(1, asked));
    first = new Date(last.getTime() - (span - 1) * DAY);
  }
  if (first < earliest) {
    first = earliest;
    clamped = true;
  }
  if (first > last) first = last;

  return {
    from: dayKey(first),
    to: dayKey(last),
    start: first,
    end: new Date(last.getTime() + DAY),
    days: Math.round((last - first) / DAY) + 1,
    maxDays,
    earliest: dayKey(earliest),
    clamped,
  };
}

/**
 * The lines of an order. Cart orders keep items [{ productId, name, qty, price }], newer ones may add variant
 * fields (variantId and variantName, or a variant object); single orders from before carts have no items and
 * read as one line of the whole order.
 */
export function orderLines(order) {
  const items = Array.isArray(order?.items) ? order.items.filter(isObject) : [];
  if (!items.length) {
    return [{ productId: order?.productId ?? null, variantId: null, name: text(order?.productName) ?? "", variant: null, qty: 1, price: Math.max(0, number(order?.price)) }];
  }
  return items.map((item) => {
    const variant = isObject(item.variant) ? item.variant : null;
    return {
      productId: text(item.productId) ?? text(item.id),
      variantId: text(item.variantId) ?? text(variant?.id),
      name: text(item.name) ?? text(order?.productName) ?? "",
      variant: text(item.variantName) ?? text(variant?.name) ?? (typeof item.variant === "string" ? text(item.variant) : null),
      qty: Math.max(1, Math.floor(number(item.qty ?? item.quantity ?? item.q)) || 1),
      price: Math.max(0, number(item.price ?? item.unitPrice)),
    };
  });
}

/**
 * The lines of an order with what each one brought in, in hundredths. The charged total (after discounts) is
 * shared out by list value (price times quantity), or by quantity when every line is free; the last line takes
 * the rounding remainder, so the shares always add up to the order total exactly.
 */
export function lineShares(order) {
  const lines = orderLines(order);
  const total = toCents(order?.price);
  let weights = lines.map((line) => toCents(line.price) * line.qty);
  let sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) {
    weights = lines.map((line) => line.qty);
    sum = weights.reduce((a, b) => a + b, 0);
  }
  let left = total;
  return lines.map((line, index) => {
    const share = index === lines.length - 1 ? left : Math.floor((total * weights[index]) / sum);
    left -= share;
    return { ...line, share };
  });
}

const currencyOf = (order) => (typeof order?.currency === "string" && order.currency ? order.currency : "PLN");
const isRefunded = (order) => Boolean(order?.refundedAt);

function addMoney(map, currency, cents) {
  map.set(currency, (map.get(currency) ?? 0) + cents);
}

/** A per-currency map as [{ currency, amount }], biggest first. Never one number across currencies. */
const moneyList = (map) =>
  [...map.entries()].map(([currency, cents]) => ({ currency, amount: fromCents(cents) })).sort((a, b) => b.amount - a.amount || a.currency.localeCompare(b.currency));

const byRevenue = (a, b) => b.revenue - a.revenue || a.currency.localeCompare(b.currency);

function capped(rows, cap = REPORT_ROW_CAP) {
  return { rows: rows.slice(0, cap), more: Math.max(0, rows.length - cap) };
}

/** Revenue, orders and average order value per currency, over orders that were not refunded. */
export function summarise(orders) {
  const all = Array.isArray(orders) ? orders : [];
  const per = new Map();
  let refunded = 0;
  for (const order of all) {
    if (isRefunded(order)) {
      refunded += 1;
      continue;
    }
    const currency = currencyOf(order);
    const entry = per.get(currency) ?? { cents: 0, orders: 0 };
    entry.cents += toCents(order.price);
    entry.orders += 1;
    per.set(currency, entry);
  }
  const revenue = [...per.entries()]
    .map(([currency, { cents, orders: count }]) => ({ currency, revenue: fromCents(cents), orders: count, average: count ? fromCents(Math.round(cents / count)) : 0 }))
    .sort(byRevenue);
  return { orders: all.length - refunded, refunded, revenue };
}

/** Kept revenue and orders per day for one currency, for SalesChart, with empty days filled in. */
export function dailySeries(orders, window, currency) {
  const byDay = new Map();
  for (const order of Array.isArray(orders) ? orders : []) {
    if (isRefunded(order) || currencyOf(order) !== currency || !order.createdAt) continue;
    const key = dayKey(order.createdAt);
    const entry = byDay.get(key) ?? { cents: 0, count: 0 };
    entry.cents += toCents(order.price);
    entry.count += 1;
    byDay.set(key, entry);
  }
  const series = [];
  for (let time = window.start.getTime(); time < window.end.getTime(); time += DAY) {
    const key = dayKey(time);
    const hit = byDay.get(key);
    series.push({ day: key, total: hit ? fromCents(hit.cents) : 0, count: hit?.count ?? 0 });
  }
  return series;
}

/** The buyers, by in-game nickname without regard to case: how many, how many came back, orders per buyer. */
export function buyerStats(orders) {
  const counts = new Map();
  let anonymous = 0;
  for (const order of Array.isArray(orders) ? orders : []) {
    if (isRefunded(order)) continue;
    const nick = text(order.nickname)?.toLowerCase();
    if (!nick) {
      anonymous += 1;
      continue;
    }
    counts.set(nick, (counts.get(nick) ?? 0) + 1);
  }
  const unique = counts.size;
  let repeat = 0;
  let named = 0;
  for (const count of counts.values()) {
    named += count;
    if (count >= 2) repeat += 1;
  }
  return {
    unique,
    repeat,
    repeatShare: unique ? repeat / unique : 0,
    ordersPerBuyer: unique ? named / unique : 0,
    withoutNickname: anonymous,
  };
}

/**
 * Everything the advanced report shows. products, categories and codes are the store's current rows, used only
 * for names (a product's category is the one it has now); a deleted product keeps the name the order saved.
 */
export function breakdowns(orders, { products = [], categories = [], codes = [] } = {}) {
  const all = Array.isArray(orders) ? orders : [];
  const productById = new Map(products.map((product) => [product.id, product]));
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const codeById = new Map(codes.map((code) => [code.id, code]));
  const modesByIp = new Map();
  for (const category of categories) {
    const ip = normalIp(category.internalIp);
    if (!ip) continue;
    const list = modesByIp.get(ip) ?? [];
    list.push(category);
    modesByIp.set(ip, list);
  }

  const productRows = new Map();
  const categoryRows = new Map();
  const serverRows = new Map();
  const codeRows = new Map();
  const dayRows = new Map();
  const weekdays = Array.from({ length: 7 }, (_, weekday) => ({ weekday, orders: 0 }));
  const refundMoney = new Map();
  const disputeMoney = new Map();
  const disputes = { count: 0, open: 0, won: 0, lost: 0, other: 0 };
  let refunds = 0;

  for (const order of all) {
    const currency = currencyOf(order);
    const cents = toCents(order.price);

    const dispute = disputeState(order);
    if (dispute) {
      disputes.count += 1;
      disputes[dispute === "open" || dispute === "won" || dispute === "lost" ? dispute : "other"] += 1;
      addMoney(disputeMoney, currency, cents);
    }
    if (isRefunded(order)) {
      refunds += 1;
      addMoney(refundMoney, currency, cents);
      continue;
    }

    const seenProducts = new Set();
    const seenCategories = new Set();
    for (const line of lineShares(order)) {
      const product = line.productId ? productById.get(line.productId) : null;
      const productKey = `${currency}|${line.productId ?? `name:${line.name}`}|${line.variantId ?? line.variant ?? ""}`;
      const row = productRows.get(productKey) ?? {
        productId: line.productId,
        name: product?.name ?? line.name,
        variant: line.variant,
        currency,
        cents: 0,
        units: 0,
        orders: 0,
      };
      row.cents += line.share;
      row.units += line.qty;
      if (!seenProducts.has(productKey)) {
        row.orders += 1;
        seenProducts.add(productKey);
      }
      productRows.set(productKey, row);

      const categoryId = product?.categoryId && categoryById.has(product.categoryId) ? product.categoryId : null;
      const categoryKey = `${currency}|${categoryId ?? ""}`;
      const crow = categoryRows.get(categoryKey) ?? { categoryId, name: categoryId ? categoryById.get(categoryId).name : null, currency, cents: 0, units: 0, orders: 0 };
      crow.cents += line.share;
      crow.units += line.qty;
      if (!seenCategories.has(categoryKey)) {
        crow.orders += 1;
        seenCategories.add(categoryKey);
      }
      categoryRows.set(categoryKey, crow);
    }

    // Server modes by where the order was sent. The address itself stays out of the report: only the names of
    // the modes that use it, so a viewer role does not learn the internal address.
    const ip = normalIp(order.serverIp);
    const serverKey = `${currency}|${ip}`;
    const modes = ip ? modesByIp.get(ip) ?? [] : [];
    const srow = serverRows.get(serverKey) ?? {
      categoryId: modes[0]?.id ?? null,
      modes: modes.map((mode) => mode.name),
      unset: !ip,
      currency,
      cents: 0,
      orders: 0,
    };
    srow.cents += cents;
    srow.orders += 1;
    serverRows.set(serverKey, srow);

    if (order.promoCodeId) {
      const code = codeById.get(order.promoCodeId);
      const row = codeRows.get(order.promoCodeId) ?? { codeId: order.promoCodeId, code: code?.code ?? null, orders: 0, discount: new Map(), revenue: new Map() };
      row.orders += 1;
      addMoney(row.discount, currency, toCents(order.discountAmount));
      addMoney(row.revenue, currency, cents);
      codeRows.set(order.promoCodeId, row);
    }

    if (order.createdAt) {
      const created = new Date(order.createdAt);
      const key = `${currency}|${dayKey(created)}`;
      const drow = dayRows.get(key) ?? { day: dayKey(created), currency, cents: 0, orders: 0 };
      drow.cents += cents;
      drow.orders += 1;
      dayRows.set(key, drow);
      weekdays[created.getUTCDay()].orders += 1;
    }
  }

  const money = ({ cents, ...row }) => ({ ...row, revenue: fromCents(cents) });
  const bestDays = [];
  const daysByCurrency = new Map();
  for (const row of dayRows.values()) {
    const list = daysByCurrency.get(row.currency) ?? [];
    list.push(money(row));
    daysByCurrency.set(row.currency, list);
  }
  for (const list of daysByCurrency.values()) bestDays.push(...list.sort((a, b) => b.revenue - a.revenue || b.orders - a.orders || a.day.localeCompare(b.day)).slice(0, 5));

  return {
    products: capped([...productRows.values()].map(money).sort(byRevenue)),
    categories: capped([...categoryRows.values()].map(money).sort(byRevenue)),
    servers: capped([...serverRows.values()].map(money).sort(byRevenue)),
    codes: capped(
      [...codeRows.values()]
        .map((row) => ({ ...row, discount: moneyList(row.discount), revenue: moneyList(row.revenue) }))
        .sort((a, b) => b.orders - a.orders || String(a.code).localeCompare(String(b.code))),
    ),
    refunds: { count: refunds, rate: all.length ? refunds / all.length : 0, amounts: moneyList(refundMoney) },
    disputes: { ...disputes, amounts: moneyList(disputeMoney) },
    buyers: buyerStats(all),
    bestDays: bestDays.sort(byRevenue),
    weekdays,
  };
}

const BASIC_SELECT = { price: true, currency: true, refundedAt: true, createdAt: true };
const ADVANCED_SELECT = {
  ...BASIC_SELECT,
  productId: true,
  productName: true,
  items: true,
  nickname: true,
  serverIp: true,
  promoCodeId: true,
  discountAmount: true,
  disputeId: true,
  disputeClosedAt: true,
  disputeOutcome: true,
};

/** Orders in a window, newest first, at most cap of them; truncated says older ones were left out. */
async function ordersIn(shopId, window, select, where = {}, db = prisma, cap = REPORT_ORDER_CAP) {
  const rows = await db.order.findMany({
    where: { shopId, createdAt: { gte: window.start, lt: window.end }, ...where },
    select,
    orderBy: { createdAt: "desc" },
    take: cap + 1,
  });
  return { orders: rows.slice(0, cap), truncated: rows.length > cap };
}

/** The report for one store: the summary always, the breakdowns only when advanced is true. */
export async function loadReport(shopId, { window, advanced = false, currency = "PLN" }, db = prisma) {
  const { orders, truncated } = await ordersIn(shopId, window, advanced ? ADVANCED_SELECT : BASIC_SELECT, {}, db);
  const summary = summarise(orders);
  // The chart shows one currency: the store's, or the one that brought in the most when the store has none.
  const chartCurrency = summary.revenue.some((row) => row.currency === currency) || !summary.revenue.length ? currency : summary.revenue[0].currency;
  const report = { summary, series: dailySeries(orders, window, chartCurrency), seriesCurrency: chartCurrency, truncated, cap: REPORT_ORDER_CAP };
  if (!advanced) return report;
  const [products, categories, codes] = await Promise.all([
    db.product.findMany({ where: { shopId }, select: { id: true, name: true, categoryId: true }, take: 10000 }),
    db.category.findMany({ where: { shopId }, select: { id: true, name: true, internalIp: true }, take: 1000 }),
    db.promoCode.findMany({ where: { shopId }, select: { id: true, code: true }, take: 10000 }),
  ]);
  return { ...report, advanced: breakdowns(orders, { products, categories, codes }) };
}

// ---------- Orders export ----------

export const EXPORT_STATUSES = Object.freeze(["all", "delivered", "pending", "refunded"]);

/** The Prisma filter for an export status; pending is paid, not refunded and not yet delivered (held included). */
export function statusWhere(status) {
  if (status === "delivered") return { delivered: true, refundedAt: null };
  if (status === "pending") return { delivered: false, refundedAt: null };
  if (status === "refunded") return { refundedAt: { not: null } };
  return {};
}

export function exportState(order) {
  if (order.refundedAt) return "refunded";
  if (order.delivered) return "delivered";
  if (heldByDispute(order)) return "held";
  return "pending";
}

const EXPORT_SELECT = {
  id: true,
  createdAt: true,
  productId: true,
  productName: true,
  items: true,
  price: true,
  currency: true,
  nickname: true,
  delivered: true,
  deliveredAt: true,
  refundedAt: true,
  serverIp: true,
  promoCodeId: true,
  discountAmount: true,
  applicationFeeAmount: true,
  disputeId: true,
  disputeClosedAt: true,
  disputeOutcome: true,
};

/** The header row. The buyer's email is personal data, so only the owner's export has that column. */
export function orderExportHeader(includeEmail) {
  return [
    "order_id",
    "created_at_utc",
    "status",
    "nickname",
    ...(includeEmail ? ["email"] : []),
    "items",
    "units",
    "currency",
    "total",
    "discount",
    "discount_code",
    "platform_fee",
    "server_mode",
    "delivered_at_utc",
    "refunded_at_utc",
    "dispute",
  ];
}

const lineText = (line) => `${line.qty}x ${line.name}${line.variant ? ` (${line.variant})` : ""}`;

/** One CSV row for an order, in the order of orderExportHeader. */
export function orderExportRow(order, { includeEmail = false, codes = new Map(), modes = new Map() } = {}) {
  const lines = orderLines(order);
  const currency = currencyOf(order);
  const fee = order.applicationFeeAmount == null ? null : Number(order.applicationFeeAmount) / minorUnitFactor(currency);
  const ip = normalIp(order.serverIp);
  return [
    order.id,
    order.createdAt ? new Date(order.createdAt) : null,
    exportState(order),
    order.nickname ?? "",
    ...(includeEmail ? [order.customerEmail ?? ""] : []),
    lines.map(lineText).join("; "),
    lines.reduce((sum, line) => sum + line.qty, 0),
    currency,
    fromCents(toCents(order.price)),
    order.discountAmount == null ? null : fromCents(toCents(order.discountAmount)),
    order.promoCodeId ? codes.get(order.promoCodeId) ?? "" : "",
    fee,
    ip ? modes.get(ip) ?? "" : "",
    order.deliveredAt ? new Date(order.deliveredAt) : null,
    order.refundedAt ? new Date(order.refundedAt) : null,
    disputeState(order) ?? "",
  ];
}

export const EXPORT_MESSAGES = {
  badStatus: msg("Pick a status: all, delivered, pending or refunded"),
  badMode: msg("That server mode is not in this store"),
};

/**
 * Orders for the CSV export, inside the plan's window. product keeps orders with that product on any line;
 * serverIp (from a server mode of the store) keeps orders sent to that server.
 */
export async function loadOrderExport(shopId, { window, status = "all", productId = null, serverIp = null, includeEmail = false }, db = prisma) {
  const select = includeEmail ? { ...EXPORT_SELECT, customerEmail: true } : EXPORT_SELECT;
  const where = { ...statusWhere(status) };
  if (serverIp) where.serverIp = { equals: serverIp, mode: "insensitive" };
  const { orders, truncated } = await ordersIn(shopId, window, select, where, db);
  const kept = productId ? orders.filter((order) => orderLines(order).some((line) => line.productId === productId)) : orders;
  return { orders: kept, truncated };
}

/** What the export form can filter by: product names, and the server modes that have a server address. */
export async function exportFilters(shopId, db = prisma) {
  const [products, categories] = await Promise.all([
    db.product.findMany({ where: { shopId }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 1000 }),
    db.category.findMany({ where: { shopId, internalIp: { not: null } }, select: { id: true, name: true, internalIp: true }, orderBy: { position: "asc" }, take: 1000 }),
  ]);
  return {
    products: products.map(({ id, name }) => ({ id, name })),
    modes: categories.filter((category) => normalIp(category.internalIp)).map(({ id, name }) => ({ id, name })),
  };
}

// ---------- Products export ----------

export const PRODUCT_EXPORT_HEADER = [
  "product_id",
  "name",
  "category",
  "price",
  "compare_at_price",
  "currency",
  "visible",
  "stock",
  "max_per_order",
  "variants",
  "description",
  "created_at_utc",
];

/** Catalogue rows for the CSV. Console commands and the server address stay out: they are store internals. */
export function productExportRows(products, categories, currency) {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  return products.map((product) => {
    const variants = Array.isArray(product.config?.variants) ? product.config.variants.filter(isObject) : [];
    return [
      product.id,
      product.name,
      product.categoryId ? names.get(product.categoryId) ?? "" : "",
      fromCents(toCents(product.price)),
      product.compareAtPrice == null ? null : fromCents(toCents(product.compareAtPrice)),
      currency,
      !product.hidden,
      product.stock ?? null,
      product.maxPerOrder ?? null,
      variants.map((variant) => `${text(variant.name) ?? ""} ${fromCents(toCents(variant.price))}`.trim()).join("; "),
      product.description ?? "",
      product.createdAt ? new Date(product.createdAt) : null,
    ];
  });
}

export const PRODUCT_EXPORT_CAP = 10000;

export async function loadProductExport(shopId, db = prisma) {
  const [products, categories] = await Promise.all([
    db.product.findMany({
      where: { shopId },
      select: { id: true, name: true, categoryId: true, price: true, compareAtPrice: true, hidden: true, stock: true, maxPerOrder: true, config: true, description: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: PRODUCT_EXPORT_CAP,
    }),
    db.category.findMany({ where: { shopId }, select: { id: true, name: true }, take: 1000 }),
  ]);
  return { products, categories };
}

// ---------- Store backup ----------

export const BACKUP_FORMAT = "quickshop-store-backup";
export const BACKUP_VERSION = 1;

// Store settings a seller would want to set up again. Left out: the owner, plugin keys, custom domain
// verification, onboarding and plugin timestamps, which belong to this copy of the store and not to its setup.
const BACKUP_SHOP_SELECT = {
  id: true,
  name: true,
  logo: true,
  theme: true,
  themePalette: true,
  appearance: true,
  currency: true,
  locale: true,
  game: true,
  networkIp: true,
  motd: true,
  customDomain: true,
  seoIndexing: true,
  seoTitle: true,
  seoDescription: true,
  preferredDomain: true,
  serverInfo: true,
  showServerDetails: true,
  storefront: true,
  customCss: true,
};

const asNumber = (value) => (value == null ? null : Number(value));

/**
 * The store's configuration as one JSON document: settings, look and widgets, server modes, products with their
 * config and commands, and discount codes without their usage. No orders, buyers, vouchers or keys.
 */
export function storeBackup({ shop, categories, products, codes }, now = new Date()) {
  const { id, ...settings } = shop;
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    shopId: id,
    settings,
    categories: categories.map((category) => ({ id: category.id, name: category.name, icon: category.icon ?? null, internalIp: category.internalIp ?? null, position: category.position ?? 0 })),
    products: products.map((product) => ({
      id: product.id,
      name: product.name,
      description: product.description ?? null,
      icon: product.icon ?? null,
      categoryId: product.categoryId ?? null,
      price: asNumber(product.price),
      compareAtPrice: asNumber(product.compareAtPrice),
      hidden: Boolean(product.hidden),
      maxPerOrder: product.maxPerOrder ?? null,
      stock: product.stock ?? null,
      commands: product.action ?? null,
      config: product.config ?? null,
    })),
    discountCodes: codes.map((code) => ({
      code: code.code,
      discountPercent: code.discountPercent,
      usageLimit: code.usageLimit ?? null,
      expiresAt: code.expiresAt ? new Date(code.expiresAt).toISOString() : null,
      rules: code.rules ?? null,
    })),
  };
}

export async function loadStoreBackup(shopId, db = prisma) {
  const [shop, categories, products, codes] = await Promise.all([
    db.shop.findUnique({ where: { id: shopId }, select: BACKUP_SHOP_SELECT }),
    db.category.findMany({ where: { shopId }, select: { id: true, name: true, icon: true, internalIp: true, position: true }, orderBy: { position: "asc" }, take: 1000 }),
    db.product.findMany({
      where: { shopId },
      select: { id: true, name: true, description: true, icon: true, categoryId: true, price: true, compareAtPrice: true, hidden: true, maxPerOrder: true, stock: true, action: true, config: true },
      orderBy: { createdAt: "asc" },
      take: PRODUCT_EXPORT_CAP,
    }),
    db.promoCode.findMany({ where: { shopId }, select: { code: true, discountPercent: true, usageLimit: true, expiresAt: true, rules: true }, orderBy: { createdAt: "asc" }, take: 10000 }),
  ]);
  return shop ? storeBackup({ shop, categories, products, codes }) : null;
}
