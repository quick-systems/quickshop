import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import { faArrowUpRightFromSquare, faBuildingColumns, faCheck } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { SectionHead } from "@/components/home/parts";

const QUICKPAY_URL = (process.env.NEXT_PUBLIC_QUICKPAY_URL || "https://quickpay.kotelek.dev").replace(/\/$/, "");

function App({ logo, name, text, children, tone }) {
  return (
    <div className={`qs-qp-app relative flex items-center gap-3.5 rounded-2xl p-4 ${tone === "shop" ? "qs-qp-shop" : ""}`}>
      <Image src={logo} width={44} height={44} alt="" className="shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold text-white">{name}</p>
        <p className="truncate text-[13px] font-medium text-white/45">{text}</p>
      </div>
      {children}
    </div>
  );
}

export default function Quickpay({ t }) {
  return (
    <section id="quickpay" aria-labelledby="quickpay-title" className="relative scroll-mt-16 overflow-hidden py-28 sm:py-36">
      <SectionHead id="quickpay-title" eyebrow={t.eyebrow} title={t.title} sub={t.sub} />
      <div className="relative mx-auto mt-14 max-w-4xl px-4 sm:mt-20 sm:px-6" data-reveal="up">
        <div className="grid gap-3 sm:grid-cols-2">
          <App logo="/logo.png" name={t.shop.name} text={t.shop.text} tone="shop">
            <span className="hidden shrink-0 rounded-full bg-purple-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-purple-200 ring-1 ring-purple-400/30 sm:inline">{t.shop.here}</span>
          </App>
          <App logo="/brand/quickpay.webp" name={t.pay.name} text={t.pay.text}>
            <a
              href={QUICKPAY_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.pay.visit}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-white/60 transition-colors hover:bg-white/10 hover:text-white ${focusRing}`}
            >
              <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />
            </a>
          </App>
        </div>

        <span className="mx-auto block h-10 w-px bg-gradient-to-b from-white/10 to-[#635bff]/60 sm:hidden" aria-hidden="true" />
        <svg className="qs-qp-wires mx-auto hidden h-20 w-full max-w-[34rem] sm:block" viewBox="0 0 400 80" fill="none" preserveAspectRatio="none" aria-hidden="true">
          <path d="M100 0 C100 45, 200 35, 200 80" className="qs-qp-wire" />
          <path d="M300 0 C300 45, 200 35, 200 80" className="qs-qp-wire" />
          <path d="M100 0 C100 45, 200 35, 200 80" className="qs-qp-pulse" />
          <path d="M300 0 C300 45, 200 35, 200 80" className="qs-qp-pulse" style={{ animationDelay: "1.1s" }} />
        </svg>

        <div className="qs-qp-layer mx-auto flex max-w-md items-center justify-center gap-3 rounded-2xl px-5 py-4">
          <FontAwesomeIcon icon={faStripe} className="text-3xl text-[#a5a0ff]" aria-hidden="true" />
          <span className="text-[15px] font-semibold text-white">{t.layer}</span>
        </div>
        <span className="mx-auto block h-10 w-px bg-gradient-to-b from-[#635bff]/60 to-white/10" aria-hidden="true" />
        <div className="mx-auto flex w-fit items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-semibold text-white/70">
          <FontAwesomeIcon icon={faBuildingColumns} className="text-xs text-emerald-300" aria-hidden="true" />
          {t.bank}
        </div>

        <ul className="mx-auto mt-12 flex max-w-3xl flex-wrap justify-center gap-2">
          {t.shared.map((item) => (
            <li key={item} className="inline-flex items-center gap-2 rounded-full bg-white/[0.04] px-3.5 py-2 text-[13px] font-semibold text-white/70 ring-1 ring-white/[0.08]">
              <FontAwesomeIcon icon={faCheck} className="text-[10px] text-purple-300" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
