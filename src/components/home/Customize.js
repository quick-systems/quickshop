import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faGithub } from "@fortawesome/free-brands-svg-icons";
import { faCheck, faLock, faPalette, faWandMagicSparkles } from "@fortawesome/free-solid-svg-icons";

import ThemeLab from "@/components/home/ThemeLab";
import { SectionHead } from "@/components/home/parts";
import { THEME_COUNT } from "@/content/stats";

const POINTS = [
  {
    icon: faPalette,
    title: `${THEME_COUNT} themes, one click each`,
    text: "Install a theme and your store switches right away, products and orders untouched. Pick one of its palettes and change it any time.",
  },
  {
    icon: faWandMagicSparkles,
    title: "Your logo, news and players",
    text: "Add your logo, post an announcement with links, show the live player count of your server and thank your top buyers.",
  },
  {
    icon: faGithub,
    title: "Design your own theme",
    text: "The theme editor covers colors, palettes, type, layout, components and custom CSS. Submit it and it joins the public theme store under your GitHub name.",
  },
];

export default function Customize() {
  return (
    <section id="customize" aria-labelledby="customize-title" className="relative scroll-mt-24 overflow-hidden px-5 py-24 sm:px-6 sm:py-28">
      <div aria-hidden="true" className="qs-pixel-field pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_60%_50%_at_70%_50%,#000,transparent)]" />
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <SectionHead
            align="left"
            id="customize-title"
            eyebrow="Make it yours"
            title="A store that looks like your server"
            lead="Players should feel at home the moment the store opens. Start from a theme, make it yours, and put it on your own domain."
          />
          <ul className="mt-10 flex flex-col gap-6" data-reveal-stagger>
            {POINTS.map((point) => (
              <li key={point.title} className="flex gap-4">
                <span className="qs-slot qs-slot-accent h-10 w-10 text-sm" aria-hidden="true">
                  <FontAwesomeIcon icon={point.icon} />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-white">{point.title}</h3>
                  <p className="mt-1 text-[15px] font-medium leading-relaxed text-white/50">{point.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/docs#theme-editor" className="mt-8 inline-flex items-center gap-2 rounded text-sm font-semibold text-purple-300 transition-colors hover:text-white outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60">
            How the theme editor works <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>

        <div className="flex flex-col gap-4">
          <div data-reveal="right">
            <ThemeLab />
          </div>
          <div data-reveal="up" style={{ "--d": "150ms" }} className="qs-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <span className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-white/[0.08] bg-black/40 px-3 py-2.5 font-mono text-sm text-white/80">
              <FontAwesomeIcon icon={faLock} className="text-xs text-emerald-400" aria-hidden="true" />
              <span className="truncate">
                https://<span className="text-white">store.yourserver.net</span>
              </span>
            </span>
            <span className="flex items-center gap-3 text-xs font-semibold text-white/55">
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <FontAwesomeIcon icon={faCheck} className="text-[10px]" aria-hidden="true" /> HTTPS issued for you
              </span>
              <span className="rounded-full border border-purple-400/30 bg-purple-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-purple-200">Pro and Network</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
