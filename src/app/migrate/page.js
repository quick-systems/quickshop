import { CheckList, Cta, Faq, Hero, MarketingShell, Note, Related, Section, Steps, Table } from "@/components/marketing/parts";
import { marketingPage } from "@/content/marketing/pages";
import { MAX_IMPORT_PACKAGES } from "@/lib/catalog-import-sources";
import { marketingMetadata } from "@/lib/marketing-seo";

const PAGE = marketingPage("migrate");

export const metadata = marketingMetadata(PAGE);

const COPIED = [
  ["Package name", "Product name"],
  ["Price", "The same number. It is not converted if your old store used another currency, so check it."],
  ["Description", "Plain text without formatting"],
  ["Image", "Copied when Tebex or CraftingStore host it and it is a PNG, JPG, WEBP or GIF up to 2 MB"],
  ["Category", "A server mode with the same name, without an address, so any server delivers it. Can be switched off."],
  ["Quantity switched off (Tebex)", "Limit per order of 1"],
];

const BY_HAND = [
  "Commands. Neither Tebex nor CraftingStore shares package commands with other apps, so every product arrives without them. The buyer's name is {player}.",
  "Subscriptions. quickshop sells one-time purchases; subscription-only Tebex packages are not imported, and packages sold both ways come in as one-time purchases.",
  "Free packages and prices outside your shop's range. Give free items away with a voucher or a 100% promo code instead.",
  "Options, variables, per-player limits, sales and discounts.",
  "Images hosted anywhere else, and packages in Tebex dynamic categories.",
];

const FAQ = [
  { q: "Does the import change my old store?", a: "No. quickshop only reads your catalog with the key you paste, uses the key for that import alone and does not store or log it." },
  { q: "Will players see half-finished products?", a: "No. Imported products stay hidden until you switch on Show in store, so nothing goes on sale without its commands." },
  { q: "How many packages can I import?", a: `Up to ${MAX_IMPORT_PACKAGES} per import. Run it again for the rest; packages with the same name as an existing product start unticked.` },
  { q: "Do I keep my old payment provider?", a: "quickshop takes payments on your own Stripe account, so you connect Stripe in Wallet. Your past orders and payouts stay where they were." },
  { q: "How does quickshop differ from Tebex?", a: "The biggest difference is who the merchant is. A [sourced comparison](/compare/tebex) covers fees, payouts and custom domains." },
];

export default function MigratePage() {
  return (
    <MarketingShell page={PAGE}>
      <Hero
        eyebrow="Switching stores"
        title="Move your store from Tebex or CraftingStore"
        accent="in an afternoon."
        sub="The importer copies your packages as hidden products in a few minutes. You add their commands, install the plugin, test a delivery, and point your players at the new store."
        primary={{ label: "Start for free" }}
        secondary={{ label: "Import docs", href: "/docs#import" }}
      />

      <Section id="import" band eyebrow="Import" title="Your catalog, copied in a few minutes.">
        <Steps
          items={[
            "Create a shop and open Products, then Import.",
            "Choose Tebex and paste the Public token (creator panel, Developers, API keys), or CraftingStore and paste a server token (dashboard, Servers).",
            "Click Load packages. You see every package with its name, price, description and image, grouped by category.",
            "Tick the packages you want and click Import. The next page lists what each product still needs.",
          ]}
        />
      </Section>

      <Section id="copied" eyebrow="What comes over" title="What is copied, and what you finish by hand.">
        <Table caption="How packages become products" columns={["From your old store", "In quickshop"]} rows={COPIED} />
        <div className="mt-10">
          <h3 className="mb-4 text-lg font-semibold text-white">Finish by hand</h3>
          <CheckList items={BY_HAND} />
        </div>
      </Section>

      <Section id="switch" band eyebrow="Switch over" title="A switch-over without a gap in sales.">
        <Steps
          items={[
            "Connect Stripe in Wallet and install a theme, so the new store can open.",
            "Add the commands to each imported product. A rank is usually one line, such as lp user {player} parent add vip.",
            "Install the quickshop plugin next to your old one and run /quickshop test.",
            "Redeem a free voucher with your own name and check the commands ran.",
            "Switch on Show in store, then update the store link in your server's MOTD, Discord and website.",
            "Keep the old store until the new one has taken its first real orders, then remove the old plugin.",
          ]}
        />
        <div className="mt-6">
          <Note>The quickshop plugin only claims orders from your quickshop shop, so it can run next to your old store&apos;s plugin while you switch.</Note>
        </div>
      </Section>

      <Faq title="Migration questions" items={FAQ} />

      <Related
        items={[
          { href: "/compare/tebex", label: "quickshop vs Tebex", text: "Fees, payouts and merchant of record." },
          { href: "/blog/sell-minecraft-ranks-with-automatic-delivery", label: "Rank commands", text: "Rebuild your package commands." },
          { href: "/features/minecraft-plugin", label: "The plugin", text: "Install and configure." },
          { href: "/pricing", label: "Pricing", text: "Free, Pro and Network." },
        ]}
      />

      <Cta title="Bring your store" accent="over today." sub="Free to open. Your old store stays untouched." primary={{ label: "Start for free" }} secondary={{ label: "See pricing", href: "/pricing" }} />
    </MarketingShell>
  );
}
