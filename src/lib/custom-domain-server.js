import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

import { normalizeDomain } from "@/lib/custom-domain";
import { planOf } from "@/lib/plans";

export const PROXY_HEADERS = {
  domain: "x-qs-custom-domain",
  clientIp: "x-qs-client-ip",
  secret: "x-qs-proxy-secret",
};
export const MIN_SECRET_LENGTH = 32;
export const DEFAULT_PROXY_HOST = "domains.quickshop.kotelek.dev";
export const ASK_APPROVALS_PER_MINUTE = 60;

const DEFAULT_SITE_URL = "https://quickshop.kotelek.dev";
const ENABLED = new Set(["1", "true", "yes", "on"]);

let warnedShortSecret = false;

export function siteUrl(env = process.env) {
  return (env.NEXTAUTH_URL || DEFAULT_SITE_URL).replace(/\/$/, "");
}

function siteHost(env) {
  try {
    return new URL(siteUrl(env)).hostname;
  } catch {
    return null;
  }
}

function configuredSecrets(env) {
  const current = String(env.CUSTOM_DOMAIN_PROXY_SECRET ?? "");
  if (current.length < MIN_SECRET_LENGTH) {
    if (current && !warnedShortSecret) {
      warnedShortSecret = true;
      console.warn(`CUSTOM_DOMAIN_PROXY_SECRET is shorter than ${MIN_SECRET_LENGTH} characters; custom domains stay off.`);
    }
    return [];
  }
  const previous = String(env.CUSTOM_DOMAIN_PROXY_SECRET_PREVIOUS ?? "");
  return previous.length >= MIN_SECRET_LENGTH ? [current, previous] : [current];
}

export function customDomainsEnabled(env = process.env) {
  return configuredSecrets(env).length > 0;
}

const digest = (value) => createHash("sha256").update(String(value)).digest();

export function proxySecretMatches(value, env = process.env) {
  const secrets = configuredSecrets(env);
  if (typeof value !== "string" || !value || !secrets.length) return false;
  const given = digest(value);
  let match = false;
  for (const secret of secrets) match = timingSafeEqual(given, digest(secret)) || match;
  return match;
}

export function proxyHost(env = process.env) {
  const host = String(env.CUSTOM_DOMAIN_PROXY_HOST || DEFAULT_PROXY_HOST).trim().toLowerCase().replace(/\.$/, "");
  return host || DEFAULT_PROXY_HOST;
}

export function proxyIps(env = process.env) {
  return String(env.CUSTOM_DOMAIN_PROXY_IP ?? "")
    .split(/[\s,]+/)
    .map((ip) => ip.trim().toLowerCase())
    .filter((ip) => isIP(ip));
}

export function customDomainPlans(env = process.env) {
  return ENABLED.has(String(env.CUSTOM_DOMAINS_BASIC ?? "").trim().toLowerCase()) ? ["BASIC", "PRO", "NETWORK"] : ["PRO", "NETWORK"];
}

/** Takes a plan id or the owner's user row, whose grant counts as well. */
export function planAllowsCustomDomain(plan, env = process.env) {
  return customDomainPlans(env).includes(planOf(plan));
}

export function validateCustomDomain(input, env = process.env) {
  return normalizeDomain(input, { blocked: [siteHost(env), proxyHost(env), "kotelek.dev"] });
}

export function domainToken(shopId, domain) {
  return createHash("sha256").update(`quickshop:${shopId}:${domain}`).digest("hex").slice(0, 32);
}

function headerHost(value) {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw || raw.length > 300) return null;
  const host = raw.replace(/:\d+$/, "").replace(/\.$/, "");
  return host.length <= 253 && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(host) && !host.includes("..") ? host : null;
}

function headerIp(value) {
  const candidate = String(value ?? "").trim();
  return candidate && candidate.length <= 64 && !candidate.includes("%") && isIP(candidate) ? candidate : null;
}

export function readProxyHeaders(headers, env = process.env) {
  if (!headers || !customDomainsEnabled(env)) return null;
  const domainValue = headers.get(PROXY_HEADERS.domain);
  const secretValue = headers.get(PROXY_HEADERS.secret);
  if (domainValue == null && secretValue == null) return null;
  if (!proxySecretMatches(secretValue, env)) return { trusted: false };
  const domain = headerHost(domainValue);
  if (!domain) return { trusted: false };
  return { trusted: true, domain, clientIp: headerIp(headers.get(PROXY_HEADERS.clientIp)) };
}

export function trustedCustomDomain(headers, env = process.env) {
  const proxied = readProxyHeaders(headers, env);
  return proxied?.trusted ? proxied.domain : null;
}

export function trustedClientIp(headers, env = process.env) {
  const proxied = readProxyHeaders(headers, env);
  return proxied?.trusted ? proxied.clientIp : null;
}

export function servesCustomDomain(shop, env = process.env) {
  return Boolean(
    customDomainsEnabled(env) &&
      shop?.customDomain &&
      shop.customDomainVerifiedAt &&
      planAllowsCustomDomain(shop.owner, env)
  );
}

export function customDomainHome(headers, shop, env = process.env) {
  const domain = trustedCustomDomain(headers, env);
  if (!domain || shop?.customDomain !== domain || !servesCustomDomain(shop, env)) return null;
  return `https://${domain}/`;
}

const PASS_THROUGH = /^\/(?:_next|_vercel)\//;
const MAIN_SITE = /^\/(?:app|auth|admin|docs|terms|privacy|cookies|seller-terms|dpa|legal|discord)(?:\/|$)/;
// The platform's own sitemaps: a store's domain has its own /sitemap.xml and never lists the platform's.
const PLATFORM_ONLY = /^\/sitemaps(?:\/|$)/;
const STATIC_FILE = /\/[^/]+\.[a-z0-9]{1,8}$/i;
const SHOP_PATH = /^\/shop\/([^/]+)(\/.*)?$/;
const STOREFRONT_API = /^\/api\/storefront\/([^/]+)(?:\/|$)/;

export function customDomainRoute(pathname, shopId) {
  if (PASS_THROUGH.test(pathname)) return { type: "next" };
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    if (pathname === "/api/auth/session") return { type: "session" };
    if (pathname.startsWith("/api/auth/")) return { type: "main" };
    if (pathname.startsWith("/api/avatar/")) return { type: "next" };
    const api = pathname.match(STOREFRONT_API);
    return api && api[1] === shopId ? { type: "next" } : { type: "notFound" };
  }
  if (PLATFORM_ONLY.test(pathname)) return { type: "notFound" };
  if (MAIN_SITE.test(pathname)) return { type: "main" };
  const shop = pathname.match(SHOP_PATH);
  if (shop) {
    if (shop[1] !== shopId) return { type: "notFound" };
    return shop[2] && shop[2] !== "/" ? { type: "next" } : { type: "home" };
  }
  if (pathname === "/robots.txt") return { type: "rewrite", pathname: `/shop/${shopId}/robots` };
  if (pathname === "/sitemap.xml") return { type: "rewrite", pathname: `/shop/${shopId}/sitemap` };
  if (STATIC_FILE.test(pathname)) return { type: "next" };
  return { type: "rewrite", pathname: pathname === "/" ? `/shop/${shopId}` : `/shop/${shopId}${pathname}` };
}
