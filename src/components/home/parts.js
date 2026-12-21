// Shared pieces of the homepage sections. Server-safe: no hooks, no browser APIs.

import { focusRing } from "@/components/dash/ui";

export const primaryCta = `qs-cta qs-cta-primary inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-[15px] font-semibold ${focusRing}`;
export const ghostCta = `qs-cta qs-cta-ghost inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-[15px] font-semibold ${focusRing}`;

export function Eyebrow({ children, className = "" }) {
  return (
    <p className={`qs-pixel-label ${className}`}>
      <span className="qs-pixel-dot" aria-hidden="true" />
      {children}
    </p>
  );
}

/** One headline and at most one short line. */
export function SectionHead({ eyebrow, title, sub, align = "center", id, className = "" }) {
  const center = align === "center";
  return (
    <div className={`${center ? "mx-auto max-w-3xl px-5 text-center sm:px-6" : "max-w-xl"} ${className}`} data-reveal="fade">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 id={id} className="mt-4 text-balance text-[2.1rem] font-semibold leading-[1.04] tracking-[-0.04em] text-white sm:text-5xl lg:text-[3.4rem]">
        {title}
      </h2>
      {sub && <p className={`mt-4 text-pretty text-base font-medium leading-relaxed text-white/50 sm:text-lg ${center ? "mx-auto max-w-xl" : ""}`}>{sub}</p>}
    </div>
  );
}
