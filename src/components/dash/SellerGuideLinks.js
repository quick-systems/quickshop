import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";
import { Panel, focusRing } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";
import { msg } from "@/lib/msg";

export const SELLER_GUIDE = Object.freeze({
  account: { slug: "healthy-stripe-account", title: msg("Keep your Stripe account healthy"), text: msg("Descriptor, support email, clear products and delivery records.") },
  disputes: { slug: "disputes", title: msg("Answer a dispute"), text: msg("What a chargeback is and the evidence that wins it.") },
  refunds: { slug: "minors-and-refunds", title: msg("Minors and refunds"), text: msg("A refund policy that saves you chargebacks.") },
  fraud: { slug: "fraud", title: msg("Stop fraud"), text: msg("Radar, 3D Secure and the signs of a stolen card.") },
  minecraft: { slug: "minecraft-rules", title: msg("What servers may sell"), text: msg("Mojang's rules: no pay-to-win, and the notice you must show.") },
  taxes: { slug: "taxes", title: msg("Taxes and being the seller"), text: msg("What it means that you are the merchant.") },
});

const DEFAULT_LINKS = ["account", "disputes", "fraud", "taxes"];

export default function SellerGuideLinks({ links = DEFAULT_LINKS, title = msg("Selling safely"), description = msg("Short guides on staying in good standing with Stripe, Mojang and your buyers."), index = 0, className = "" }) {
  const t = useT();
  return (
    <Panel label={t("SELLER GUIDE")} title={t(title)} description={t(description)} className={`qs-rise ${className}`} style={{ "--i": index }}>
      <ul className="mt-6 grid gap-2 sm:grid-cols-2">
        {links.map((key) => {
          const item = SELLER_GUIDE[key];
          return (
            <li key={key}>
              <Link
                href={`/docs#${item.slug}`}
                className={`qs-press group flex h-full items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 transition-colors duration-200 hover:border-purple-500/40 sm:p-4 ${focusRing}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-white">{t(item.title)}</span>
                  <span className="mt-0.5 block text-xs font-medium leading-5 text-white/40">{t(item.text)}</span>
                </span>
                <FontAwesomeIcon icon={faArrowRight} className="shrink-0 text-[10px] text-white/30 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-white motion-reduce:transition-none" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
