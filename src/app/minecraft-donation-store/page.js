import { faBullhorn, faGift, faHandHoldingHeart, faPalette, faReceipt, faStore } from "@fortawesome/free-solid-svg-icons";

import { CardGrid, CheckList, Code, Cta, Faq, Hero, MarketingShell, Note, Related, Section, Table } from "@/components/marketing/parts";
import { FEES_EN, USAGE_GUIDELINES } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata, softwareApplicationLd } from "@/lib/marketing-seo";

const PAGE = marketingPage("donation-store");

export const metadata = marketingMetadata(PAGE);

const ALLOWED = [
  "Cosmetics: hats, pets, particles, chat colours, name tags. Not capes, or anything that looks like one.",
  "Perks that change gameplay without spoiling it for others or giving a competitive advantage.",
  "Access to your server, at one price for everyone, with the same access for everyone who pays.",
  "In-game currency that cannot be cashed out, moved to other servers or exchanged for real money, and does not look like Minecoins.",
  "Donations where the donor gets nothing only they can use. Rewards for the whole server when a goal is met are fine.",
];

const NOT_ALLOWED = [
  "An advantage over other players, often called pay-to-win: stronger weapons, armour or PvP kits, or progress others cannot reach without paying.",
  "Capes, or anything made to look like one.",
  "Anything unsuitable for all ages. The guidelines name gambling as unsuitable, so think carefully before selling paid random rewards such as crate keys.",
  "Access that depends on owning some other product or service.",
  "A store that looks official or connected to Mojang or Microsoft.",
];

const PRODUCTS = [
  { icon: faPalette, title: "Supporter ranks", text: "A tag, a chat colour and a particle trail, granted with lp user {player} parent add supporter. Visible thanks, no advantage." },
  { icon: faHandHoldingHeart, title: "Plain donations", text: "A product with no commands, or one that only thanks the donor in chat. Nothing in it only they can use." },
  { icon: faBullhorn, title: "Server-wide goals", text: "When a goal is met, reward everyone: a weekend event, a shared boost, a new map. Announce it with a broadcast command." },
  { icon: faGift, title: "Giveaways", text: "Vouchers give one unit of a product for free, for events and community prizes. Players redeem them on your store." },
];

const MUST_SHOW = [
  ["A notice that the store is not official", "Every quickshop store footer carries Mojang's notice. Add it to your own website and listings too."],
  ["Who sells and how to reach them", "Set your business details in Stripe and give buyers an email address, not only a Discord or forum link."],
  ["All content and prices up front", "Your store is a public page: players see every product and price before they pay or sign up."],
  ["A payment and purchase history", "Every paid order gets a receipt email, and each order stays on your Orders page with its commands. Stripe can send its own receipts too."],
  ["Who is responsible for player data", "You are, as the seller. Say so on your server's website or rules page."],
];

const FAQ = [
  { q: "Can I sell ranks on a donation store?", a: "Yes, as long as the rank does not give an advantage over other players. Cosmetic perks such as tags, colours, particles and pets are the safe choice. Kits that make a player stronger in PvP are pay-to-win." },
  { q: "Are crate keys allowed?", a: "Mojang's guidelines require content suitable for all ages and name gambling as unsuitable. Paid random rewards are close to that line, so many servers sell keys only for cosmetic crates or give them out for free. Read the guidelines and decide for your server." },
  { q: "Who is the seller of the donations?", a: "You are. Payments are made on your own Stripe account and buyers buy from you, so taxes, refunds and chargebacks are yours. The seller guide in the docs covers [taxes and being the merchant](/docs#taxes)." },
  { q: "What does a donation store cost?", a: `Opening one is free. The platform fee per sale is ${FEES_EN}; Stripe's processing fees are separate. [Compare plans](/pricing).` },
  { q: "Can I accept PayPal or paysafecard?", a: "No. Checkout runs on your Stripe account, and Stripe offers neither to platforms like quickshop. Players can pay with cards, Apple Pay, Google Pay, BLIK, iDEAL and the other methods your Stripe account offers. [Payment methods](/features/stripe-payments)." },
];

export default function MinecraftDonationStorePage() {
  return (
    <MarketingShell page={PAGE} ld={[softwareApplicationLd("en")]}>
      <Hero
        eyebrow="Minecraft donation store"
        title="Take donations for your server"
        accent="within Mojang's rules."
        sub="Players support your server and get cosmetic thanks in return. quickshop gives you the store, the checkout on your own Stripe account and the receipts, and this page sums up what Mojang allows you to sell."
        primary={{ label: "Open a donation store" }}
        secondary={{ label: "Read Mojang's guidelines", href: USAGE_GUIDELINES }}
      />

      <Section id="rules" band eyebrow="The rules" title="What a Minecraft server may sell." sub="A short summary of Mojang's Minecraft Usage Guidelines for servers. Mojang decides what fits them and changes them from time to time, so read the full text before you launch.">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="mb-4 text-lg font-semibold text-emerald-300">You may sell</h3>
            <CheckList items={ALLOWED} />
          </div>
          <div>
            <h3 className="mb-4 text-lg font-semibold text-rose-300">You may not sell</h3>
            <ul className="grid gap-3">
              {NOT_ALLOWED.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[15px] font-medium leading-relaxed text-white/70">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-3 shrink-0 rounded-full bg-rose-400/60" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-8">
          <Note>This is a summary, not legal advice. The source is Mojang&apos;s Minecraft Usage Guidelines at minecraft.net/usage-guidelines, read in December 2026.</Note>
        </div>
      </Section>

      <Section id="products" eyebrow="What to sell" title="Donation-friendly products." sub="Each product carries the console commands that deliver it, and the plugin runs them as soon as the payment clears.">
        <CardGrid items={PRODUCTS} columns="sm:grid-cols-2" />
        <div className="mt-6 max-w-2xl">
          <Code label="A supporter rank with a thank-you broadcast" text={"lp user {player} parent add supporter\nbroadcast &d{player} &7supports the server. Thank you!"} />
        </div>
      </Section>

      <Section id="show" band eyebrow="What you must show" title="The guidelines ask for five things. Most are already there.">
        <Table caption="What the guidelines require and how a quickshop store covers it" columns={["Requirement", "On quickshop"]} rows={MUST_SHOW} />
      </Section>

      <Section id="store" eyebrow="The store" title="Everything else a donation store needs.">
        <CardGrid
          columns="sm:grid-cols-3"
          items={[
            { icon: faStore, title: "A store that looks like your server", text: "Live themes, your logo, colours and a message of the day.", href: "/features", linkLabel: "All features" },
            { icon: faReceipt, title: "Paid to your own Stripe", text: "Direct charges on your account, payouts by Stripe to your bank.", href: "/features/stripe-payments", linkLabel: "Stripe payments" },
            { icon: faGift, title: "Delivered in game", text: "One plugin for Spigot, Paper, Folia and Velocity.", href: "/features/minecraft-plugin", linkLabel: "The plugin" },
          ]}
        />
      </Section>

      <Faq title="Donation store questions" items={FAQ} />

      <Related
        items={[
          { href: "/minecraft-server-store", label: "Minecraft server store", text: "The full store, from ranks to keys." },
          { href: "/blog/how-to-price-minecraft-ranks", label: "Pricing ranks", text: "Tiers, minimums and fees." },
          { href: "/blog/sell-minecraft-ranks-with-automatic-delivery", label: "Selling ranks", text: "The commands behind a rank." },
          { href: "/pricing", label: "Pricing", text: "Free, Pro and Network." },
        ]}
      />

      <Cta title="Let your players" accent="support the server." sub="Free to open. No card needed." primary={{ label: "Start for free" }} secondary={{ label: "Read the seller guide", href: "/docs#minecraft-rules" }} />
    </MarketingShell>
  );
}
