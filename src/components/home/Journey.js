"use client";

import { useEffect, useRef, useState } from "react";

import { focusRing } from "@/components/dash/ui";
import { ConnectPanel, CreateShopPanel, ProductPanel, SellingPanel, ThemePanel } from "@/components/home/JourneyPanels";

const PANELS = [CreateShopPanel, ProductPanel, ThemePanel, ConnectPanel, SellingPanel];

function useStepFromScroll(ref, count) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const node = ref.current;
      if (!node || node.offsetParent === null) return;
      const total = node.offsetHeight - window.innerHeight;
      if (total <= 0) return;
      const progress = Math.min(0.999, Math.max(0, -node.getBoundingClientRect().top / total));
      setStep(Math.floor(progress * count));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ref, count]);
  return step;
}

export default function Journey({ steps }) {
  const track = useRef(null);
  const step = useStepFromScroll(track, steps.length);
  const Panel = PANELS[step] ?? PANELS[0];

  const jump = (index) => {
    const node = track.current;
    if (!node) return;
    const total = node.offsetHeight - window.innerHeight;
    const top = node.getBoundingClientRect().top + window.scrollY + (total * (index + 0.5)) / steps.length;
    window.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <>
      {/* Wide screens: the steps stay pinned and the product screen changes as you scroll. */}
      <div ref={track} className="relative hidden lg:block" style={{ height: `${steps.length * 75 + 25}vh` }}>
        <div className="sticky top-0 flex h-screen items-center">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-center gap-16 px-6">
            <ol className="relative flex flex-col gap-1">
              <span aria-hidden="true" className="absolute bottom-6 left-[1.15rem] top-6 w-px bg-white/[0.08]" />
              <span
                aria-hidden="true"
                className="absolute left-[1.15rem] top-6 w-px origin-top bg-gradient-to-b from-purple-400 to-purple-600 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{ height: "calc(100% - 3rem)", transform: `scaleY(${step / (steps.length - 1)})` }}
              />
              {steps.map((item, index) => {
                const on = index === step;
                const done = index < step;
                return (
                  <li key={item.title}>
                    <button
                      type="button"
                      onClick={() => jump(index)}
                      aria-current={on ? "step" : undefined}
                      className={`group relative flex w-full cursor-pointer gap-5 rounded-2xl p-3 text-left transition-colors duration-300 hover:bg-white/[0.025] ${focusRing}`}
                    >
                      <span
                        className={`relative z-10 flex h-[2.3rem] w-[2.3rem] shrink-0 items-center justify-center rounded-xl border font-mono text-xs font-bold transition-all duration-500 ${
                          on
                            ? "border-purple-400/70 bg-purple-500/20 text-white shadow-[0_0_24px_-4px_rgba(168,85,247,0.8)]"
                            : done
                              ? "border-purple-500/40 bg-[#120a1c] text-purple-300"
                              : "border-white/10 bg-[#0a0a0d] text-white/35"
                        }`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 pt-1.5">
                        <span className={`block text-lg font-semibold tracking-[-0.01em] transition-colors duration-300 ${on ? "text-white" : "text-white/45 group-hover:text-white/70"}`}>
                          {item.title}
                        </span>
                        <span
                          className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                        >
                          <span className="overflow-hidden">
                            <span className="block pt-2 text-[15px] font-medium leading-relaxed text-white/50">{item.text}</span>
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="relative">
              <div aria-hidden="true" className="pointer-events-none absolute -inset-12 bg-[radial-gradient(closest-side,rgba(147,51,234,0.22),transparent)] blur-2xl" />
              <div key={step} className="qs-state-in relative" aria-live="polite">
                <Panel active />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Narrow screens: each step with its screen, one after another. */}
      <ol className="mx-auto flex max-w-xl flex-col gap-14 px-5 lg:hidden">
        {steps.map((item, index) => {
          const Screen = PANELS[index];
          return (
            <li key={item.title} data-reveal="up">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-purple-400/50 bg-purple-500/15 font-mono text-[11px] font-bold text-white">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="text-xl font-semibold tracking-[-0.01em] text-white">{item.title}</h3>
              </div>
              <p className="mt-3 text-base font-medium leading-relaxed text-white/50">{item.text}</p>
              <div className="mt-5">
                <Screen active={false} />
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
