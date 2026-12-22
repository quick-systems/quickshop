import { formatMoney, minorUnitFactor } from "@/lib/currencies";
import { htmlLang } from "@/lib/locales";
import { planAllows } from "@/lib/plans";

// Store widgets, kept on shops.storefront: the announcement bar, the monthly sales goal, recent purchases,
// the community links shown with the server address, branding controls and the switch that pauses the
// owner's custom CSS. This module only validates and shapes data, so the dashboard, the API and the
// storefront share it; the database reads live in store-widgets-server.js.
//
// Plan policy (enforced by the API, see paidChanges):
// - Adding or changing a paid part needs its feature on the owner's live plan: the schedule of the
//   announcement (scheduledPromotions), the goal and recent purchases (advancedAppearance), the hidden
//   credit and the favicon (branding), custom CSS (customCss). Turning a part off or clearing it is always
//   allowed, and saving other parts never touches one that is already saved.
// - After a downgrade, what is saved keeps working (a schedule, the goal, recent purchases), except the
//   parts tied to the live plan at render time: custom CSS stops rendering (it stays stored, as premium
//   themes do) and branding falls back (the credit returns, the logo is the icon again).

export const ANNOUNCEMENT_TONES = Object.freeze(["info", "sale", "warning"]);
export const GOAL_DISCLOSURES = Object.freeze(["percent", "amount"]);
export const WIDGET_LIMITS = Object.freeze({
  text: 160,
  linkLabel: 40,
  link: 300,
  goalTitle: 60,
  goalTarget: 10_000_000,
  recentMax: 10,
  address: 100,
  scheduleDays: 366,
});
export const RECENT_DAYS = 30;

const DAY = 24 * 60 * 60 * 1000;
const DISCORD_HOSTS = new Set(["discord.gg", "www.discord.gg", "discord.com", "www.discord.com"]);

export const STOREFRONT_DEFAULTS = Object.freeze({
  announcement: Object.freeze({ enabled: false, text: "", link: null, linkLabel: "", tone: "info", dismissible: true, startsAt: null, endsAt: null }),
  goal: Object.freeze({ enabled: false, title: "", target: null, disclosure: "percent" }),
  recent: Object.freeze({ enabled: false, count: 5, hideNames: false }),
  community: Object.freeze({ discord: null, address: "" }),
  branding: Object.freeze({ hideCredit: false, favicon: null }),
  customCssPaused: false,
});

export const WIDGET_PARTS = Object.freeze(["announcement", "goal", "recent", "community", "branding"]);

const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const line = (value) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim() : "");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** An https link with a host and no credentials, or null. */
export function httpsLink(value) {
  const text = line(value);
  if (!text || text.length > WIDGET_LIMITS.link) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== "https:" || !url.hostname.includes(".") || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** A Discord invite: https://discord.gg/<code> or https://discord.com/invite/<code>, else null. */
export function discordInvite(value) {
  const href = httpsLink(value);
  if (!href) return null;
  const url = new URL(href);
  if (!DISCORD_HOSTS.has(url.hostname) || url.search || url.hash) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  const host = url.hostname.replace(/^www\./, "");
  const code = host === "discord.gg" && parts.length === 1 ? parts[0] : host === "discord.com" && parts.length === 2 && parts[0] === "invite" ? parts[1] : null;
  if (!code || !/^[A-Za-z0-9-]{2,32}$/.test(code)) return null;
  return host === "discord.gg" ? `https://discord.gg/${code}` : `https://discord.com/invite/${code}`;
}

function instant(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" && !(value instanceof Date)) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

function amount(value, currency) {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "string" ? Number(value.replace(",", ".")) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0 || n > WIDGET_LIMITS.goalTarget) return undefined;
  const factor = minorUnitFactor(currency ?? "USD");
  return Math.round(n * factor) / factor;
}

// Each part is read by one function in two modes: strict (what an owner sends, errors are reported) and
// lenient (what is stored, anything no longer valid falls back to the default).
const PARTS = {
  announcement(input, fail) {
    const d = STOREFRONT_DEFAULTS.announcement;
    const text = line(input.text);
    if (text.length > WIDGET_LIMITS.text) fail("announcement.text", `The announcement can be at most ${WIDGET_LIMITS.text} characters`);
    const rawLink = line(input.link);
    const link = rawLink ? httpsLink(rawLink) : null;
    if (rawLink && !link) fail("announcement.link", "The announcement link must be an https:// address");
    const linkLabel = line(input.linkLabel);
    if (linkLabel.length > WIDGET_LIMITS.linkLabel) fail("announcement.linkLabel", `The link label can be at most ${WIDGET_LIMITS.linkLabel} characters`);
    const tone = input.tone === undefined ? d.tone : input.tone;
    if (!ANNOUNCEMENT_TONES.includes(tone)) fail("announcement.tone", "Unknown announcement style");
    const startsAt = instant(input.startsAt);
    const endsAt = instant(input.endsAt);
    if (startsAt === undefined) fail("announcement.startsAt", "The start time is not a valid date");
    if (endsAt === undefined) fail("announcement.endsAt", "The end time is not a valid date");
    if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) fail("announcement.endsAt", "The announcement must end after it starts");
    if (startsAt && endsAt && Date.parse(endsAt) - Date.parse(startsAt) > WIDGET_LIMITS.scheduleDays * DAY) fail("announcement.endsAt", "An announcement can be scheduled for at most a year");
    const enabled = input.enabled === true;
    if (enabled && !text) fail("announcement.text", "Write the announcement text first");
    return {
      enabled,
      text: text.slice(0, WIDGET_LIMITS.text),
      link: link ?? null,
      linkLabel: link ? linkLabel.slice(0, WIDGET_LIMITS.linkLabel) : "",
      tone: ANNOUNCEMENT_TONES.includes(tone) ? tone : d.tone,
      dismissible: typeof input.dismissible === "boolean" ? input.dismissible : d.dismissible,
      startsAt: startsAt || null,
      endsAt: endsAt || null,
    };
  },
  goal(input, fail, { currency }) {
    const title = line(input.title);
    if (title.length > WIDGET_LIMITS.goalTitle) fail("goal.title", `The goal title can be at most ${WIDGET_LIMITS.goalTitle} characters`);
    const target = amount(input.target, currency);
    if (target === undefined) fail("goal.target", "The goal must be a positive amount");
    const disclosure = input.disclosure === undefined ? "percent" : input.disclosure;
    if (!GOAL_DISCLOSURES.includes(disclosure)) fail("goal.disclosure", "Unknown way to show the goal");
    const enabled = input.enabled === true;
    if (enabled && !target) fail("goal.target", "Set the goal amount first");
    return {
      enabled: enabled && Boolean(target),
      title: title.slice(0, WIDGET_LIMITS.goalTitle),
      target: target || null,
      disclosure: GOAL_DISCLOSURES.includes(disclosure) ? disclosure : "percent",
    };
  },
  recent(input, fail) {
    const count = input.count === undefined ? STOREFRONT_DEFAULTS.recent.count : Number(input.count);
    const valid = Number.isInteger(count) && count >= 1 && count <= WIDGET_LIMITS.recentMax;
    if (!valid) fail("recent.count", `Show between 1 and ${WIDGET_LIMITS.recentMax} purchases`);
    return { enabled: input.enabled === true, count: valid ? count : STOREFRONT_DEFAULTS.recent.count, hideNames: input.hideNames === true };
  },
  community(input, fail) {
    const raw = line(input.discord);
    const discord = raw ? discordInvite(raw) : null;
    if (raw && !discord) fail("community.discord", "Use a Discord invite link like https://discord.gg/yourserver");
    const address = line(input.address);
    const validAddress = !address || (address.length <= WIDGET_LIMITS.address && /^[A-Za-z0-9.:_-]+$/.test(address));
    if (!validAddress) fail("community.address", "The server address may only use letters, digits, dots, dashes and a port");
    return { discord: discord ?? null, address: validAddress ? address : "" };
  },
  branding(input, fail, { ownUpload }) {
    const raw = line(input.favicon);
    const favicon = raw && ownUpload(raw) ? raw : null;
    if (raw && !favicon) fail("branding.favicon", "Upload the icon from this page");
    return { hideCredit: input.hideCredit === true, favicon };
  },
};

function readParts(input, { strict, currency, ownUpload, base }) {
  const errors = [];
  const fail = strict ? (key, message) => errors.push({ key, message }) : () => {};
  const out = {};
  for (const part of WIDGET_PARTS) {
    const value = isPlain(input?.[part]) ? { ...base[part], ...input[part] } : base[part];
    out[part] = PARTS[part](value, fail, { currency, ownUpload });
  }
  out.customCssPaused = typeof input?.customCssPaused === "boolean" ? input.customCssPaused : base.customCssPaused;
  return { out, errors };
}

const anyUpload = (url) => Boolean(httpsLink(url));

/**
 * A stored shops.storefront value, read leniently into the full shape with defaults: an option that is no
 * longer valid falls back instead of breaking the store. ownUpload (url => boolean) checks the favicon.
 */
export function normaliseStorefront(value, { currency = "USD", ownUpload = anyUpload } = {}) {
  return readParts(isPlain(value) ? value : {}, { strict: false, currency, ownUpload, base: STOREFRONT_DEFAULTS }).out;
}

/**
 * What an owner sends, on top of what is saved: only the parts named change, unknown keys are dropped,
 * invalid values are errors. Returns { ok, storefront, errors }.
 */
export function parseStorefront(input, current, { currency = "USD", ownUpload = anyUpload } = {}) {
  if (!isPlain(input)) return { ok: false, storefront: null, errors: [{ key: "", message: "Widgets must be an object" }] };
  const base = normaliseStorefront(current, { currency, ownUpload });
  const { out, errors } = readParts(input, { strict: true, currency, ownUpload, base });
  return errors.length ? { ok: false, storefront: null, errors } : { ok: true, storefront: out, errors: [] };
}

/** The value to store: only the parts that differ from the defaults, or null when nothing is set. */
export function storedStorefront(storefront) {
  const out = {};
  for (const part of WIDGET_PARTS) {
    if (!same(storefront[part], STOREFRONT_DEFAULTS[part])) out[part] = storefront[part];
  }
  if (storefront.customCssPaused) out.customCssPaused = true;
  return Object.keys(out).length ? out : null;
}

const scheduled = (a) => Boolean(a.startsAt || a.endsAt);

/**
 * The plan features a save needs, comparing normalised before and after values. Only what is added or
 * changed counts; turning a part off or clearing it never needs a plan.
 */
export function paidChanges(before, after) {
  const needed = new Set();
  if (scheduled(after.announcement) && (after.announcement.startsAt !== before.announcement.startsAt || after.announcement.endsAt !== before.announcement.endsAt)) {
    needed.add("scheduledPromotions");
  }
  if (after.goal.enabled && !same(after.goal, before.goal)) needed.add("advancedAppearance");
  if (after.recent.enabled && !same(after.recent, before.recent)) needed.add("advancedAppearance");
  if (after.branding.hideCredit && !before.branding.hideCredit) needed.add("branding");
  if (after.branding.favicon && after.branding.favicon !== before.branding.favicon) needed.add("branding");
  return [...needed];
}

/** Whether a custom CSS save needs the customCss feature: anything but clearing or keeping it. */
export function customCssNeedsPlan(before, after) {
  const next = typeof after === "string" ? after.trim() : "";
  return next !== "" && next !== (typeof before === "string" ? before.trim() : "");
}

/** Whether a scheduled announcement shows at this instant. No schedule means always. */
export function inWindow(announcement, now = new Date()) {
  const at = now instanceof Date ? now.getTime() : Number(now);
  if (announcement?.startsAt && at < Date.parse(announcement.startsAt)) return false;
  if (announcement?.endsAt && at >= Date.parse(announcement.endsAt)) return false;
  return true;
}

/** A short stable hash (FNV-1a, 32 bit), so a dismissed announcement shows again once its text changes. */
export function textHash(value) {
  let hash = 0x811c9dc5;
  const text = String(value ?? "");
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/** The localStorage key that remembers a dismissed announcement, per shop and text. */
export const dismissKey = (shopId, announcement) => `qs-announce:${shopId}:${textHash(`${announcement.text}|${announcement.link ?? ""}|${announcement.linkLabel ?? ""}`)}`;

/** What the storefront renders for the announcement, or null when it is off, empty or outside its window. */
export function announcementView(storefront, now = new Date()) {
  const a = storefront?.announcement;
  if (!a?.enabled || !a.text || !inWindow(a, now)) return null;
  return { text: a.text, link: a.link, linkLabel: a.link ? a.linkLabel || null : null, tone: a.tone, dismissible: a.dismissible, startsAt: a.startsAt, endsAt: a.endsAt };
}

/** The first instant of the UTC calendar month of now. */
export function monthStartUtc(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/**
 * What the storefront shows of the goal. In percent mode only the title and the whole percent leave the
 * server: neither the amount raised nor the target can be read back from the page.
 */
export function goalView(goal, raised, { currency } = {}) {
  if (!goal?.enabled || !goal.target) return null;
  const sum = Math.max(0, Number(raised) || 0);
  const percent = Math.min(999, Math.floor((sum / goal.target) * 100));
  const base = { title: goal.title || null, mode: goal.disclosure, percent, bar: Math.min(100, percent) };
  if (goal.disclosure !== "amount") return base;
  return { ...base, raised: formatMoney(sum, currency), target: formatMoney(goal.target, currency) };
}

/** A nickname with most letters hidden: "Steve_" reads "St***_", "Steve" reads "S***e", "Bob" reads "B***". */
export function maskNickname(value) {
  const name = line(value);
  if (!name) return null;
  const chars = [...name];
  if (chars.length <= 3) return `${chars[0]}***`;
  if (chars.length <= 5) return `${chars[0]}***${chars.at(-1)}`;
  return `${chars.slice(0, 2).join("")}***${chars.at(-1)}`;
}

const UNITS = [
  ["year", 365 * DAY],
  ["month", 30 * DAY],
  ["week", 7 * DAY],
  ["day", DAY],
  ["hour", 60 * 60 * 1000],
  ["minute", 60 * 1000],
];

/** "5 minutes ago" in the store's language. */
export function timeAgo(date, now = new Date(), locale = "en") {
  const diff = Math.max(0, now.getTime() - new Date(date).getTime());
  const format = new Intl.RelativeTimeFormat(htmlLang(locale), { numeric: "auto" });
  for (const [unit, size] of UNITS) {
    if (diff >= size) return format.format(-Math.floor(diff / size), unit);
  }
  return format.format(0, "minute");
}

/**
 * Recent purchases as the storefront shows them: product, masked nickname (or none) and how long ago.
 * Only rows from the last RECENT_DAYS days are used, and nothing else about an order (no email, price or id).
 */
export function recentView(recent, rows, { now = new Date(), locale = "en" } = {}) {
  if (!recent?.enabled || !Array.isArray(rows)) return null;
  const since = now.getTime() - RECENT_DAYS * DAY;
  const items = rows
    .filter((row) => row?.createdAt && new Date(row.createdAt).getTime() >= since && line(row.productName))
    .slice(0, Math.min(recent.count, WIDGET_LIMITS.recentMax))
    .map((row) => ({
      product: line(row.productName).slice(0, 80),
      name: recent.hideNames ? null : maskNickname(row.nickname),
      ago: timeAgo(row.createdAt, now, locale),
    }));
  return items.length ? items : null;
}

/** What branding the store renders now: hidden credit and favicon follow the owner's live plan. */
export function brandingView(storefront, plan) {
  const allowed = planAllows(plan, "branding");
  return {
    hideCredit: allowed && storefront?.branding?.hideCredit === true,
    favicon: allowed ? storefront?.branding?.favicon ?? null : null,
  };
}

/** The address and Discord invite added to the server address section. */
export function communityView(storefront, networkIp) {
  const address = storefront?.community?.address || line(networkIp) || null;
  const discord = storefront?.community?.discord ?? null;
  return address || discord ? { address, discord } : null;
}

/** The owner's CSS when it renders: on the Network plan and not paused. Checked again where it is injected. */
export function liveCustomCss(css, storefront, plan) {
  if (typeof css !== "string" || !css.trim()) return "";
  if (storefront?.customCssPaused || !planAllows(plan, "customCss")) return "";
  return css;
}

/**
 * The store's section order with the widget sections that are on but missing from the theme's order:
 * the goal goes right before the products and recent purchases right after, until the owner moves them.
 */
export function placeWidgetSections(sections, { goal = false, recent = false } = {}) {
  const body = [...(sections?.body ?? [])];
  const at = body.indexOf("products");
  if (recent && !body.includes("recent")) body.splice(at < 0 ? body.length : at + 1, 0, "recent");
  if (goal && !body.includes("goal")) body.splice(at < 0 ? body.length : at, 0, "goal");
  return { ...sections, body };
}
