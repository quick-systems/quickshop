import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";

import { ghostCta, primaryCta } from "@/components/home/parts";

/** The closing call: one line and two buttons on a raised panel. */
export default function FinalCta({ t }) {
  return (
    <section aria-labelledby="cta-title" className="relative px-3 pb-16 pt-4 sm:px-6 sm:pb-24">
      <div className="qs-cta-band relative mx-auto max-w-[69rem] overflow-hidden rounded-[28px] px-6 py-16 text-center sm:py-20" data-reveal="up">
        <h2 id="cta-title" className="qs-seq relative text-balance text-[2.3rem] font-semibold leading-[1.02] tracking-[-0.045em] text-white sm:text-6xl lg:text-[4.2rem]">
          {t.title[0]}
          <br />
          <span className="qs-sheen">{t.title[1]}</span>
        </h2>
        <p className="qs-seq relative mt-5 text-base font-medium text-white/55 sm:text-lg" style={{ "--k": 1 }}>{t.sub}</p>
        <div className="qs-seq relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row" style={{ "--k": 2 }}>
          <Link href="/app/new" className={`${primaryCta} w-full sm:w-auto`}>
            {t.primary}
            <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
          </Link>
          <Link href="/docs" className={`${ghostCta} w-full sm:w-auto`}>
            {t.secondary}
          </Link>
        </div>
      </div>
    </section>
  );
}
