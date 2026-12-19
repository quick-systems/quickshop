import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDiscord, faStripe } from "@fortawesome/free-brands-svg-icons";
import { faArrowUpRightFromSquare, faFileInvoice, faLayerGroup } from "@fortawesome/free-solid-svg-icons";

import { SectionHead } from "@/components/home/parts";
import { focusRing } from "@/components/dash/ui";
import { LOCALES } from "@/lib/locales";

const QUICKPAY_URL = (process.env.NEXT_PUBLIC_QUICKPAY_URL || "https://quickpay.kotelek.dev").replace(/\/$/, "");

const SHARED = [
  { icon: faDiscord, title: "One sign-in", text: "The same Discord account opens both dashboards." },
  { icon: faLayerGroup, title: "One plan", text: "Free, Pro or Network applies to both apps at once." },
  { icon: faStripe, title: "One Stripe account", text: "Both apps charge on the Stripe account you connect once." },
  { icon: faFileInvoice, title: "One fee statement", text: "Each month, platform fees from both apps on one document." },
];

function Product({ name, accent, logo, title, points, href, current }) {
  return (
    <article className={`qs-panel qs-card-hover flex h-full flex-col p-6 sm:p-8 ${current ? "qs-ring border-transparent" : ""}`} data-spotlight>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-3">
          <Image src={logo} width={36} height={36} alt="" className="rounded-lg" />
          <span className="font-mono text-sm font-bold tracking-[0.16em] text-white">
            quick<span style={{ color: accent }}>{name}</span>
          </span>
        </span>
        {current ? (
          <span className="rounded-full border border-purple-400/40 bg-purple-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-purple-200">You are here</span>
        ) : (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-white/55 transition-colors hover:bg-white/5 hover:text-white ${focusRing}`}
          >
            Visit <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-[10px]" aria-hidden="true" />
          </a>
        )}
      </div>
      <h3 className="mt-6 text-xl font-semibold tracking-[-0.02em] text-white">{title}</h3>
      <ul className="mt-4 flex flex-col gap-2.5">
        {points.map((point) => (
          <li key={point} className="flex gap-3 text-[15px] font-medium leading-relaxed text-white/55">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-[1px]" style={{ background: accent }} aria-hidden="true" />
            {point}
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function Ecosystem() {
  return (
    <section id="quick-systems" aria-labelledby="ecosystem-title" className="relative scroll-mt-24 px-5 py-24 sm:px-6 sm:py-28">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHead
          id="ecosystem-title"
          eyebrow="Part of Quick Systems"
          title="One account. Two ways to sell."
          lead="quickshop shares its payments foundation with quickpay. The same sign-in, plan and Stripe account work across both, so your Minecraft store and your Discord server can sell side by side."
        />

        <div className="relative mt-16 grid gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-stretch">
          <div className="h-full" data-reveal="left">
            <Product
              current
              name="shop"
              accent="#c084fc"
              logo="/logo.png"
              title="Webstores for Minecraft servers"
              points={[
                "A themed store for ranks, keys and cosmetics",
                "One plugin delivers every order on your server",
                `${LOCALES.length} store languages, Stripe checkout included`,
              ]}
            />
          </div>

          <div className="relative flex items-center justify-center py-2 lg:w-56 lg:py-0" data-reveal="scale">
            <div aria-hidden="true" className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-purple-500/50 to-transparent lg:inset-x-0 lg:inset-y-auto lg:top-1/2 lg:left-0 lg:h-px lg:w-full lg:translate-x-0 lg:bg-gradient-to-r">
              <span className="qs-run hidden h-1.5 w-8 rounded-full bg-gradient-to-r from-transparent via-purple-200 to-transparent lg:block" style={{ "--dur": "3.6s" }} />
            </div>
            <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-purple-400/40 bg-[#120a1c] shadow-[0_0_60px_-10px_rgba(168,85,247,0.8)]">
              <span className="font-mono text-[10px] font-bold uppercase leading-tight tracking-[0.14em] text-purple-200 text-center">
                Quick
                <br />
                Systems
              </span>
            </div>
          </div>

          <div className="h-full" data-reveal="right">
            <Product
              name="pay"
              accent="#b66dff"
              logo="/brand/quickpay.webp"
              href={QUICKPAY_URL}
              title="Payments for Discord servers and websites"
              points={[
                "Sell Discord roles with /buy, one-off or as a subscription",
                "Checkout buttons for your own website",
                "Product pages you share with a link or a QR code",
              ]}
            />
          </div>
        </div>

        <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" data-reveal-stagger>
          {SHARED.map((item) => (
            <li key={item.title} className="qs-panel flex items-start gap-3.5 p-5">
              <span className="qs-slot qs-slot-accent h-9 w-9 text-sm" aria-hidden="true">
                <FontAwesomeIcon icon={item.icon} />
              </span>
              <span>
                <span className="block text-sm font-semibold text-white">{item.title}</span>
                <span className="mt-1 block text-[13px] font-medium leading-relaxed text-white/45">{item.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
