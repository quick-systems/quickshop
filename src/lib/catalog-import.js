import { randomBytes } from "node:crypto";

import { IMPORT_SOURCES, MAX_IMPORT_PACKAGES } from "@/lib/catalog-import-sources";
import { msg } from "@/lib/msg";
import { PRODUCT_LIMITS, checkProductPrice } from "@/lib/product-input";
import { allowedImageUrl, fetchImage } from "@/lib/remote-image";
import { deleteShopUpload, r2Configured, shopUploadKey, uploadToR2 } from "@/lib/r2";

export const MAX_SHOP_CATEGORIES = 30;
const CATEGORY_NAME_LIMIT = 40;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TIMEOUT_MS = 8_000;
const IMAGE_BUDGET_MS = 30_000;
const IMAGE_CONCURRENCY = 4;
const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{7,127}$/;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const IMAGE_EXT = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

const TEBEX_API = "https://headless.tebex.io/api/accounts";
const CRAFTINGSTORE_API = "https://api.craftingstore.net/v7";
const IMAGE_HOSTS = {
  tebex: new Set(["dunb17ur4ymx4.cloudfront.net"]),
  craftingstore: new Set(["cdn.craftingstore.net"]),
};

export class ImportError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

export function checkImportRequest(body) {
  const source = typeof body?.source === "string" ? body.source : "";
  if (!Object.hasOwn(IMPORT_SOURCES, source)) return { error: msg("Choose Tebex or CraftingStore") };
  const key = typeof body?.key === "string" ? body.key.trim() : "";
  if (!KEY_PATTERN.test(key)) return { error: `Paste your ${IMPORT_SOURCES[source].label} ${IMPORT_SOURCES[source].keyLabel.toLowerCase()}. It has only letters, digits and dashes.` };
  return { source, key };
}

async function readCapped(res) {
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) {
    await res.body?.cancel().catch(() => {});
    return null;
  }
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks, total).toString("utf8");
}

async function getJson(source, url, headers = {}) {
  const { label, keyLabel } = IMPORT_SOURCES[source];
  let res;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: { accept: "application/json", "user-agent": "quickshop-import", ...headers },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new ImportError(
      error?.name === "TimeoutError" ? `${label} did not answer in time. Try again in a minute.` : `quickshop could not reach ${label}. Try again in a minute.`
    );
  }
  if (res.status !== 200) {
    await res.body?.cancel().catch(() => {});
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      throw new ImportError(`${label} did not accept that ${keyLabel.toLowerCase()}. Copy it again and paste all of it.`, 400);
    }
    if (res.status === 429) throw new ImportError(`${label} is limiting requests right now. Wait a few minutes and try again.`, 503);
    throw new ImportError(`${label} answered with an error (${res.status}). Try again later.`);
  }
  let text;
  try {
    text = await readCapped(res);
  } catch {
    throw new ImportError(`The answer from ${label} broke off. Try again in a minute.`);
  }
  if (text === null) throw new ImportError(`${label} sent more data than quickshop can import at once.`);
  try {
    return JSON.parse(text);
  } catch {
    throw new ImportError(`${label} sent an answer quickshop could not read. Try again later.`);
  }
}

const refOf = (prefix, id) => {
  const value = typeof id === "number" && Number.isSafeInteger(id) ? String(id) : typeof id === "string" ? id : "";
  return ID_PATTERN.test(value) ? `${prefix}${value}` : null;
};
const list = (value) => (Array.isArray(value) ? value : []);
const plain = (value) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim() : "");
const numberOf = (value) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
};
const currencyOf = (value) => (typeof value === "string" && /^[A-Za-z]{3}$/.test(value.trim()) ? value.trim().toUpperCase() : null);

function unreadable(source) {
  return new ImportError(`${IMPORT_SOURCES[source].label} sent an answer quickshop could not read. Try again later.`);
}

export function normaliseTebex(storeBody, categoriesBody) {
  const rows = categoriesBody?.data;
  if (!Array.isArray(rows)) throw unreadable("tebex");
  const info = storeBody?.data ?? {};
  const storeCurrency = currencyOf(info.currency);
  const categories = [];
  const packages = new Map();
  const notes = [];
  for (const row of rows) {
    const ref = refOf("c", row?.id);
    if (!ref) continue;
    categories.push({ ref, name: plain(row.name), parentRef: refOf("c", row.parent?.id), disabled: false });
    if (row.dynamic === true && !Array.isArray(row.packages)) {
      notes.push(`Tebex does not list the packages of the dynamic category "${plain(row.name)}" to other apps. Add them by hand.`);
    }
    for (const item of list(row.packages)) {
      const pref = refOf("p", item?.id);
      if (!pref || packages.has(pref)) continue;
      const media = list(item.media).filter((entry) => entry?.type === "image" && typeof entry.url === "string");
      const image = typeof item.image === "string" && item.image ? item.image : (media.find((entry) => entry.primary) ?? media[0])?.url ?? null;
      const type = typeof item.type === "string" ? item.type : "single";
      packages.set(pref, {
        ref: pref,
        name: plain(item.name),
        price: numberOf(item.base_price ?? item.total_price),
        currency: currencyOf(item.currency) ?? storeCurrency,
        description: typeof item.description === "string" ? item.description : "",
        image,
        categoryRef: refOf("c", item.category?.id) ?? ref,
        oneEach: item.disable_quantity === true,
        subscription: type === "subscription",
        recurringDropped: type === "both",
        extras: list(item.options).length > 0 || list(item.variables).length > 0,
        userLimit: Number.isInteger(item.user_limit) && item.user_limit > 0 ? item.user_limit : null,
        disabled: false,
      });
    }
  }
  return { source: "tebex", store: { name: plain(info.name), currency: storeCurrency }, categories, packages: [...packages.values()], notes };
}

export function normaliseCraftingStore(infoBody, categoriesBody, packagesBody) {
  for (const body of [infoBody, categoriesBody, packagesBody]) {
    if (body?.success === false) throw new ImportError(msg("CraftingStore did not accept that server token. Copy it again and paste all of it."), 400);
  }
  if (!Array.isArray(categoriesBody?.data) || !Array.isArray(packagesBody?.data)) throw unreadable("craftingstore");
  const store = infoBody?.data?.store ?? {};
  const storeCurrency = currencyOf(store.currency);
  const categories = [];
  for (const row of categoriesBody.data) {
    const ref = refOf("c", row?.id);
    if (ref) categories.push({ ref, name: plain(row.name), parentRef: row.parentId ? refOf("c", row.parentId) : null, disabled: row.enabled === false });
  }
  const packages = [];
  const seen = new Set();
  for (const item of packagesBody.data) {
    const ref = refOf("p", item?.id);
    if (!ref || seen.has(ref)) continue;
    seen.add(ref);
    packages.push({
      ref,
      name: plain(item.name),
      price: numberOf(item.price),
      currency: storeCurrency,
      description: typeof item.description === "string" ? item.description : "",
      image: typeof item.image === "string" && item.image ? item.image : null,
      categoryRef: item.categoryId ? refOf("c", item.categoryId) : null,
      oneEach: false,
      subscription: false,
      recurringDropped: false,
      extras: false,
      userLimit: null,
      disabled: item.enabled === false,
    });
  }
  return { source: "craftingstore", store: { name: plain(store.name), currency: storeCurrency }, categories, packages, notes: [] };
}

export async function fetchCatalog(source, key) {
  if (source === "tebex") {
    const base = `${TEBEX_API}/${encodeURIComponent(key)}`;
    const [store, categories] = await Promise.all([getJson(source, base), getJson(source, `${base}/categories?includePackages=1`)]);
    return normaliseTebex(store, categories);
  }
  if (source === "craftingstore") {
    const headers = { token: key };
    const [info, categories, packages] = await Promise.all([
      getJson(source, `${CRAFTINGSTORE_API}/information`, headers),
      getJson(source, `${CRAFTINGSTORE_API}/categories`, headers),
      getJson(source, `${CRAFTINGSTORE_API}/packages`, headers),
    ]);
    return normaliseCraftingStore(info, categories, packages);
  }
  throw new ImportError(msg("Choose Tebex or CraftingStore"), 400);
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "-", mdash: "-", hellip: "...", rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"' };

function decodeEntity(match, body) {
  if (body[0] === "#") {
    const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
    if (!Number.isInteger(code) || code < 32 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) || code === 127) return " ";
    return String.fromCodePoint(code);
  }
  return ENTITIES[body.toLowerCase()] ?? match;
}

export function htmlToText(value) {
  if (typeof value !== "string" || !value) return "";
  return value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<\/(p|div|ul|ol|h[1-6]|tr|blockquote)\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, decodeEntity)
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
    .replace(/[  ]+/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function clip(text, limit) {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit - 3);
  const space = cut.lastIndexOf(" ");
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).trimEnd()}...`;
}

const sameName = (value) => value.toLocaleLowerCase("en-US");

export function planImport(catalog, { shopCurrency, existingProducts = [], existingCategories = [], uploads = r2Configured } = {}) {
  const label = IMPORT_SOURCES[catalog.source].label;
  const hosts = IMAGE_HOSTS[catalog.source];
  const byRef = new Map(catalog.categories.map((category) => [category.ref, category]));
  const takenProducts = new Set(existingProducts.map((name) => sameName(String(name))));
  const takenCategories = new Map(existingCategories.map((category) => [sameName(category.name), category.id]));

  const categoryName = (ref) => {
    const category = byRef.get(ref);
    if (!category?.name) return null;
    const parent = category.parentRef ? byRef.get(category.parentRef) : null;
    return clip(parent?.name ? `${parent.name} / ${category.name}` : category.name, CATEGORY_NAME_LIMIT);
  };

  const notes = [`${label} does not share package commands with other apps, so every product arrives without commands. Add them before you show a product.`, ...catalog.notes];
  const sourceCurrency = catalog.store.currency;
  if (sourceCurrency && sourceCurrency !== shopCurrency) {
    notes.push(`Prices on ${label} are in ${sourceCurrency} and this shop sells in ${shopCurrency}. Prices are copied as numbers, not converted, so check each one.`);
  }
  if (!uploads) notes.push(msg("Image uploads are switched off on this quickshop, so images are not copied."));

  const packages = catalog.packages.map((item) => {
    const issues = [];
    let blocked = null;
    let name = item.name;
    if (!name) blocked = msg("It has no name.");
    if (name.length > PRODUCT_LIMITS.name) {
      name = clip(name, PRODUCT_LIMITS.name);
      issues.push(`Name shortened to ${PRODUCT_LIMITS.name} characters.`);
    }
    let description = htmlToText(item.description);
    if (description.length > PRODUCT_LIMITS.description) {
      description = clip(description, PRODUCT_LIMITS.description);
      issues.push(`Description shortened to ${PRODUCT_LIMITS.description} characters.`);
    }
    const price = checkProductPrice(item.price, shopCurrency);
    if (item.price === null) blocked ??= msg("It has no price.");
    else if (item.price <= 0) blocked ??= msg("It is free. Give it away with a voucher or a 100% promo code instead.");
    else if (price.error) blocked ??= `Its price of ${item.price} is outside what this shop accepts. ${price.error}.`;
    if (item.subscription) blocked = msg("It is a subscription. quickshop sells one-time purchases.");
    if (item.recurringDropped) issues.push(msg("Tebex sold it as a subscription too. It is imported as a one-time purchase."));
    if (item.extras) issues.push(`It has options or variables on ${label}, which quickshop does not have. Make one product per option.`);
    if (item.userLimit) issues.push(`${label} limited it to ${item.userLimit} per player. quickshop can limit units per order only.`);
    if (item.disabled) issues.push(`It is switched off on ${label}.`);

    let image = null;
    if (item.image) {
      if (!allowedImageUrl(item.image, hosts)) issues.push(`Its image is hosted outside ${label}, so it is not copied. Upload it by hand.`);
      else if (uploads) image = item.image;
    }
    const categoryRef = item.categoryRef && categoryName(item.categoryRef) ? item.categoryRef : null;
    return {
      ref: item.ref,
      name,
      price: price.error ? item.price : price.value,
      currency: item.currency ?? sourceCurrency ?? null,
      description,
      image,
      imageUrl: item.image && allowedImageUrl(item.image, hosts) ? item.image : null,
      categoryRef,
      categoryName: categoryRef ? categoryName(categoryRef) : null,
      maxPerOrder: item.oneEach ? 1 : null,
      exists: Boolean(name) && takenProducts.has(sameName(name)),
      blocked,
      issues,
    };
  });

  const used = new Map();
  for (const item of packages) {
    if (!item.categoryRef || item.blocked) continue;
    const entry = used.get(item.categoryRef) ?? { ref: item.categoryRef, name: item.categoryName, exists: takenCategories.has(sameName(item.categoryName)), packages: 0 };
    entry.packages += 1;
    used.set(item.categoryRef, entry);
  }

  return {
    source: catalog.source,
    store: catalog.store,
    shopCurrency,
    notes,
    categories: [...used.values()],
    packages,
    limit: MAX_IMPORT_PACKAGES,
  };
}

export async function copyCatalogImage(url, { source, shopId, userId }) {
  const image = await fetchImage(url, { hosts: IMAGE_HOSTS[source], maxBytes: IMAGE_BYTES, timeoutMs: IMAGE_TIMEOUT_MS });
  const ext = image && IMAGE_EXT[image.contentType];
  if (!ext) return null;
  const key = shopUploadKey(shopId, "products", `${userId}_${randomBytes(8).toString("hex")}.${ext}`);
  return uploadToR2(key, Buffer.from(image.bytes), image.contentType);
}

export async function copyImages(items, copy, { budgetMs = IMAGE_BUDGET_MS, concurrency = IMAGE_CONCURRENCY } = {}) {
  const results = new Map();
  const deadline = Date.now() + budgetMs;
  const queue = items.filter((item) => item.image);
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      if (Date.now() > deadline) {
        results.set(item.ref, null);
        continue;
      }
      results.set(item.ref, await copy(item.image).catch(() => null));
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
  return results;
}

export async function writeImport(db, { shopId, plan, refs, withCategories, images }) {
  const wanted = new Set(refs);
  const chosen = plan.packages.filter((item) => wanted.has(item.ref) && !item.blocked).slice(0, MAX_IMPORT_PACKAGES);
  const skipped = plan.packages
    .filter((item) => wanted.has(item.ref) && item.blocked)
    .map((item) => ({ ref: item.ref, name: item.name || msg("Unnamed package"), reason: item.blocked }));

  return db.$transaction(async (tx) => {
    const categoryIds = new Map();
    let categoriesCreated = 0;
    let full = false;
    if (withCategories) {
      const existing = await tx.category.findMany({ where: { shopId }, select: { id: true, name: true } });
      const byName = new Map(existing.map((category) => [sameName(category.name), category.id]));
      let count = existing.length;
      for (const item of chosen) {
        if (!item.categoryRef || categoryIds.has(item.categoryRef)) continue;
        const known = byName.get(sameName(item.categoryName));
        if (known) {
          categoryIds.set(item.categoryRef, known);
          continue;
        }
        if (count >= MAX_SHOP_CATEGORIES) {
          full = true;
          continue;
        }
        const created = await tx.category.create({ data: { shopId, name: item.categoryName, position: count }, select: { id: true } });
        count += 1;
        categoriesCreated += 1;
        byName.set(sameName(item.categoryName), created.id);
        categoryIds.set(item.categoryRef, created.id);
      }
    }

    const created = [];
    for (const item of chosen) {
      const issues = [...item.issues];
      const icon = images.get(item.ref) ?? null;
      if (item.image && !icon) issues.push(msg("Its image could not be copied. Upload it by hand."));
      const categoryId = item.categoryRef ? categoryIds.get(item.categoryRef) ?? null : null;
      if (withCategories && item.categoryRef && !categoryId && full) {
        issues.push(`This shop already has ${MAX_SHOP_CATEGORIES} server modes, so it was added without one.`);
      }
      const product = await tx.product.create({
        data: {
          shopId,
          name: item.name,
          price: item.price,
          description: item.description || null,
          icon,
          action: null,
          categoryId,
          maxPerOrder: item.maxPerOrder,
          hidden: true,
        },
        select: { id: true, name: true },
      });
      created.push({ id: product.id, ref: item.ref, name: product.name, issues });
    }
    return { created, skipped, categoriesCreated };
  }, { maxWait: 5000, timeout: 20000 });
}

export async function discardImages(images, shopId) {
  await Promise.all([...images.values()].filter(Boolean).map((url) => deleteShopUpload(url, shopId).catch(() => false)));
}
