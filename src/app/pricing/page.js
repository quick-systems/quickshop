import { PlanComparison } from "@/components/marketing/HomeSections";
import { Cta, Faq, Hero, MarketingShell, Note, PlanStrip, Related } from "@/components/marketing/parts";
import { FEE, PLANS, planPrices } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata, softwareApplicationLd } from "@/lib/marketing-seo";

const PAGE = marketingPage("pricing");

export const metadata = marketingMetadata(PAGE);

const FAQ = [
  { q: "What is the platform fee?", a: `quickshop's share of each sale: ${FEE.BASIC} on Free, ${FEE.PRO} on Pro and ${FEE.NETWORK} on Network. Stripe takes it at the moment of the sale, so there is nothing to pay later, and refunding an order from quickshop returns it.` },
  { q: "Are Stripe's fees included?", a: "No. Stripe charges its own processing fee on every plan, and you pay it to Stripe from your own Stripe balance. It depends on the payment method and the buyer's country. You are the seller and the money goes straight to your Stripe account; quickshop never holds it." },
  { q: "Which plan fits my server?", a: `Free runs one store with one server and up to ${PLANS.BASIC.limits.activeProductsPerShop} visible products. Pro fits a growing server: up to ${PLANS.PRO.limits.shops} stores, ${PLANS.PRO.limits.serversPerShop} servers and ${PLANS.PRO.limits.activeProductsPerShop} visible products per store, ${PLANS.PRO.limits.teamMembers} team members, variants, scheduled sales and premium themes. Network is for networks with many servers and staff: no plan limits under fair use, ${PLANS.NETWORK.limits.teamMembers} team members with roles, an API and custom CSS.` },
  { q: "Which currency do I pay a plan in?", a: "PLN, EUR or USD. The checkout suggests one from your browser and you can switch it; the subscription and its invoices stay in that currency." },
  { q: "How does billing work?", a: "A paid plan renews every month until you cancel. Cancel any time from your dashboard: the plan stays active until the end of the period you paid for, then the Free fee applies to new sales. Switching between Pro and Network is prorated by Stripe." },
  { q: "What happens when I move to a smaller plan?", a: "Nothing is deleted. Your stores, servers, products and team members keep working; you only cannot add more beyond the smaller plan's limits. Paid extras such as premium themes, a custom domain and custom CSS stop applying, and scheduled sales you already set keep running." },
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
        sub="Every plan sells, delivers and pays out the same way. Paid plans lower the platform fee and add stores, servers, products, team seats and the tools to run sales."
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

      <PlanComparison lang="en" expanded />

      <div className="mx-auto max-w-4xl px-5 sm:px-6">
        <Note>Plan invoices are issued without VAT, under art. 113 ust. 1 of the Polish VAT Act.</Note>
      </div>

      <Faq title="Pricing questions" items={FAQ} />

      <Related
        items={[
          { href: "/features/stripe-payments", label: "Stripe payments", text: "Where the money goes." },
          { href: "/features/custom-domains", label: "Custom domains", text: "Included on Pro and Network." },
          { href: "/blog/how-to-price-minecraft-ranks", label: "Pricing your ranks", text: "Tiers, minimums and fees." },
          { href: "/compare/tebex", label: "quickshop vs Tebex", text: "Fees and payouts compared." },
        ]}
      />

      <Cta title="Open your store" accent="for free." sub="No card needed. Move to Pro or Network when your server needs more." primary={{ label: "Start for free" }} secondary={{ label: "Read the docs", href: "/docs#plans" }} />
    </MarketingShell>
  );
}
