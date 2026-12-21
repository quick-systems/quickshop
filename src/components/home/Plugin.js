import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faCube, faUsers } from "@fortawesome/free-solid-svg-icons";

import { SectionHead } from "@/components/home/parts";

const ACTIVE = 1;

/**
 * How orders reach a network: every backend runs the plugin and fetches its own paid
 * orders from quickshop, server modes pick the backend, players join through the proxy.
 */
export default function Plugin({ t, command }) {
  return (
    <section id="plugin" aria-labelledby="plugin-title" className="relative scroll-mt-16 py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
        <div className="px-1">
          <SectionHead align="left" id="plugin-title" eyebrow={t.eyebrow} title={t.title} sub={t.sub} />
          <ul className="mt-8 grid gap-3" data-reveal-stagger>
            {t.facts.map((fact) => (
              <li key={fact} className="flex items-start gap-3 text-[15px] font-medium leading-relaxed text-white/70">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-purple-500/15 ring-1 ring-purple-400/30">
                  <FontAwesomeIcon icon={faCheck} className="text-[9px] text-purple-200" aria-hidden="true" />
                </span>
                {fact}
              </li>
            ))}
          </ul>
        </div>

        <figure className="qs-plug relative" data-reveal="fade">
          <div className="flex justify-center">
            <div className="qs-plug-node qs-plug-shop flex items-center gap-3 rounded-2xl px-4 py-3">
              <Image src="/logo.png" width={32} height={32} alt="" />
              <div>
                <p className="text-[15px] font-semibold text-white">{t.shop}</p>
                <p className="text-[11px] font-medium text-white/45">{t.orders}</p>
              </div>
            </div>
          </div>

          <svg className="mx-auto block h-16 w-full sm:h-20" viewBox="0 0 300 80" preserveAspectRatio="none" fill="none" aria-hidden="true">
            <path d="M150 0 C150 40, 50 40, 50 80" className="qs-plug-wire" />
            <path d="M150 0 L150 80" className="qs-plug-wire qs-plug-wire-on" />
            <path d="M150 0 C150 40, 250 40, 250 80" className="qs-plug-wire" />
            <path d="M150 0 L150 80" className="qs-plug-packet" />
          </svg>

          <div className="qs-plug-net rounded-[22px] p-3 sm:p-4">
            <ul className="grid grid-cols-3 gap-2 sm:gap-3">
              {t.backends.map((name, index) => (
                <li key={name} className={`qs-plug-node relative min-w-0 rounded-xl p-2 sm:p-4 ${index === ACTIVE ? "qs-plug-active" : ""}`}>
                  <p className="flex items-center gap-2 text-[12px] font-semibold text-white sm:text-[15px]">
                    <FontAwesomeIcon icon={faCube} className="text-[10px] text-white/35 sm:text-xs" aria-hidden="true" />
                    {name}
                  </p>
                  <p className="mt-2 inline-flex max-w-full items-center gap-1 rounded-md bg-emerald-400/10 px-1 py-0.5 font-mono text-[9px] font-semibold text-emerald-300 sm:gap-1.5 sm:px-1.5 sm:text-[11px]">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
                    <span className="truncate">{t.jar}</span>
                  </p>
                  {index === ACTIVE && (
                    <p className="qs-plug-run mt-2 hidden truncate font-mono text-[11px] text-emerald-300 sm:block">
                      <span className="text-white/30">&gt; </span>
                      {command}
                      <FontAwesomeIcon icon={faCheck} className="ml-1.5 text-[9px] text-emerald-400" aria-hidden="true" />
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-white/10 px-3 py-2.5 sm:mt-3 sm:px-4">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] font-semibold text-white/80 sm:text-sm">
                <FontAwesomeIcon icon={faUsers} className="text-[11px] text-white/35" aria-hidden="true" />
                {t.proxy}
                <span className="font-medium text-white/40">{t.proxies}</span>
              </p>
            </div>
            <p className="qs-plug-run mt-3 truncate px-1 font-mono text-[11px] text-emerald-300 sm:hidden">
              <span className="text-white/30">{t.backends[ACTIVE]} &gt; </span>
              {command}
            </p>
          </div>
          <figcaption className="sr-only">{t.order}</figcaption>
        </figure>
      </div>
    </section>
  );
}
