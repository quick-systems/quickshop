import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import { faCheck, faCubes, faPalette, faPlug, faStore } from "@fortawesome/free-solid-svg-icons";

import { SectionHead } from "@/components/home/parts";

const ICONS = [faStore, faPalette, faCubes, faPlug];

function Chip({ children, mono = false }) {
  return (
    <span className={`inline-flex h-7 min-w-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-white/[0.04] px-2 text-[11px] font-semibold text-white/60 ring-1 ring-white/[0.07] ${mono ? "font-mono" : "shrink-0"}`}>
      {children}
    </span>
  );
}

// A palette as a small swatch: its accent on its background.
function swatch(palette) {
  const s = palette?.swatch ?? {};
  return { background: `radial-gradient(circle, ${s.accent ?? "#a855f7"} 0 40%, ${s.bg ?? "#111"} 44%)` };
}

/** Setting up a shop, in four short steps with a small example under each. */
export default function Setup({ t, shop, theme, command }) {
  const visual = (index) => {
    if (index === 0) {
      return (
        <>
          <span className="min-w-0 truncate rounded-md bg-white/[0.04] px-2 text-[11px] font-semibold leading-7 text-white/60 ring-1 ring-white/[0.07]">{shop.name}</span>
          <Chip>{shop.language}</Chip>
          <Chip mono>{shop.currency}</Chip>
        </>
      );
    }
    if (index === 1) {
      return theme ? (
        <>
          <Chip>{theme.name}</Chip>
          <span className="flex shrink-0 items-center gap-1">
            {theme.palettes.map((palette, k) => (
              <span key={palette.id} className="qs-pop h-4 w-4 rounded-full ring-1 ring-white/20" style={{ ...swatch(palette), "--k": k }} />
            ))}
          </span>
        </>
      ) : null;
    }
    if (index === 2) {
      return (
        <span className="flex h-7 min-w-0 max-w-full items-center gap-1.5 rounded-md bg-black/50 px-2 font-mono text-[10.5px] text-emerald-300 ring-1 ring-white/[0.07]">
          <span className="text-white/30">&gt;</span>
          <span className="qs-type truncate" style={{ "--n": Math.min(command.length, 60) }}>
            {command}
          </span>
        </span>
      );
    }
    return (
      <>
        <Chip>
          <FontAwesomeIcon icon={faStripe} className="text-[15px] text-[#a5a0ff]" />
          <span className="qs-pop inline-flex" style={{ "--k": 2 }}>
            <FontAwesomeIcon icon={faCheck} className="text-[9px] text-emerald-400" />
          </span>
        </Chip>
        <Chip mono>
          quickshop.jar
          <span className="qs-pop inline-flex" style={{ "--k": 4 }}>
            <FontAwesomeIcon icon={faCheck} className="text-[9px] text-emerald-400" />
          </span>
        </Chip>
      </>
    );
  };

  return (
    <section id="how" aria-labelledby="how-title" className="qs-band relative scroll-mt-16 py-16 sm:py-24">
      <SectionHead id="how-title" eyebrow={t.eyebrow} title={t.title} />
      <ol className="mx-auto mt-10 grid max-w-6xl gap-3 px-4 sm:mt-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4" data-reveal-stagger>
        {t.steps.map((step, index) => (
          <li key={step.title} className="qs-card qs-lift qs-step relative flex flex-col rounded-2xl p-4 sm:p-5" data-scroll>
            {/* Phones: icon, title and number in one row. Wider: the title drops under the icon. */}
            <div className="flex flex-wrap items-center gap-x-3">
              <span className="qs-step-icon order-1 flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/10 text-[13px] text-purple-200 ring-1 ring-purple-400/20">
                <FontAwesomeIcon icon={ICONS[index]} aria-hidden="true" />
              </span>
              <h3 className="order-2 min-w-0 flex-1 text-[17px] font-semibold tracking-[-0.01em] text-white sm:order-3 sm:mt-5 sm:basis-full">{step.title}</h3>
              <span className="order-3 font-mono text-[11px] font-semibold tabular-nums text-white/25 sm:order-2 sm:ml-auto" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
            <p className="mt-2 text-sm font-medium leading-relaxed text-white/50 sm:mt-1">{step.text}</p>
            <div className="mt-auto hidden pt-5 sm:block" aria-hidden="true">
              <div className="flex h-7 min-w-0 items-center gap-1.5">{visual(index)}</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
