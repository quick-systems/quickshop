import { faCertificate, faLink, faLock, faRotate } from "@fortawesome/free-solid-svg-icons";

import { CardGrid, Cta, Faq, Hero, MarketingShell, Note, Related, Section, Steps, Table } from "@/components/marketing/parts";
import { planPrices } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata } from "@/lib/marketing-seo";

const PAGE = marketingPage("custom-domains");

export const metadata = marketingMetadata(PAGE);

const BENEFITS = [
  { icon: faLink, title: "Your address, your brand", text: "Players buy on shop.yourserver.net. After paying on Stripe they come back to your domain, not ours." },
  { icon: faCertificate, title: "HTTPS without the work", text: "No certificate to buy or upload. It is issued on the first visit to the domain and renewed for you." },
  { icon: faLock, title: "Only you can connect it", text: "A TXT record proves the domain is yours and ties it to your shop, so nobody else can claim it." },
  { icon: faRotate, title: "Nothing else changes", text: "Checkout, the plugin and delivery work exactly the same, and the quickshop link keeps working." },
];

const RECORDS = [
  ["A subdomain, like shop.example.com", "CNAME named shop, pointing at the host the dashboard shows", "DNS only"],
  ["A root domain, like example.com", "A records (and AAAA for IPv6) with the addresses the dashboard shows", "DNS only"],
  ["Either", "TXT named _quickshop.shop (or _quickshop for a root domain) with the quickshop-verify= code", "Not proxied"],
];

const FAQ = [
  { q: "Which plans include a custom domain?", a: `Pro (${planPrices("PRO")} a month) and Network (${planPrices("NETWORK")} a month). If the owner goes back to Free, the domain stops opening the store but stays saved, and works again on Pro or Network. [Compare plans](/pricing).` },
  { q: "Does it work with Cloudflare?", a: "Yes. The dashboard can offer Connect with Cloudflare, which adds the records for you. If you add them by hand, set the CNAME or A record to DNS only (grey cloud). A proxied record (orange cloud) hides quickshop's address, so the check fails and no certificate can be issued." },
  { q: "Subdomain or root domain?", a: "A subdomain such as shop.yourserver.net is the easiest, because it uses a CNAME. A root domain needs A records, or ALIAS, ANAME or CNAME flattening where your DNS provider has them." },
  { q: "How long does it take?", a: "Most DNS providers publish records within minutes, some take a few hours and rarely up to 48 hours. Check DNS looks the records up fresh every time you click it." },
  { q: "Who can set it up?", a: "Only the shop owner can add, check or remove the domain. Sign-in, the dashboard and the legal pages always stay on quickshop itself." },
];

export default function CustomDomainsPage() {
  return (
    <MarketingShell page={PAGE}>
      <Hero
        eyebrow="Custom domains"
        title="Your Minecraft store"
        accent="on your own domain."
        sub="Open your store on shop.yourserver.net instead of a quickshop link. Add two DNS records, click Check DNS, and the store is live on your domain with HTTPS."
        primary={{ label: "Start for free" }}
        secondary={{ label: "Read the setup guide", href: "/blog/minecraft-store-custom-domain" }}
      >
        <div className="qs-enter mx-auto mt-12 flex max-w-xl items-center gap-3 rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-white/10" style={{ "--d": "320ms" }} aria-hidden="true">
          <FontLock />
          <span className="truncate font-mono text-[14px] text-white/80">
            https://<span className="text-purple-200">shop.yourserver.net</span>
          </span>
          <span className="ml-auto rounded-md bg-emerald-400/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">Live</span>
        </div>
      </Hero>

      <Section id="why" band eyebrow="Why it matters" title="A store that feels like part of your server.">
        <CardGrid items={BENEFITS} columns="sm:grid-cols-2" />
      </Section>

      <Section id="setup" eyebrow="Setup" title="Four steps, a few minutes.">
        <Steps
          items={[
            "In the shop's Settings, find Custom domain, enter the domain and click Add domain. The dashboard shows where its DNS is managed.",
            "Approve Connect with Cloudflare if it is offered, or add the records by hand where your DNS lives.",
            "Wait a few minutes and click Check DNS. When both checks pass, the domain shows Live.",
            "Open the domain. The first visit can take a few seconds while the HTTPS certificate is issued.",
          ]}
        />
      </Section>

      <Section id="records" band eyebrow="The records" title="What to add at your DNS provider." sub="The dashboard shows the exact values for your domain. Names are relative to your domain, the way most providers want them.">
        <Table caption="DNS records for a custom domain" columns={["Your domain", "Record", "Proxy"]} rows={RECORDS} />
        <div className="mt-6">
          <Note>On Cloudflare, the CNAME or A record must be DNS only (grey cloud), never Proxied (orange cloud). The dashboard says DNS only next to every record that has a proxy switch.</Note>
        </div>
      </Section>

      <Faq title="Custom domain questions" items={FAQ} />

      <Related
        items={[
          { href: "/blog/minecraft-store-custom-domain", label: "Setup guide", text: "Records, Cloudflare and troubleshooting." },
          { href: "/features", label: "All features", text: "Everything a store includes." },
          { href: "/pricing", label: "Pricing", text: "Pro and Network include domains." },
          { href: "/docs", label: "Documentation", text: "Setup steps and every error message." },
        ]}
      />

      <Cta title="Put your store" accent="on your domain." sub="Start free, add the domain on Pro or Network." primary={{ label: "Start for free" }} secondary={{ label: "See pricing", href: "/pricing" }} />
    </MarketingShell>
  );
}

function FontLock() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-emerald-300" fill="currentColor" aria-hidden="true">
      <path d="M8 1a3.5 3.5 0 0 0-3.5 3.5V7H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1h-.5V4.5A3.5 3.5 0 0 0 8 1Zm2 6H6V4.5a2 2 0 1 1 4 0V7Z" />
    </svg>
  );
}
