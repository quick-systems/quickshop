import { promises as dns } from "node:dns";

import { TXT_PREFIX, isApexDomain, txtHost } from "@/lib/custom-domain";

const PUBLIC_RESOLVERS = ["1.1.1.1", "8.8.8.8"];
const MISSING = new Set(["ENODATA", "ENOTFOUND", "ENONAME", "NXDOMAIN"]);
const TARGET_TTL_MS = 5 * 60_000;

let targetCache = null;

export function publicResolver() {
  const primary = new dns.Resolver({ timeout: 2500, tries: 2 });
  primary.setServers(PUBLIC_RESOLVERS);
  const system = new dns.Resolver({ timeout: 2500, tries: 2 });
  const fallback = (method) => async (name) => {
    try {
      return await primary[method](name);
    } catch (error) {
      if (MISSING.has(error?.code)) throw error;
      return system[method](name);
    }
  };
  return {
    resolve4: fallback("resolve4"),
    resolve6: fallback("resolve6"),
    resolveCname: fallback("resolveCname"),
    resolveTxt: fallback("resolveTxt"),
  };
}

async function lookup(resolver, method, name) {
  try {
    return { records: (await resolver[method](name)) ?? [] };
  } catch (error) {
    if (MISSING.has(error?.code)) return { records: [], missing: true };
    return { records: [], failed: true };
  }
}

const hostname = (value) => String(value).trim().toLowerCase().replace(/\.$/, "");

export async function proxyAddresses({ host, ips = [] }, resolver = publicResolver(), now = Date.now()) {
  if (ips.length) return ips;
  if (targetCache && targetCache.host === host && targetCache.expires > now) return targetCache.ips;
  const [v4, v6] = await Promise.all([lookup(resolver, "resolve4", host), lookup(resolver, "resolve6", host)]);
  const found = [...v4.records, ...v6.records].map((ip) => String(ip).toLowerCase());
  if (!v4.failed && !v6.failed) targetCache = { host, ips: found, expires: now + TARGET_TTL_MS };
  return found;
}

export async function ownershipValues(domain, resolver = publicResolver()) {
  const txt = await lookup(resolver, "resolveTxt", txtHost(domain));
  return {
    failed: Boolean(txt.failed),
    values: txt.records.map((chunks) => (Array.isArray(chunks) ? chunks.join("") : String(chunks)).trim()),
  };
}

const CLOUDFLARE_HINT = " If your DNS is on Cloudflare, set this record to DNS only (grey cloud).";

function routingResult(domain, host, allowed, { cname, a, aaaa }) {
  const cnames = cname.records.map(hostname);
  const v4 = a.records.map((ip) => String(ip).toLowerCase());
  const v6 = aaaa.records.map((ip) => String(ip).toLowerCase());
  const record = isApexDomain(domain) ? "A" : "CNAME";

  if (cnames.includes(host)) return { ok: true, message: `${domain} points to ${host}.` };
  if (a.failed && aaaa.failed && cname.failed) return { ok: false, message: "The DNS lookup failed. Try again in a minute." };
  if (!v4.length && !v6.length && !cnames.length) {
    return { ok: false, message: `No ${record} record found for ${domain} yet. New records can take a few minutes to appear.` };
  }
  const strayV4 = v4.filter((ip) => !allowed.has(ip));
  const strayV6 = v6.filter((ip) => !allowed.has(ip));
  if (v4.length && !strayV4.length && !strayV6.length) return { ok: true, message: `${domain} points to quickshop.` };
  if (v4.length && !strayV4.length) {
    return { ok: false, found: strayV6, message: `Remove the AAAA (IPv6) record for ${domain}. It points to ${strayV6[0]}, which is not quickshop.` };
  }
  const found = cnames.length ? cnames : strayV4.length ? strayV4 : strayV6;
  return { ok: false, found, message: `${domain} points to ${found.join(", ")}, not quickshop.${CLOUDFLARE_HINT}` };
}

export async function checkDomainDns(domain, { host, ips = [], token }, resolver = publicResolver()) {
  const [allowedIps, cname, a, aaaa, txt] = await Promise.all([
    proxyAddresses({ host, ips }, resolver),
    lookup(resolver, "resolveCname", domain),
    lookup(resolver, "resolve4", domain),
    lookup(resolver, "resolve6", domain),
    ownershipValues(domain, resolver),
  ]);

  const routing = routingResult(domain, host, new Set(allowedIps), { cname, a, aaaa });

  const expected = `${TXT_PREFIX}${token}`;
  const ours = txt.values.filter((value) => value.startsWith(TXT_PREFIX));
  let ownership;
  if (txt.values.includes(expected)) ownership = { ok: true, message: "The ownership TXT record is in place." };
  else if (txt.failed) ownership = { ok: false, message: "The TXT lookup failed. Try again in a minute." };
  else if (ours.length) ownership = { ok: false, found: ours, message: "The TXT record has a different value. Copy the value shown above exactly." };
  else ownership = { ok: false, message: `No TXT record at ${txtHost(domain)} yet.` };

  return { ok: routing.ok && ownership.ok, routing, ownership };
}
