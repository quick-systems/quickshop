import { createPrivateKey, createSign } from "node:crypto";

import { decodePrivateKey } from "@/lib/theme-github-app";

export const PROVIDER_ID = "quickshop.kotelek.dev";
export const SERVICES = Object.freeze({ subdomain: "storefront", apex: "storefront-apex" });
export const DEFAULT_KEY_HOST = "_dck1";

// Seller-controlled _domainconnect TXT values only ever select one of these entries, so a record
// can never make us fetch a host we did not list here.
export const DISCOVERY = Object.freeze([
  Object.freeze({
    id: "cloudflare",
    name: "Cloudflare",
    record: "api.cloudflare.com/client/v4/dns/domainconnect",
    api: Object.freeze(["https://api.cloudflare.com"]),
    ux: Object.freeze(["https://dash.cloudflare.com"]),
  }),
]);

const TIMEOUT_MS = 3000;
const MAX_BYTES = 16 * 1024;
const CACHE_TTL_MS = 10 * 60_000;
const ERROR_TTL_MS = 60_000;
const MAX_ENTRIES = 500;
const KEY_LABEL = "[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?";
const KEY_HOST = new RegExp(`^${KEY_LABEL}(?:\\.${KEY_LABEL})*$`);

const settingsCache = new Map();
const templateCache = new Map();
let parsedKey = { raw: null, key: null };
let warned = false;

function warnOnce(message) {
  if (warned) return;
  warned = true;
  console.warn(message);
}

function readKey(raw) {
  if (parsedKey.raw === raw) return parsedKey.key;
  let key = null;
  if (raw.startsWith("-----BEGIN")) {
    try {
      const candidate = createPrivateKey(raw.replace(/\\n/g, "\n"));
      key = candidate.asymmetricKeyType === "rsa" ? candidate : null;
    } catch {
      key = null;
    }
  } else {
    key = decodePrivateKey(raw).key ?? null;
  }
  parsedKey = { raw, key };
  return key;
}

export function domainConnectConfig(env = process.env) {
  const raw = String(env.DOMAIN_CONNECT_PRIVATE_KEY ?? "").trim();
  if (!raw) return null;
  const keyHost = String(env.DOMAIN_CONNECT_KEY_HOST || DEFAULT_KEY_HOST).trim().toLowerCase();
  if (!KEY_HOST.test(keyHost)) {
    warnOnce("DOMAIN_CONNECT_KEY_HOST is not a valid DNS name; Domain Connect stays off.");
    return null;
  }
  const key = readKey(raw);
  if (!key) {
    warnOnce("DOMAIN_CONNECT_PRIVATE_KEY is not a usable RSA private key; Domain Connect stays off.");
    return null;
  }
  return { key, keyHost };
}

const encode = (value) => encodeURIComponent(String(value)).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);

function canonicalQuery(params) {
  return Object.keys(params)
    .filter((name) => params[name] != null && params[name] !== "")
    .sort()
    .map((name) => `${encode(name)}=${encode(params[name])}`)
    .join("&");
}

// The provider verifies the signature over everything before key, and Cloudflare requires sig last.
export function signQuery(query, { key, keyHost }) {
  const sig = createSign("RSA-SHA256").update(query).sign(key, "base64");
  return `${query}&key=${encode(keyHost)}&sig=${encode(sig)}`;
}

function serviceFor(apex) {
  return apex ? SERVICES.apex : SERVICES.subdomain;
}

export function applyUrl({ urlSyncUX, zone, host, token, ip, redirectUri }, config) {
  const apex = !host;
  const params = { domain: zone, token, redirect_uri: redirectUri };
  if (apex) params.ip = ip;
  else params.host = host;
  const base = `${urlSyncUX.replace(/\/+$/, "")}/v2/domainTemplates/providers/${PROVIDER_ID}/services/${serviceFor(apex)}/apply`;
  return `${base}?${signQuery(canonicalQuery(params), config)}`;
}

function discoveryEntry(values) {
  for (const value of values) {
    const record = String(value).trim().toLowerCase().replace(/^https:\/\//, "").replace(/\/+$/, "");
    const entry = DISCOVERY.find((candidate) => candidate.record === record);
    if (entry) return entry;
  }
  return null;
}

function allowedUrl(value, origins) {
  if (typeof value !== "string" || value.length > 300) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) return null;
    return origins.includes(url.origin) ? url.href.replace(/\/+$/, "") : null;
  } catch {
    return null;
  }
}

async function request(fetcher, url) {
  return fetcher(url, {
    redirect: "error",
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

async function readJson(res) {
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BYTES) throw new Error("too_large");
  const reader = res.body?.getReader();
  if (!reader) return null;
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel().catch(() => {});
      throw new Error("too_large");
    }
    chunks.push(value);
  }
  return JSON.parse(new TextDecoder().decode(Buffer.concat(chunks)));
}

function remember(cache, key, value, ttl, now) {
  cache.delete(key);
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expires: now + ttl });
  return value;
}

async function discoveryValues(resolver, zone) {
  try {
    return (await resolver.resolveTxt(`_domainconnect.${zone}`)).map((chunks) => (Array.isArray(chunks) ? chunks.join("") : String(chunks)));
  } catch {
    return [];
  }
}

export async function discoverDomainConnect(zone, { resolver, fetcher = fetch, now = Date.now() } = {}) {
  const hit = settingsCache.get(zone);
  if (hit && hit.expires > now) return hit.value;

  const entry = discoveryEntry(await discoveryValues(resolver, zone));
  if (!entry) return remember(settingsCache, zone, null, CACHE_TTL_MS, now);

  try {
    const res = await request(fetcher, `https://${entry.record}/v2/${encodeURIComponent(zone)}/settings`);
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return remember(settingsCache, zone, null, ERROR_TTL_MS, now);
    }
    const settings = await readJson(res);
    const urlSyncUX = allowedUrl(settings?.urlSyncUX, entry.ux);
    const urlAPI = allowedUrl(settings?.urlAPI, entry.api);
    const value = urlSyncUX && urlAPI ? { provider: { id: entry.id, name: entry.name }, urlSyncUX, urlAPI } : null;
    return remember(settingsCache, zone, value, CACHE_TTL_MS, now);
  } catch {
    return remember(settingsCache, zone, null, ERROR_TTL_MS, now);
  }
}

export async function templateSupported(urlAPI, serviceId, { fetcher = fetch, now = Date.now() } = {}) {
  const cacheKey = `${urlAPI} ${serviceId}`;
  const hit = templateCache.get(cacheKey);
  if (hit && hit.expires > now) return hit.value;
  try {
    const res = await request(fetcher, `${urlAPI}/v2/domainTemplates/providers/${PROVIDER_ID}/services/${serviceId}`);
    await res.body?.cancel().catch(() => {});
    if (res.status === 200) return remember(templateCache, cacheKey, true, CACHE_TTL_MS, now);
    return remember(templateCache, cacheKey, false, res.status === 404 ? CACHE_TTL_MS : ERROR_TTL_MS, now);
  } catch {
    return remember(templateCache, cacheKey, false, ERROR_TTL_MS, now);
  }
}

export async function domainConnectOffer(zone, { apex, providerId, resolver, fetcher = fetch, now = Date.now() }) {
  const found = await discoverDomainConnect(zone, { resolver, fetcher, now });
  if (!found || (providerId && found.provider.id !== providerId)) return null;
  const serviceId = serviceFor(apex);
  return (await templateSupported(found.urlAPI, serviceId, { fetcher, now })) ? { ...found, serviceId } : null;
}
