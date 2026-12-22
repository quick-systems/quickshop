import { faBuildingColumns, faFileInvoice, faRotateLeft, faScaleBalanced } from "@fortawesome/free-solid-svg-icons";

import { CheckoutDemo } from "@/components/marketing/HomeSections";
import { CardGrid, Cta, Faq, Hero, MarketingShell, Note, Related, Section, Steps, Table } from "@/components/marketing/parts";
import { CURRENCY_CODES, CURRENCY_COUNT, FEES_EN } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata } from "@/lib/marketing-seo";

const PAGE = marketingPage("stripe-payments");

export const metadata = marketingMetadata(PAGE);

const METHODS = [
  ["Cards, Apple Pay, Google Pay, Link", "Any", "Apple Pay and Google Pay show where the buyer has them set up."],
  ["BLIK", "PLN", "Buyers in Poland confirm with a code from their banking app."],
  ["Przelewy24", "PLN or EUR", "Online bank payments in Poland."],
  ["iDEAL", "EUR", "Online bank payments in the Netherlands."],
  ["Bancontact", "EUR", "Cards and app payments in Belgium."],
  ["EPS", "EUR", "Online bank payments in Austria."],
  ["SEPA Direct Debit and other bank debits", "Depends on the method", "Takes days to clear; the order is delivered once it has."],
];

const MONEY = [
  { icon: faBuildingColumns, title: "Payouts by Stripe", text: "Stripe pays your balance to your bank on its normal schedule. No payout requests, no waiting on quickshop." },
  { icon: faRotateLeft, title: "Refunds in one click", text: "Refund order returns the full amount from your Stripe account, and quickshop returns its platform fee on it." },
  { icon: faScaleBalanced, title: "Disputes held safely", text: "An undelivered order with an open dispute is held until Stripe closes it, so nothing is handed out while the money is in question." },
  { icon: faFileInvoice, title: "Receipts and invoices", text: "Every paid order gets a receipt email. Switch on Invoices for buyers and Stripe issues an invoice from your own account." },
];

const FAQ = [
  { q: "Does quickshop hold my money?", a: "No. Each payment is a direct charge on your own Stripe account. quickshop never holds a balance, and never sees card details or your Stripe API keys." },
  { q: "What does it cost?", a: `quickshop's platform fee per sale is ${FEES_EN}, taken by Stripe at the moment of the sale. Stripe's own processing fee is separate and depends on the method and the buyer's country. [Pricing](/pricing).` },
  { q: "Can players pay with PayPal or paysafecard?", a: "No. Stripe does not offer PayPal to platforms where every seller takes payments on their own account, and Stripe does not process paysafecard." },
  { q: "Which currencies can my store charge in?", a: `One per shop, from ${CURRENCY_COUNT}: ${CURRENCY_CODES.join(", ")}. If it differs from your payout currency, Stripe converts it.` },
  { q: "Who handles taxes and chargebacks?", a: "You do, as the seller of record, in your own Stripe Dashboard. quickshop does not add tax to your checkouts. The docs explain [disputes](/docs#disputes) and [taxes](/docs#taxes) in general terms." },
  { q: "Can I sign up as a private person?", a: "Stripe lets you sign up as an individual in many countries. Selling regularly can still count as a business where you live, so check the local rules first." },
];

export default function StripePaymentsPage() {
  return (
    <MarketingShell page={PAGE}>
      <Hero
        eyebrow="Stripe payments"
        title="Every payment lands"
        accent="in your own Stripe account."
        sub="Players pay on Stripe Checkout with the methods they know. The charge is created directly on your account, you are the merchant of record, and Stripe pays out to your bank."
        primary={{ label: "Start for free" }}
        secondary={{ label: "Read the Stripe guide", href: "/blog/connect-stripe-to-your-minecraft-store" }}
      />

      <CheckoutDemo lang="en" />

      <Section id="methods" eyebrow="Payment methods" title="The ways your players already pay." sub="Stripe shows each buyer the methods switched on in your account that fit their country, your shop's currency and the amount.">
        <Table caption="Payment methods by shop currency" columns={["Method", "Shop currency", "Good to know"]} rows={METHODS} />
        <div className="mt-6">
          <Note>BLIK, Przelewy24, iDEAL, Bancontact and EPS confirm the payment right away, so delivery is as quick as with a card. Turn on more methods in your Stripe Dashboard under Settings, Payment methods.</Note>
        </div>
      </Section>

      <Section id="connect" band eyebrow="Connect" title="Connected in a few minutes.">
        <Steps
          items={[
            "Open Wallet in the dashboard and click Connect Stripe.",
            "Give Stripe your business and bank details on its own pages.",
            "Back on Wallet the status moves to In review, which usually clears within a day, then Connected.",
            "One Stripe account serves every shop you own.",
          ]}
        />
      </Section>

      <Section id="money" eyebrow="After the sale" title="Payouts, refunds and disputes, all in your Stripe account.">
        <CardGrid items={MONEY} columns="sm:grid-cols-2" />
      </Section>

      <Faq title="Payment questions" items={FAQ} />

      <Related
        items={[
          { href: "/blog/connect-stripe-to-your-minecraft-store", label: "Stripe guide", text: "Fees, payouts and methods in detail." },
          { href: "/pricing", label: "Pricing", text: "Platform fee by plan." },
          { href: "/compare/tebex", label: "quickshop vs Tebex", text: "Own Stripe account or merchant of record." },
          { href: "/features", label: "All features", text: "Everything a store includes." },
        ]}
      />

      <Cta title="Get paid" accent="directly." sub="Free to open. No card needed." primary={{ label: "Start for free" }} secondary={{ label: "Read the docs", href: "/docs#connect-stripe" }} />
    </MarketingShell>
  );
}
