import { getDomain } from "tldts";

import { TXT_PREFIX, txtHost } from "@/lib/custom-domain";

const clean = (domain) => String(domain ?? "").trim().toLowerCase().replace(/\.$/, "");

// Private suffixes count too: shop.name.eu.org lives in the seller's name.eu.org zone, not in eu.org.
export function domainZone(domain) {
  const name = clean(domain);
  const zone = getDomain(name, { allowPrivateDomains: true }) || name.split(".").slice(-2).join(".");
  return { zone, host: name === zone ? "" : name.slice(0, -(zone.length + 1)) };
}

export function isApexDomain(domain) {
  return domainZone(domain).host === "";
}

export function relativeName(name, zone) {
  const value = clean(name);
  if (value === zone) return "@";
  return value.endsWith(`.${zone}`) ? value.slice(0, -(zone.length + 1)) : value;
}

export function dnsRecords(domain, { host, ips = [], token }) {
  const { zone } = domainZone(domain);
  const records = [];
  if (isApexDomain(domain)) {
    for (const ip of ips) {
      records.push({ type: ip.includes(":") ? "AAAA" : "A", name: "@", host: domain, value: ip, proxiable: true });
    }
  } else {
    records.push({ type: "CNAME", name: relativeName(domain, zone), host: domain, value: host, proxiable: true });
  }
  if (token) {
    const name = txtHost(domain);
    records.push({ type: "TXT", name: relativeName(name, zone), host: name, value: `${TXT_PREFIX}${token}`, proxiable: false });
  }
  return records;
}
