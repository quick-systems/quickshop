import {
  faChartLine,
  faCreditCard,
  faFileImport,
  faFileInvoice,
  faGlobe,
  faLanguage,
  faNetworkWired,
  faPalette,
  faPlug,
  faTicket,
  faUsers,
  faBullhorn,
  faLayerGroup,
  faCalendarCheck,
} from "@fortawesome/free-solid-svg-icons";

import { CardGrid, Cta, Hero, MarketingShell, Related, Section } from "@/components/marketing/parts";
import StoreDemo from "@/components/marketing/StoreDemo";
import { CURRENCY_COUNT, FEES_EN, LANGUAGE_COUNT, PLANS, THEMES } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata, softwareApplicationLd } from "@/lib/marketing-seo";

const PAGE = marketingPage("features");

export const metadata = marketingMetadata(PAGE);

const CORE = [
  {
    icon: faCreditCard,
    title: "Stripe payments, paid to you",
    text: "Checkout runs on your own Stripe account: cards, Apple Pay, Google Pay, BLIK, iDEAL and more. Stripe pays out to your bank.",
    href: "/features/stripe-payments",
    linkLabel: "Stripe payments",
  },
  {
    icon: faPlug,
    title: "One delivery plugin",
    text: "Spigot and Paper 1.8.8+, Folia 1.20.1+ and Velocity in one jar. Each paid order is claimed once and runs within seconds.",
    href: "/features/minecraft-plugin",
    linkLabel: "The plugin",
  },
  {
    icon: faGlobe,
    title: "Your own domain",
    text: "Open the store on shop.yourserver.net with HTTPS issued for you. On Pro and Network.",
    href: "/features/custom-domains",
    linkLabel: "Custom domains",
  },
];

const MORE = [
  { icon: faPalette, title: `${THEMES} live themes`, text: "Try each one on a working store before you install it, then change colours, cards, buttons and the hero on the Look page. Or [design your own](/docs#theme-editor)." },
  { icon: faLanguage, title: `${LANGUAGE_COUNT} languages, ${CURRENCY_COUNT} currencies`, text: "The store, cart, messages and Stripe checkout speak your shop's language and charge in its currency." },
  { icon: faNetworkWired, title: "Server modes for networks", text: `Route every product to the backend that should run it, on BungeeCord, Waterfall or Velocity: ${PLANS.PRO.limits.serversPerShop} servers per store on Pro, no plan limit on Network. [How it works](/blog/sell-on-a-bungeecord-or-velocity-network).` },
  { icon: faTicket, title: "Promo codes and vouchers", text: "Percentage codes with a usage limit and an end date on every plan, and single-use vouchers that give a product for free. Pro adds fixed amounts, start dates, minimum carts and per-player limits." },
  { icon: faLayerGroup, title: "Variants, bundles and stock", text: "Sell one rank in 30, 90 and 365-day options, bundle products together and stop at the stock you set. On Pro and Network." },
  { icon: faCalendarCheck, title: "Scheduled sales", text: "Set a weekend sale or a product launch once and it starts and ends on its own. On Pro and Network." },
  { icon: faFileImport, title: "Import from Tebex or CraftingStore", text: "Copy your packages in a few minutes, then add their commands. [Moving your store](/migrate)." },
  { icon: faUsers, title: "Team access", text: `Invite staff by email or Discord username, without sharing your login: ${PLANS.PRO.limits.teamMembers} people per store on Pro, ${PLANS.NETWORK.limits.teamMembers} with roles on Network.` },
  { icon: faBullhorn, title: "Message of the day", text: "News and links at the top of your store, and a live player count with a Copy IP button." },
  { icon: faChartLine, title: "Sales charts and reports", text: `Revenue and orders over ${PLANS.BASIC.analyticsDays} days on Free, ${PLANS.PRO.analyticsDays} on Pro and ${PLANS.NETWORK.analyticsDays} on Network, compared with the period before. Pro adds reports, CSV exports and a store backup.` },
  { icon: faFileInvoice, title: "Receipts and invoices", text: "A receipt email for every paid order, and optional Stripe invoices from your own account." },
];

export default function FeaturesPage() {
  return (
    <MarketingShell page={PAGE} ld={[softwareApplicationLd("en")]}>
      <Hero
        eyebrow="Features"
        title="Everything your server store needs,"
        accent="from the first sale."
        sub={`Products, checkout, the plugin, discount codes and vouchers work on every plan. Pro and Network add stores, servers, team seats, variants, scheduled sales and premium themes, and lower the platform fee (${FEES_EN}).`}
        primary={{ label: "Start for free" }}
        secondary={{ label: "Compare plans", href: "/pricing" }}
      />

      <Section id="core" eyebrow="The essentials" title="Paid to you, delivered in game, on your domain.">
        <CardGrid items={CORE} />
      </Section>

      <Section id="demo" band eyebrow="Live demo" title="A real store, not a screenshot." sub="This is the quickshop storefront with a demo catalog. Open it full screen and click through.">
        <StoreDemo lang="en" />
      </Section>

      <Section id="more" eyebrow="And the rest" title="The details that save you time.">
        <CardGrid items={MORE} />
      </Section>

      <Related
        title="Guides"
        items={[
          { href: "/blog/how-to-create-a-minecraft-server-store", label: "Create a server store", text: "Six steps from sign-up to first sale." },
          { href: "/blog/sell-minecraft-ranks-with-automatic-delivery", label: "Sell ranks", text: "Commands, temporary ranks, offline buyers." },
          { href: "/blog/connect-stripe-to-your-minecraft-store", label: "Connect Stripe", text: "Payouts, fees and payment methods." },
          { href: "/blog", label: "All guides", text: "Every guide for server stores." },
        ]}
      />

      <Cta title="See it on" accent="your own server." sub="Free to open. No card needed." primary={{ label: "Start for free" }} secondary={{ label: "Read the docs", href: "/docs" }} />
    </MarketingShell>
  );
}
