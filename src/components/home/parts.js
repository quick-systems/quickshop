// Shared pieces of the homepage sections. Server-safe: no hooks, no browser APIs.

export function Eyebrow({ children, className = "" }) {
  return (
    <p className={`inline-flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-purple-300/90 ${className}`}>
      <span className="qs-pip" aria-hidden="true" />
      {children}
    </p>
  );
}

export function SectionHead({ eyebrow, title, lead, align = "center", id }) {
  const center = align === "center";
  return (
    <div className={center ? "mx-auto max-w-3xl text-center" : "max-w-2xl"} data-reveal="blur">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 id={id} className="mt-5 text-balance text-[2.15rem] font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-5xl md:text-[3.5rem]">
        {title}
      </h2>
      {lead && <p className={`mt-5 text-pretty text-lg font-medium leading-relaxed text-white/50 ${center ? "mx-auto max-w-2xl" : ""}`}>{lead}</p>}
    </div>
  );
}

export const tile = "qs-panel qs-card-hover h-full overflow-hidden p-6 sm:p-8";
export const tileTitle = "text-xl font-semibold tracking-[-0.02em] text-white";
export const tileText = "mt-2.5 text-[15px] font-medium leading-relaxed text-white/50";
