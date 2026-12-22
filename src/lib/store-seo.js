// Store search settings and public server details: limits, cleaning, product addresses and safe
// JSON-LD. No server imports, so the dashboard settings page uses the same rules as the API.

export const SEO_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 160;
export const SERVER_DESCRIPTION_MAX = 500;
export const SERVER_VERSIONS_MAX = 40;
export const LIST_ITEM_MAX = 32;
export const LIST_MAX = 12;
export const LINK_MAX = 200;
export const SERVER_LINKS = Object.freeze(["website", "discord", "youtube", "tiktok", "x"]);
export const PREFERRED_DOMAINS = Object.freeze(["custom", "hosted"]);

// Control and invisible formatting characters never belong in a title, a description or a list item.
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g;

/** One line of plain text: no control characters, single spaces, trimmed. */
export function cleanLine(value) {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL, " ").replace(/\s+/g, " ").trim();
}

/** Plain text that may keep its paragraphs: no control characters, at most one blank line in a row. */
export function cleanBlock(value) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map(cleanLine)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Shortens text to max characters at a word boundary, ending with "..." when cut. */
export function truncate(value, max) {
  const text = cleanLine(value);
  if (text.length <= max) return text;
  const room = Math.max(1, max - 3);
  const cut = text.slice(0, room);
  const space = cut.lastIndexOf(" ");
  return `${(space > room * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:!?-]+$/, "")}...`;
}

export function parseList(value) {
  const items = Array.isArray(value) ? value : typeof value === "string" ? value.split(/[,\n]/) : [];
  const out = [];
  const seen = new Set();
  for (const item of items) {
    const text = cleanLine(typeof item === "string" ? item : "");
    if (!text || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    out.push(text);
  }
  return out;
}

/** An https address with a host and no credentials, or null. */
export function publicLink(value) {
  const text = cleanLine(value);
  if (!text || text.length > LINK_MAX) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== "https:" || !url.hostname.includes(".") || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

const bool = (value, fallback) => (typeof value === "boolean" ? value : fallback);

/** The dashboard form's view of a shop's search settings and server details, all plain strings and booleans. */
export function seoSnapshot(shop) {
  const info = shop?.serverInfo && typeof shop.serverInfo === "object" && !Array.isArray(shop.serverInfo) ? shop.serverInfo : {};
  const links = info.links && typeof info.links === "object" ? info.links : {};
  return {
    seoIndexing: bool(shop?.seoIndexing, true),
    seoTitle: String(shop?.seoTitle ?? ""),
    seoDescription: String(shop?.seoDescription ?? ""),
    preferredDomain: shop?.preferredDomain === "hosted" ? "hosted" : "custom",
    showServerDetails: bool(shop?.showServerDetails, true),
    serverDescription: String(info.description ?? ""),
    gameModes: parseList(info.gameModes).join(", "),
    versions: String(info.versions ?? ""),
    languages: parseList(info.languages).join(", "),
    ...Object.fromEntries(SERVER_LINKS.map((key) => [`link_${key}`, String(links[key] ?? "")])),
  };
}

export const SEO_FIELDS = Object.freeze(["seoIndexing", "seoTitle", "seoDescription", "preferredDomain"]);
export const SERVER_FIELDS = Object.freeze([
  "showServerDetails",
  "serverDescription",
  "gameModes",
  "versions",
  "languages",
  ...SERVER_LINKS.map((key) => `link_${key}`),
]);

const same = (a, b) => (typeof a === "string" ? a.trim() === String(b ?? "").trim() : a === b);

/** Which of the two groups ("seo", "server") differ between the saved shop and the form. */
export function changedSeo(saved, draft) {
  const before = seoSnapshot(saved);
  const after = { ...before, ...pickDraft(draft) };
  const changed = [];
  if (SEO_FIELDS.some((key) => !same(before[key], after[key]))) changed.push("seo");
  if (SERVER_FIELDS.some((key) => !same(before[key], after[key]))) changed.push("server");
  return changed;
}

function pickDraft(draft) {
  const out = {};
  for (const key of [...SEO_FIELDS, ...SERVER_FIELDS]) if (draft && draft[key] !== undefined) out[key] = draft[key];
  return out;
}

/** Field errors for the form, keyed like seoSnapshot. English messages, translated by the dashboard. */
export function validateSeo(draft) {
  const errors = {};
  const title = cleanLine(draft?.seoTitle);
  if (title.length > SEO_TITLE_MAX) errors.seoTitle = `Use up to ${SEO_TITLE_MAX} characters`;
  const description = cleanLine(draft?.seoDescription);
  if (description.length > SEO_DESCRIPTION_MAX) errors.seoDescription = `Use up to ${SEO_DESCRIPTION_MAX} characters`;
  if (cleanBlock(draft?.serverDescription).length > SERVER_DESCRIPTION_MAX) errors.serverDescription = `Use up to ${SERVER_DESCRIPTION_MAX} characters`;
  if (cleanLine(draft?.versions).length > SERVER_VERSIONS_MAX) errors.versions = `Use up to ${SERVER_VERSIONS_MAX} characters`;
  for (const key of ["gameModes", "languages"]) {
    const list = parseList(draft?.[key]);
    if (list.length > LIST_MAX) errors[key] = `List up to ${LIST_MAX} items`;
    else if (list.some((item) => item.length > LIST_ITEM_MAX)) errors[key] = `Keep each item to ${LIST_ITEM_MAX} characters or fewer`;
  }
  for (const key of SERVER_LINKS) {
    const value = cleanLine(draft?.[`link_${key}`]);
    if (value && !publicLink(value)) errors[`link_${key}`] = "Use a full https:// link";
  }
  return errors;
}

/**
 * The columns to write from a settings request: { data } with only the fields it carries, or
 * { error } with the first problem. seo and server are the objects the dashboard sends.
 */
export function seoUpdate(seo, server) {
  const data = {};
  if (seo !== undefined) {
    if (!seo || typeof seo !== "object") return { error: "Search settings must be an object" };
    const draft = { ...seoSnapshot(null), ...seo };
    const errors = validateSeo(draft);
    const first = Object.values(errors)[0];
    if (first) return { error: first };
    if (seo.seoIndexing !== undefined) {
      if (typeof seo.seoIndexing !== "boolean") return { error: "Search indexing must be on or off" };
      data.seoIndexing = seo.seoIndexing;
    }
    if (seo.seoTitle !== undefined) data.seoTitle = cleanLine(seo.seoTitle) || null;
    if (seo.seoDescription !== undefined) data.seoDescription = cleanLine(seo.seoDescription) || null;
    if (seo.preferredDomain !== undefined) {
      if (!PREFERRED_DOMAINS.includes(seo.preferredDomain)) return { error: "Unknown preferred address" };
      data.preferredDomain = seo.preferredDomain;
    }
  }
  if (server !== undefined) {
    if (!server || typeof server !== "object") return { error: "Server details must be an object" };
    const errors = validateSeo(server);
    const first = Object.values(errors)[0];
    if (first) return { error: first };
    if (server.showServerDetails !== undefined) {
      if (typeof server.showServerDetails !== "boolean") return { error: "Show server details must be on or off" };
      data.showServerDetails = server.showServerDetails;
    }
    const info = {
      description: cleanBlock(server.serverDescription) || undefined,
      gameModes: parseList(server.gameModes),
      versions: cleanLine(server.versions) || undefined,
      languages: parseList(server.languages),
      links: Object.fromEntries(SERVER_LINKS.map((key) => [key, publicLink(server[`link_${key}`])]).filter(([, url]) => url)),
    };
    if (!info.gameModes.length) delete info.gameModes;
    if (!info.languages.length) delete info.languages;
    if (!Object.keys(info.links).length) delete info.links;
    const json = JSON.parse(JSON.stringify(info));
    data.serverInfo = Object.keys(json).length ? json : null;
  }
  return { data };
}

/**
 * The server details a store shows, or null when the owner turned them off or wrote none. The
 * stored JSON is checked again, so only text and https links ever reach the page.
 */
export function publicServerInfo(shop) {
  if (!shop || shop.showServerDetails === false) return null;
  const info = shop.serverInfo && typeof shop.serverInfo === "object" && !Array.isArray(shop.serverInfo) ? shop.serverInfo : {};
  const links = info.links && typeof info.links === "object" ? info.links : {};
  const out = {
    name: cleanLine(shop.name),
    address: cleanLine(shop.networkIp) || null,
    description: cleanBlock(info.description).slice(0, SERVER_DESCRIPTION_MAX) || null,
    gameModes: parseList(info.gameModes).slice(0, LIST_MAX).map((item) => item.slice(0, LIST_ITEM_MAX)),
    versions: cleanLine(info.versions).slice(0, SERVER_VERSIONS_MAX) || null,
    languages: parseList(info.languages).slice(0, LIST_MAX).map((item) => item.slice(0, LIST_ITEM_MAX)),
    links: SERVER_LINKS.map((key) => ({ key, url: publicLink(links[key]) })).filter((link) => link.url),
  };
  // The network address alone is already on the store (its theme's network section): the block shows
  // only once the owner wrote at least one detail of their own.
  const own = out.description || out.gameModes.length || out.versions || out.languages.length || out.links.length;
  return own ? out : null;
}

const ID_PREFIX = "prod_";

/** A product name as an address word: lower case latin letters, digits and hyphens. */
export function slugify(value) {
  return cleanLine(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u0141\u0142]/g, "l")
    .replace(/\u00df/g, "ss")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

/**
 * The product's address word: its name followed by its id, so renaming a product never breaks an
 * old link (the page sends it on to the new address) and two products with one name never clash.
 */
export function productSlug(product) {
  const id = String(product?.id ?? "");
  const key = id.startsWith(ID_PREFIX) ? id.slice(ID_PREFIX.length) : id;
  const name = slugify(product?.name);
  return name ? `${name}-${key}` : key;
}

/** The product ids an address word can name (the part after its last hyphen), or [] when it names none. */
export function productIdsFromSlug(slug) {
  let text;
  try {
    text = decodeURIComponent(String(slug ?? ""));
  } catch {
    return [];
  }
  if (!text || text.length > 200) return [];
  const key = text.slice(text.lastIndexOf("-") + 1);
  if (!/^[A-Za-z0-9_]{1,64}$/.test(key)) return [];
  return key.startsWith(ID_PREFIX) ? [key] : [`${ID_PREFIX}${key}`, key];
}

const JSON_LD_ESCAPES = { "<": "\\u003c", ">": "\\u003e", "&": "\\u0026", "\u2028": "\\u2028", "\u2029": "\\u2029" };

/** JSON-LD text that is safe inside a <script> element: no tag, comment or line separator can break out. */
export function jsonLd(data) {
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (c) => JSON_LD_ESCAPES[c]);
}
