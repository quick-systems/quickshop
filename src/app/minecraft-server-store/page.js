import { faCoins, faCrown, faKey, faNetworkWired, faShieldHalved, faHandFist } from "@fortawesome/free-solid-svg-icons";

import { CheckoutDemo, PluginDemo } from "@/components/marketing/HomeSections";
import { CardGrid, CheckList, Code, Cta, Faq, Hero, MarketingShell, Related, Section, Steps } from "@/components/marketing/parts";
import StoreDemo from "@/components/marketing/StoreDemo";
import { CURRENCY_COUNT, FEES_EN, LANGUAGE_COUNT, PLANS, SHOP_LIMIT, THEMES } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata, softwareApplicationLd } from "@/lib/marketing-seo";

const PAGE = marketingPage("server-store");

export const metadata = marketingMetadata(PAGE);

const SELL = [
  { icon: faCrown, title: "Ranks", text: "Permanent or for 30 days, granted with one LuckPerms command the moment the payment clears. [How to sell ranks](/blog/sell-minecraft-ranks-with-automatic-delivery)." },
  { icon: faKey, title: "Crate keys and kits", text: "Any console command works: ExcellentCrates keys, EssentialsX kits, vanilla give. Sell up to 64 in one order, or set a limit." },
  { icon: faCoins, title: "In-game currency", text: "eco give {player} 1000 and the coins arrive. Mojang allows it when the currency cannot be cashed out or moved to other servers." },
];

const SERVERS = [
  { icon: faShieldHalved, title: "Survival and SMP", text: "Cosmetic ranks, chat colours, extra homes. A single server needs no setup beyond the plugin: every order runs there." },
  { icon: faNetworkWired, title: "SkyBlock, Prison and BedWars networks", text: "Give each backend a server mode and every product runs only where it belongs. [Selling on a network](/blog/sell-on-a-bungeecord-or-velocity-network)." },
  { icon: faHandFist, title: "Factions and PvP", text: "Sell what does not decide fights: cosmetics, tags, particles. Mojang does not allow pay-to-win. [What a store may sell](/minecraft-donation-store)." },
];

const FAQ = [
  { q: "Is quickshop free?", a: `Opening a store is free and needs no card. quickshop takes a platform fee per sale: ${FEES_EN}. Stripe's processing fees are separate. See [pricing](/pricing).` },
  { q: "Do I need my own Stripe account?", a: "Yes. Payments are created directly on your Stripe account and Stripe pays out to your bank, so quickshop never holds your money. Connecting takes a few minutes in Wallet. [More on Stripe payments](/features/stripe-payments)." },
  { q: "Which servers does the plugin support?", a: "Minecraft Java Edition: Spigot and Paper 1.8.8 and newer, Folia 1.20.1 and newer, and BungeeCord, Waterfall or Velocity networks. One jar covers all of them. Bedrock usernames are not accepted. [The plugin](/features/minecraft-plugin)." },
  { q: "Can I bring my products from Tebex or CraftingStore?", a: "Yes. The importer copies your packages with their names, prices, descriptions and images as hidden products; you add the commands and switch them on. [Moving your store](/migrate)." },
  { q: "Can the store run on my own domain?", a: "On the Pro and Network plans, yes, for example shop.yourserver.net, with HTTPS set up for you. [Custom domains](/features/custom-domains)." },
  { q: "Which languages and currencies can players use?", a: `A store speaks one of ${LANGUAGE_COUNT} languages and charges in one of ${CURRENCY_COUNT} currencies, both set per shop. Players pay with cards, Apple Pay, Google Pay and local methods such as BLIK and iDEAL where they fit.` },
  { q: "How many stores can I run?", a: `${SHOP_LIMIT} on Free, up to ${PLANS.PRO.limits.shops} on Pro and no plan limit on Network, under fair use. One store per server or network is the usual setup.` },
];

export default function MinecraftServerStorePage() {
  return (
    <MarketingShell page={PAGE} ld={[softwareApplicationLd("en")]}>
      <Hero
        eyebrow="Minecraft server store"
        title="A store for your Minecraft server,"
        accent="paid to your own Stripe."
        sub="Players buy ranks, keys and items on a store that looks like your server. The money lands in your own Stripe account and one plugin delivers each purchase in game within seconds."
        primary={{ label: "Start for free" }}
        secondary={{ label: "See pricing", href: "/pricing" }}
      >
        <div className="mt-12 sm:mt-16">
          <StoreDemo lang="en" />
        </div>
      </Hero>

      <Section id="sell" eyebrow="What you can sell" title="Anything a console command can hand out." sub="Each product carries the commands that deliver it. {player} becomes the buyer's name.">
        <CardGrid items={SELL} />
        <div className="mt-6 max-w-2xl">
          <Code label="A rank and a thank-you message" text={"lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!"} />
        </div>
      </Section>

      <CheckoutDemo lang="en" />

      <Section id="launch" eyebrow="Launch" title="From sign-up to first sale." sub="The order that avoids dead ends. The full walkthrough is in the guide.">
        <div className="grid gap-10 lg:grid-cols-2">
          <Steps
            items={[
              "Create a shop: a name, a currency and a language, with a live preview.",
              "Connect Stripe in Wallet. Payments go straight to your account.",
              `Install one of ${THEMES} themes, then tune colours and layout on the Look page.`,
              "Add products with their commands, or import them from Tebex or CraftingStore.",
              "Drop the plugin into plugins, paste the shop ID and API key, run /quickshop test.",
              "Redeem a free voucher with your own name and watch the commands run.",
            ]}
          />
          <div className="flex flex-col gap-4">
            <CheckList
              items={[
                "No monthly fee to start: Free sells, delivers and pays out like every other plan.",
                "You are the merchant: refunds, disputes and payouts live in your own Stripe Dashboard.",
                "Promo codes, vouchers for giveaways and a message of the day on every plan, team access from Pro.",
                "Sales charts and a receipt email for every paid order.",
                "[How to create a Minecraft server store, step by step](/blog/how-to-create-a-minecraft-server-store).",
              ]}
            />
          </div>
        </div>
      </Section>

      <PluginDemo lang="en" />

      <Section id="servers" band eyebrow="Any server" title="Built for single servers and whole networks.">
        <CardGrid items={SERVERS} />
      </Section>

      <Faq title="Questions server owners ask" items={FAQ} />

      <Related
        items={[
          { href: "/features", label: "All features", text: "Themes, checkout, plugin, domains and more." },
          { href: "/pricing", label: "Pricing", text: "Free, Pro and Network compared." },
          { href: "/minecraft-donation-store", label: "Donation store", text: "What Mojang allows a server to sell." },
          { href: "/blog", label: "Guides", text: "Step-by-step guides for server stores." },
        ]}
      />

      <Cta title="Your store could be" accent="live tonight." sub="Free to open. No card needed." primary={{ label: "Start for free" }} secondary={{ label: "Read the docs", href: "/docs" }} />
    </MarketingShell>
  );
}
