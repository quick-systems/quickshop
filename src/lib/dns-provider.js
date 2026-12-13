const PROVIDERS = [
  { id: "cloudflare", name: "Cloudflare", match: /\.ns\.cloudflare\.com$/, proxy: true },
  { id: "godaddy", name: "GoDaddy", match: /\.domaincontrol\.com$/ },
  { id: "namecheap", name: "Namecheap", match: /\.(?:registrar-servers|namecheaphosting)\.com$/ },
  { id: "ovh", name: "OVHcloud", match: /\.(?:ovh\.net|ovh\.ca|anycast\.me)$/ },
  { id: "route53", name: "Amazon Route 53", match: /\.awsdns-\d+\.(?:com|net|org|co\.uk)$/ },
  { id: "google", name: "Squarespace or Google Cloud DNS", match: /\.googledomains\.com$/ },
  { id: "hostinger", name: "Hostinger", match: /\.(?:dns-parking\.com|hostinger\.com)$/ },
  { id: "ionos", name: "IONOS", match: /\.ui-dns\.(?:com|de|org|biz)$/ },
  { id: "porkbun", name: "Porkbun", match: /\.porkbun\.com$/ },
  { id: "vercel", name: "Vercel", match: /\.vercel-dns\.com$/ },
  { id: "homepl", name: "home.pl", match: /\.home\.pl$/ },
  { id: "nazwapl", name: "nazwa.pl", match: /\.nazwa\.pl$/ },
  { id: "cyberfolks", name: "cyber_Folks", match: /\.cyberfolks\.pl$/ },
];

export const UNKNOWN_PROVIDER = Object.freeze({ id: "other", name: null, proxy: false });

const hostname = (value) => String(value ?? "").trim().toLowerCase().replace(/\.$/, "");

export function detectDnsProvider(nameservers = []) {
  const hosts = nameservers.map(hostname).filter(Boolean);
  for (const provider of PROVIDERS) {
    if (hosts.some((host) => provider.match.test(host))) {
      return { id: provider.id, name: provider.name, proxy: Boolean(provider.proxy) };
    }
  }
  return UNKNOWN_PROVIDER;
}
