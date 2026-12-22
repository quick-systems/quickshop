import { PricingCalculator } from "@/components/marketing/HomeSections";
import { Cta, Faq, Hero, MarketingShell, Note, PlanStrip, Related, Section, Table } from "@/components/marketing/parts";
import { FEE, PLANS, planPrices } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata, softwareApplicationLd } from "@/lib/marketing-seo";

const PAGE = marketingPage("pricing");

export const metadata = marketingMetadata(PAGE);

const shops = (id) => (PLANS[id].maxShops == null ? "Unlimited" : `Up to ${PLANS[id].maxShops}`);
const yes = (value) => (value ? "Yes" : "No");

const ROWS = [
  ["Price per month", "Free", planPrices("PRO"), planPrices("NETWORK")],
  ["Platform fee per sale", FEE.BASIC, FEE.PRO, PLANS.NETWORK.feePercent === 0 ? "None" : FEE.NETWORK],
  ["Shops you own", shops("BASIC"), shops("PRO"), shops("NETWORK")],
  ["Sales charts", `${PLANS.BASIC.analyticsDays} days`, `${PLANS.PRO.analyticsDays} days`, `${PLANS.NETWORK.analyticsDays} days`],
  ["Premium themes", yes(PLANS.BASIC.proThemes), yes(PLANS.PRO.proThemes), yes(PLANS.NETWORK.proThemes)],
  ["Custom domain", yes(PLANS.BASIC.customDomain), yes(PLANS.PRO.customDomain), yes(PLANS.NETWORK.customDomain)],
  ["Priority support", yes(PLANS.BASIC.prioritySupport), yes(PLANS.PRO.prioritySupport), yes(PLANS.NETWORK.prioritySupport)],
  ["Products, checkout, plugin, server modes, promo codes, vouchers, teams", "Yes", "Yes", "Yes"],
];

const FAQ = [
  { q: "What is the platform fee?", a: `quickshop's share of each sale: ${FEE.BASIC} on Free, ${FEE.PRO} on Pro and ${FEE.NETWORK} on Network. Stripe takes it at the moment of the sale, so there is nothing to pay later, and refunding an order from quickshop returns it.` },
  { q: "Are Stripe's fees included?", a: "No. Stripe charges its own processing fee on every plan, taken from your Stripe balance. It depends on the payment method and the buyer's country." },
  { q: "When does Pro or Network pay off?", a: "Move the slider above to your monthly sales: the calculator adds each plan's price and fee and marks the lowest. At low sales Free is cheapest; as sales grow, a lower fee outweighs the monthly price." },
  { q: "Which currency do I pay a plan in?", a: "PLN, EUR or USD. The checkout suggests one from your browser and you can switch it; the subscription and its invoices stay in that currency." },
  { q: "Can I switch or cancel?", a: "Any time. Switching between Pro and Network is prorated by Stripe. Cancelling keeps the plan until the end of the period you paid for, then the Free fee applies to new sales." },
  { q: "Does one plan cover quickpay too?", a: "Yes. quickshop and quickpay share one account, so one plan covers both." },
  { q: "Do I get invoices?", a: "Every Pro or Network payment gets an invoice, and each month you get one document listing the platform fees you paid. Both are under Invoices on your Account page." },
];

export default function PricingPage() {
  return (
    <MarketingShell page={PAGE} ld={[softwareApplicationLd("en")]}>
      <Hero
        eyebrow="Pricing"
        title="Pricing for"
        accent="Minecraft server stores."
        sub="Every plan sells, delivers and pays out the same way. Plans lower the platform fee and add shops, longer sales charts, premium themes and custom domains."
        primary={{ label: "Start for free" }}
        secondary={{ label: "All features", href: "/features" }}
      >
        <PlanStrip
          label="Plans at a glance"
          plans={[
            { name: "Free", price: "Free", fee: `${FEE.BASIC} per sale` },
            { name: "Pro", price: `${planPrices("PRO")} / month`, fee: `${FEE.PRO} per sale` },
            { name: "Network", price: `${planPrices("NETWORK")} / month`, fee: PLANS.NETWORK.feePercent === 0 ? "No platform fee" : `${FEE.NETWORK} per sale` },
          ]}
        />
      </Hero>

      <PricingCalculator lang="en" />

      <Section id="compare" eyebrow="Compare" title="Free, Pro and Network side by side.">
        <Table caption="Plans compared" columns={["", "Free", "Pro", "Network"]} rows={ROWS} />
        <div className="mt-6">
          <Note>Plan invoices are issued without VAT, under art. 113 ust. 1 of the Polish VAT Act.</Note>
        </div>
      </Section>

      <Faq title="Pricing questions" items={FAQ} />

      <Related
        items={[
          { href: "/features/stripe-payments", label: "Stripe payments", text: "Where the money goes." },
          { href: "/features/custom-domains", label: "Custom domains", text: "Included on Pro and Network." },
          { href: "/blog/how-to-price-minecraft-ranks", label: "Pricing your ranks", text: "Tiers, minimums and fees." },
          { href: "/compare/tebex", label: "quickshop vs Tebex", text: "Fees and payouts compared." },
        ]}
      />

      <Cta title="Open your store" accent="for free." sub="No card needed. Upgrade when a lower fee helps." primary={{ label: "Start for free" }} secondary={{ label: "Read the docs", href: "/docs#plans" }} />
    </MarketingShell>
  );
}
