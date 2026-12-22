import { CheckList, Cta, Hero, MarketingShell, Note, Related, Section, Table } from "@/components/marketing/parts";
import { FEE, PLANS, planPrices } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata } from "@/lib/marketing-seo";

const PAGE = marketingPage("compare-tebex");

export const metadata = marketingMetadata(PAGE);

// Tebex facts come only from Tebex's own pages, read on this date. Update the date and every
// row together when you check them again.
const CHECKED = "22 December 2026";
const TEBEX_PRICING = "https://www.tebex.io/pricing";
const TEBEX_FEE_DOC = "https://docs.tebex.io/creators/pricing-and-plans/tebex-platform-fee";
const TEBEX_PAYOUTS = "https://docs.tebex.io/creators/tebex-checkout/fund-withdrawals-and-transfers";

const ROWS = [
  [
    "Who is the merchant",
    "You are. Each payment is a direct charge on your own Stripe account.",
    `Tebex is the merchant of record and takes responsibility for payments, taxes, compliance and disputes. [Source](${TEBEX_PRICING})`,
  ],
  [
    "Platform fee per sale",
    `${FEE.BASIC} on Free, ${FEE.PRO} on Pro, ${FEE.NETWORK} on Network. Stripe's processing fees are separate.`,
    `A flat 5% on all transactions, on both Starter and Plus. [Source](${TEBEX_PRICING})`,
  ],
  [
    "Monthly price",
    `Free; Pro ${planPrices("PRO")}; Network ${planPrices("NETWORK")}. Paid plans renew monthly until cancelled.`,
    `Starter free; Plus £12.49 a month. [Source](${TEBEX_PRICING})`,
  ],
  [
    "Getting paid",
    "Stripe pays your balance to your bank on its normal schedule. No payout requests.",
    `Payments settle after 14 days by default, then you withdraw to PayPal, a bank transfer or a wire. [Source](${TEBEX_PAYOUTS})`,
  ],
  [
    "Payment methods",
    "The methods your Stripe account offers: cards, Apple Pay, Google Pay, BLIK, Przelewy24, iDEAL, Bancontact, EPS and others. No PayPal or paysafecard.",
    `Over 120 payment methods. [Source](${TEBEX_FEE_DOC})`,
  ],
  [
    "Custom domain",
    `On Pro and Network${PLANS.BASIC.customDomain ? " and Free" : ""}, with HTTPS issued for you.`,
    `On Plus, with a free SSL certificate. [Source](${TEBEX_PRICING})`,
  ],
  [
    "Taxes and chargebacks",
    "Yours to handle, in your own Stripe Dashboard. quickshop does not add tax to checkouts.",
    `Handled by Tebex as the merchant of record. [Source](${TEBEX_PRICING})`,
  ],
  ["Moving between them", "quickshop imports Tebex packages with your Public token. Commands are added by hand.", "Not covered here."],
];

export default function CompareTebexPage() {
  return (
    <MarketingShell page={PAGE}>
      <Hero
        eyebrow="Comparison"
        title="quickshop and Tebex:"
        accent="two different models."
        sub="Both sell ranks and items for Minecraft servers and deliver them with a plugin. The real difference is who the merchant is, and that decides fees, payouts and who handles taxes. Here are the facts, with sources."
        primary={{ label: "Start for free" }}
        secondary={{ label: "Move from Tebex", href: "/migrate" }}
      />

      <Section id="facts" band eyebrow="Side by side" title="The facts that differ." sub={`Tebex facts are taken from Tebex's own pages and were checked on ${CHECKED}. They can change; follow each source for the current terms.`}>
        <Table caption={`quickshop and Tebex compared, checked ${CHECKED}`} columns={["", "quickshop", "Tebex"]} rows={ROWS} />
      </Section>

      <Section id="choose" eyebrow="Which fits" title="Pick by the model you want, not the logo.">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="qs-card rounded-2xl p-6">
            <h3 className="text-lg font-semibold text-white">Tebex may suit you if</h3>
            <div className="mt-4">
              <CheckList
                items={[
                  "you want a merchant of record to handle sales tax, compliance and disputes for you,",
                  "your players rely on a method quickshop does not offer, such as PayPal or paysafecard (check Tebex's current list),",
                  "you sell subscriptions, which quickshop does not sell.",
                ]}
              />
            </div>
          </div>
          <div className="qs-card rounded-2xl p-6">
            <h3 className="text-lg font-semibold text-white">quickshop may suit you if</h3>
            <div className="mt-4">
              <CheckList
                items={[
                  "you want each payment in your own Stripe account and payouts on Stripe's schedule,",
                  `you want a lower platform fee as you grow, down to ${FEE.NETWORK} on Network,`,
                  "you are ready to handle taxes, refunds and chargebacks as the seller.",
                ]}
              />
            </div>
          </div>
        </div>
        <div className="mt-8">
          <Note>quickshop is not affiliated with Tebex. This page compares published terms only; it does not rate either service.</Note>
        </div>
      </Section>

      <Related
        items={[
          { href: "/migrate", label: "Move from Tebex", text: "Import packages in minutes." },
          { href: "/features/stripe-payments", label: "Stripe payments", text: "How direct charges work." },
          { href: "/pricing", label: "Pricing", text: "Fees and features by plan." },
          { href: "/docs#taxes", label: "Taxes and being the merchant", text: "What being the seller means." },
        ]}
      />

      <Cta title="Try quickshop" accent="for free." sub="Import your Tebex packages and compare for yourself." primary={{ label: "Start for free" }} secondary={{ label: "Move from Tebex", href: "/migrate" }} />
    </MarketingShell>
  );
}
