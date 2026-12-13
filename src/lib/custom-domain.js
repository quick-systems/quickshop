export const MAX_DOMAIN_LENGTH = 253;
export const TXT_LABEL = "_quickshop";
export const TXT_PREFIX = "quickshop-verify=";

const MAX_INPUT_LENGTH = 300;
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const RESERVED_NAMES = ["quickshop", "kotelek"];
const RESERVED_TLDS = new Set([
  "localhost", "local", "internal", "intranet", "lan", "home", "corp", "private",
  "test", "example", "invalid", "onion", "arpa", "alt",
]);
const RESERVED_SUFFIXES = ["vercel.app", "vercel.com", "now.sh"];

const SECOND_LEVEL = new Set([
  "co.uk", "org.uk", "me.uk", "ltd.uk", "plc.uk", "net.uk", "ac.uk", "gov.uk", "sch.uk",
  "com.au", "net.au", "org.au", "edu.au", "id.au", "asn.au",
  "co.nz", "net.nz", "org.nz",
  "co.jp", "ne.jp", "or.jp", "ac.jp", "go.jp",
  "com.br", "net.br", "org.br",
  "com.pl", "net.pl", "org.pl", "info.pl", "biz.pl", "edu.pl", "gov.pl", "waw.pl", "krakow.pl", "wroclaw.pl", "gda.pl", "poznan.pl", "lodz.pl",
  "com.tr", "net.tr", "org.tr",
  "co.za", "org.za", "net.za",
  "com.mx", "org.mx", "net.mx",
  "com.ar", "com.co", "com.pe", "com.uy", "com.ec", "com.ve",
  "com.cn", "net.cn", "org.cn", "com.hk", "com.tw", "com.sg", "com.my", "com.ph", "com.vn", "com.pk",
  "co.in", "net.in", "org.in", "firm.in", "gen.in",
  "co.kr", "or.kr", "co.id", "co.th", "in.th", "co.il",
  "com.ua", "org.ua", "net.ua", "com.ru", "com.es", "com.pt", "co.at", "or.at", "com.gr", "com.cy",
  "com.sa", "com.eg", "com.ng", "co.ke",
]);

export function registrableDomain(domain) {
  const labels = String(domain).split(".");
  const size = SECOND_LEVEL.has(labels.slice(-2).join(".")) ? 3 : 2;
  return labels.slice(-size).join(".");
}

export function isApexDomain(domain) {
  return registrableDomain(domain) === domain;
}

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

  if (isReserved(host, blocked)) return { error: "This domain cannot be used for a store" };

  return { domain: host, converted: host !== value.replace(/\.$/, "") };
}

export function txtHost(domain) {
  return `${TXT_LABEL}.${domain}`;
}

function relativeName(host, zone) {
  if (host === zone) return "@";
  return host.slice(0, -(zone.length + 1));
}

export function dnsRecords(domain, { host, ips = [], token }) {
  const zone = registrableDomain(domain);
  const records = [];
  if (isApexDomain(domain)) {
    for (const ip of ips) {
      records.push({ type: ip.includes(":") ? "AAAA" : "A", name: "@", host: domain, value: ip });
    }
  } else {
    records.push({ type: "CNAME", name: relativeName(domain, zone), host: domain, value: host });
  }
  if (token) {
    const name = txtHost(domain);
    records.push({ type: "TXT", name: relativeName(name, zone), host: name, value: `${TXT_PREFIX}${token}` });
  }
  return records;
}
