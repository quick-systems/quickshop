import { promises as dns } from "node:dns";
import { BlockList, isIP } from "node:net";

import { TXT_PREFIX, txtHost } from "@/lib/custom-domain";
import { domainZone, relativeName } from "@/lib/custom-domain-zone";
import { detectDnsProvider } from "@/lib/dns-provider";

const PUBLIC_RESOLVERS = ["1.1.1.1", "8.8.8.8"];
const MISSING = new Set(["ENODATA", "ENOTFOUND", "ENONAME", "NXDOMAIN"]);
const TARGET_TTL_MS = 5 * 60_000;
const HOST_TTL_MS = 10 * 60_000;
const MAX_HOSTS = 500;

// https://www.cloudflare.com/ips-v4 and https://www.cloudflare.com/ips-v6
const CLOUDFLARE_RANGES = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18",
  "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17",
  "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
  "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32", "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32",
];

const cloudflareRanges = new BlockList();
for (const range of CLOUDFLARE_RANGES) {
  const [network, prefix] = range.split("/");
  cloudflareRanges.addSubnet(network, Number(prefix), isIP(network) === 4 ? "ipv4" : "ipv6");
}

let targetCache = null;
const hostCache = new Map();

export function isCloudflareIp(ip) {
  const family = isIP(String(ip));
  return family ? cloudflareRanges.check(String(ip), family === 4 ? "ipv4" : "ipv6") : false;
}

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
    resolveNs: fallback("resolveNs"),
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

export async function dnsHost(zone, resolver = publicResolver(), now = Date.now()) {
  const hit = hostCache.get(zone);
  if (hit && hit.expires > now) return hit.value;
  const ns = await lookup(resolver, "resolveNs", zone);
  const nameservers = [...new Set(ns.records.map(hostname))].sort();
  const value = { provider: detectDnsProvider(nameservers), nameservers, failed: Boolean(ns.failed) };
  if (!ns.failed) {
    hostCache.delete(zone);
    if (hostCache.size >= MAX_HOSTS) hostCache.delete(hostCache.keys().next().value);
    hostCache.set(zone, { value, expires: now + HOST_TTL_MS });
  }
  return value;
}

function routingResult(domain, target, { cname, a, aaaa }, cloudflare) {
  const { zone, host } = domainZone(domain);
  const name = relativeName(domain, zone);
  const record = host ? "CNAME" : "A";
  const wanted = host ? target.host : target.ips.find((ip) => isIP(ip) === 4) ?? target.host;
  const allowed = new Set(target.ips);
  const cnames = cname.records.map(hostname);
  const v4 = a.records.map((ip) => String(ip).toLowerCase());
  const v6 = aaaa.records.map((ip) => String(ip).toLowerCase());
  const strayV4 = v4.filter((ip) => !allowed.has(ip));
  const strayV6 = v6.filter((ip) => !allowed.has(ip));
  const fail = (code, message, found = []) => ({ ok: false, code, message, found });

  if (cnames.includes(target.host)) return { ok: true, code: "ok", message: `${domain} points to ${target.host}.` };
  if (a.failed && aaaa.failed && cname.failed) return fail("lookup_failed", "The DNS lookup failed. Try again in a minute.");
  if (!v4.length && !v6.length && !cnames.length) {
    return fail("missing", `No ${record} record for ${domain} yet. New records can take a few minutes to appear.`);
  }
  if (v4.length && !strayV4.length && !strayV6.length) return { ok: true, code: "ok", message: `${domain} points to quickshop.` };
  if (v4.length && !strayV4.length) {
    return fail("aaaa", `Delete the AAAA record named ${name}. It points to ${strayV6[0]}, so visitors on IPv6 would not reach your store.`, strayV6);
  }

  const answers = [...v4, ...v6];
  if (!cnames.length && strayV4.length === v4.length && answers.every(isCloudflareIp)) {
    return fail(
      "proxied",
      cloudflare
        ? `The ${record} record named ${name} is proxied (orange cloud), so ${domain} shows Cloudflare's addresses instead of quickshop. In Cloudflare, edit the record and set Proxy status to DNS only.`
        : `${domain} answers with Cloudflare proxy addresses (${answers[0]}), not quickshop. Point the ${record} record named ${name} at ${wanted} without a proxy.`,
      answers
    );
  }
  if (cnames.length) return fail("wrong_target", `The CNAME named ${name} points to ${cnames[0]}. Change it to ${wanted}.`, cnames);
  if (strayV4.length < v4.length) {
    return fail("extra", `Delete the extra A record named ${name} that points to ${strayV4.join(", ")}. Keep only ${wanted}.`, strayV4);
  }
  if (strayV4.length) {
    return fail(
      "wrong_target",
      host
        ? `${domain} has an A record pointing to ${strayV4[0]}. Replace it with a CNAME named ${name} pointing to ${wanted}.`
        : `The A record named @ points to ${strayV4[0]}. Change it to ${wanted}.`,
      strayV4
    );
  }
  return fail("aaaa", `${domain} only has an AAAA record (${strayV6[0]}). Delete it and add the ${record} record shown above.`, strayV6);
}

function ownershipResult(domain, token, txt) {
  const name = relativeName(txtHost(domain), domainZone(domain).zone);
  const expected = `${TXT_PREFIX}${token}`;
  const ours = txt.values.filter((value) => value.startsWith(TXT_PREFIX));
  if (txt.values.includes(expected)) return { ok: true, code: "ok", message: `The TXT record named ${name} is in place.` };
  if (txt.failed) return { ok: false, code: "lookup_failed", message: "The TXT lookup failed. Try again in a minute." };
  if (ours.length) {
    return { ok: false, code: "mismatch", found: ours, message: `The TXT record named ${name} has a different value. Copy the value shown above exactly.` };
  }
  return { ok: false, code: "missing", message: `No TXT record named ${name} yet. Its full name is ${txtHost(domain)}.` };
}

export async function checkDomainDns(domain, { host, ips = [], token, cloudflare = false }, resolver = publicResolver()) {
  const [allowed, cname, a, aaaa, txt] = await Promise.all([
    proxyAddresses({ host, ips }, resolver),
    lookup(resolver, "resolveCname", domain),
    lookup(resolver, "resolve4", domain),
    lookup(resolver, "resolve6", domain),
    ownershipValues(domain, resolver),
  ]);
  const routing = routingResult(domain, { host, ips: allowed.map((ip) => String(ip).toLowerCase()) }, { cname, a, aaaa }, cloudflare);
  const ownership = ownershipResult(domain, token, txt);
  return { ok: routing.ok && ownership.ok, routing, ownership };
}
