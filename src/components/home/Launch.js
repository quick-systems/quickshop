import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import {
  faCheck,
  faLink,
  faLock,
  faStore,
} from "@fortawesome/free-solid-svg-icons";

import { SectionHead } from "@/components/home/parts";

// Four small pictures of the real screens, one per step.
function Picture({ index, lang, host }) {
  if (index === 0) {
    return (
      <div className="grid gap-1.5 text-[11px]">
        {[
          ["Blockhaven Network", faStore],
          [lang === "pl" ? "Polski · PLN" : "English · USD", null],
        ].map(([text, icon]) => (
          <p
            key={text}
            className="flex h-8 items-center gap-2 rounded-lg bg-white/[0.04] px-2.5 font-semibold text-white/80 ring-1 ring-white/[0.07]"
          >
            {icon && (
              <FontAwesomeIcon
                icon={icon}
                className="text-[10px] text-purple-300"
                aria-hidden="true"
              />
            )}
            {text}
          </p>
        ))}
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="grid gap-1.5">
        <p className="flex h-8 items-center justify-center gap-2 rounded-lg bg-[#635bff] text-[11px] font-semibold text-white">
          <FontAwesomeIcon
            icon={faStripe}
            className="text-lg"
            aria-hidden="true"
          />
        </p>
        <p className="flex h-8 items-center gap-2 rounded-lg bg-emerald-400/10 px-2.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/20">
          <FontAwesomeIcon
            icon={faCheck}
            className="text-[10px]"
            aria-hidden="true"
          />
          {lang === "pl" ? "Wypłaty włączone" : "Payouts enabled"}
        </p>
      </div>
    );
  }
  if (index === 2) {
    return (
      <div className="rounded-lg bg-black/50 p-2.5 font-mono text-[10.5px] leading-relaxed ring-1 ring-white/[0.07]">
        <p className="text-white/35">config.yml</p>
        <p className="text-white/75">
          shopId: <span className="text-amber-200">&apos;shop_5e1c…&apos;</span>
        </p>
        <p className="text-white/75">
          apiKey: <span className="text-amber-200">&apos;••••••••&apos;</span>
        </p>
        <p className="mt-1 text-emerald-300">&gt; /quickshop test ✓</p>
      </div>
    );
  }
  return (
    <div className="grid gap-1.5 font-mono text-[10.5px]">
      <p className="flex h-8 items-center gap-2 rounded-lg bg-white/[0.04] px-2.5 text-white/55 ring-1 ring-white/[0.07]">
        <FontAwesomeIcon
          icon={faLink}
          className="text-[9px]"
          aria-hidden="true"
        />
        <span className="truncate">{host}/shop/…</span>
      </p>
      <p className="flex h-8 items-center gap-2 rounded-lg bg-white/[0.04] px-2.5 text-white/85 ring-1 ring-purple-400/30">
        <FontAwesomeIcon
          icon={faLock}
          className="text-[9px] text-emerald-400"
          aria-hidden="true"
        />
        <span className="truncate">store.yourserver.net</span>
      </p>
    </div>
  );
}

export default function Launch({ t, lang, host }) {
  return (
    <section
      id="how"
      aria-labelledby="launch-title"
      className="relative scroll-mt-16 py-28 sm:py-36"
    >
      <SectionHead id="launch-title" eyebrow={t.eyebrow} title={t.title} />
      <div className="qs-launch relative mx-auto mt-14 max-w-6xl px-4 sm:mt-20 sm:px-6">
        <span
          className="qs-launch-line pointer-events-none absolute left-[14%] right-[14%] top-[2.35rem] hidden h-px lg:block"
          aria-hidden="true"
        />
        <ol
          className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4"
          data-reveal-stagger
        >
          {t.steps.map((step, index) => (
            <li
              key={step.title}
              className="qs-launch-card relative flex flex-col rounded-[22px] p-5"
            >
              <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#0b0b0f] font-mono text-[13px] font-bold text-white ring-1 ring-white/15">
                {index + 1}
              </span>
              <h3 className="mt-5 text-lg font-semibold tracking-[-0.02em] text-white">
                {step.title}
              </h3>
              <p className="mt-1 text-sm font-medium text-white/45">
                {step.text}
              </p>
              <div className="mt-5">
                <Picture index={index} lang={lang} host={host} />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
