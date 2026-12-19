// Shared pieces of the homepage sections. Server-safe: no hooks, no browser APIs.

import { focusRing } from "@/components/dash/ui";

export const primaryCta = `qs-cta qs-cta-primary inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-[15px] font-semibold ${focusRing}`;
export const ghostCta = `qs-cta qs-cta-ghost inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-[15px] font-semibold ${focusRing}`;

export function Eyebrow({ children, tone = "dark", className = "" }) {
  return (
    <p className={`qs-pixel-label ${tone === "light" ? "!text-purple-700" : ""} ${className}`}>
      <span className="qs-pixel-dot" aria-hidden="true" />
      {children}
    </p>
  );
}

/** One strong headline and one short sentence. */
export function SectionHead({ eyebrow, title, sub, align = "center", id, tone = "dark", className = "" }) {
  const center = align === "center";
  const light = tone === "light";
  return (
    <div className={`${center ? "mx-auto max-w-3xl px-5 text-center sm:px-6" : "max-w-xl"} ${className}`} data-reveal="fade">
      {eyebrow && <Eyebrow tone={tone}>{eyebrow}</Eyebrow>}
      <h2
        id={id}
        className={`mt-5 text-balance text-[2.3rem] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-6xl lg:text-[4.1rem] ${light ? "text-[#0b0b10]" : "text-white"}`}
      >
        {title}
      </h2>
      {sub && (
        <p className={`mt-5 text-pretty text-lg font-medium leading-relaxed ${light ? "text-black/55" : "text-white/50"} ${center ? "mx-auto max-w-xl" : ""}`}>
          {sub}
        </p>
      )}
    </div>
  );
}
