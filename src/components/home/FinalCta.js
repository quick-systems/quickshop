import Image from "next/image";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";

import { ghostCta, primaryCta } from "@/components/home/parts";

const COLUMNS = 5;

/** The closing call: a slowly moving wall of real storefronts behind one line. */
export default function FinalCta({ themes, t }) {
  const shots = themes.flatMap((theme) => [theme.shots.hero, theme.shots.catalog].filter(Boolean).map((shot) => ({ id: `${theme.id}-${shot.url}`, url: shot.url })));
  const columns = Array.from({ length: COLUMNS }, (_, column) => shots.filter((_, index) => index % COLUMNS === column).slice(0, 4));

  return (
    <section aria-labelledby="cta-title" className="qs-wall-host relative overflow-hidden py-36 sm:py-48">
      <div className="qs-wall pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="qs-wall-plane">
          {columns.map((column, index) => (
            <div key={index} className="qs-wall-col" style={{ "--dur": `${44 + index * 6}s`, "--dir": index % 2 ? "reverse" : "normal" }}>
              {[...column, ...column].map((shot, shotIndex) => (
                <div key={`${shot.id}-${shotIndex}`} className="relative aspect-[16/10] w-full overflow-hidden rounded-xl ring-1 ring-white/10">
                  <Image src={shot.url} alt="" fill sizes="22vw" className="object-cover object-top" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="qs-wall-fade pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative mx-auto max-w-3xl px-5 text-center sm:px-6" data-reveal="blur">
        <h2 id="cta-title" className="text-balance text-[2.6rem] font-semibold leading-[1.0] tracking-[-0.05em] text-white sm:text-7xl lg:text-[5.2rem]">
          {t.title[0]}
          <br />
          <span className="qs-sheen">{t.title[1]}</span>
        </h2>
        <p className="mt-6 text-lg font-medium text-white/55">{t.sub}</p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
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
