import { getDomain } from "tldts";

export const MAX_DOMAIN_LENGTH = 253;
export const TXT_LABEL = "_quickshop";
export const TXT_PREFIX = "quickshop-verify=";

const MAX_INPUT_LENGTH = 300;
export const DEEP_SUBDOMAIN_ERROR = "Use your domain or one subdomain of it, like example.com or shop.example.com";
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const RESERVED_NAMES = ["quickshop", "kotelek"];
const RESERVED_TLDS = new Set([
  "localhost", "local", "internal", "intranet", "lan", "home", "corp", "private",
  "test", "example", "invalid", "onion", "arpa", "alt",
]);
const RESERVED_SUFFIXES = ["vercel.app", "vercel.com", "now.sh"];

function isReserved(domain, blocked) {
  const labels = domain.split(".");
  if (RESERVED_TLDS.has(labels[labels.length - 1])) return true;
  if (RESERVED_NAMES.some((name) => domain.includes(name))) return true;
  return [...RESERVED_SUFFIXES, ...blocked]
    .filter(Boolean)
    .map((host) => String(host).toLowerCase())
    .some((host) => domain === host || domain.endsWith(`.${host}`));
}

export function normalizeDomain(input, { blocked = [] } = {}) {
  if (typeof input !== "string" || !input.trim()) return { error: "Enter a domain, like shop.example.com" };
  if (input.length > MAX_INPUT_LENGTH) return { error: `Domains can be up to ${MAX_DOMAIN_LENGTH} characters` };

  let value = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (/[\s/?#@%\\:[\]]/.test(value)) {
    return IPV4.test(value) || value.startsWith("[") || value.includes("::")
      ? { error: "Enter a domain name, not an IP address" }
      : { error: "Enter only the domain, without a path, port or spaces" };
  }

  let host;
  try {
    host = new URL(`http://${value}`).hostname;
  } catch {
    return { error: "That is not a valid domain" };
  }
  host = host.replace(/\.$/, "");

  if (IPV4.test(host) || host.startsWith("[")) return { error: "Enter a domain name, not an IP address" };
  if (host.length > MAX_DOMAIN_LENGTH) return { error: `Domains can be up to ${MAX_DOMAIN_LENGTH} characters` };

  const labels = host.split(".");
  if (labels.length < 2) return { error: "Enter a full domain, like shop.example.com" };
  if (!labels.every((label) => LABEL.test(label))) return { error: "That is not a valid domain" };
  const tld = labels[labels.length - 1];
  if (/^\d+$/.test(tld) || tld.length < 2) return { error: "That is not a valid domain" };
  if (labels.some((label) => label.startsWith("xn--") && label.length < 5)) return { error: "That is not a valid domain" };

  // The seller's own domain (example.com) or one subdomain of it (shop.example.com), never deeper
  // (a.shop.example.com). The registrable part comes from the public suffix list, private suffixes
  // included, so shop.example.co.uk and shop.name.eu.org count as one subdomain too.
  const zone = getDomain(host, { allowPrivateDomains: true });
  if (!zone) return { error: "Enter your own domain, like example.com or shop.example.com" };
  if (labels.length - zone.split(".").length > 1) return { error: DEEP_SUBDOMAIN_ERROR };

  if (isReserved(host, blocked)) return { error: "This domain cannot be used for a store" };

  return { domain: host, converted: host !== value.replace(/\.$/, "") };
}

export function txtHost(domain) {
  return `${TXT_LABEL}.${domain}`;
}
