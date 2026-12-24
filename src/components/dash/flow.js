import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faCheck } from "@fortawesome/free-solid-svg-icons";
import { focusRing, labelClass } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";

const EASE = "ease-[cubic-bezier(0.16,1,0.3,1)]";
const SPRING = "ease-[cubic-bezier(0.34,1.56,0.64,1)]";

export function StepProgress({ steps, current, label }) {
  const t = useT();
  return (
    <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label={label ?? t("Setup steps")}>
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step.id} className="flex min-w-0 flex-col gap-2" aria-current={active ? "step" : undefined}>
            <span className="relative h-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              <span
                className={`absolute inset-0 origin-left rounded-full bg-purple-500 transition-transform duration-500 motion-reduce:transition-none ${EASE} ${done || active ? "scale-x-100" : "scale-x-0"}`}
              />
            </span>
            <span
              className={`hidden min-w-0 items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] transition-colors duration-300 sm:flex ${
                active ? "text-white" : done ? "text-white/50" : "text-white/25"
              }`}
            >
              {done && <FontAwesomeIcon icon={faCheck} className="qs-mark shrink-0 text-[9px] text-purple-400" aria-hidden="true" />}
              <span className="truncate">{step.label.toLocaleUpperCase(intlLocale(t.lang))}</span>
              {done && <span className="sr-only">{t(", done")}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function ChoiceMark({ on }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color] duration-200 ${
        on ? "border-purple-500 bg-purple-500" : "border-white/15 bg-transparent"
      }`}
    >
      <FontAwesomeIcon
        icon={faCheck}
        className={`text-[9px] text-white transition-[opacity,scale] duration-300 motion-reduce:transition-none ${SPRING} ${on ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
      />
    </span>
  );
}

export function SuccessMark({ className = "h-14 w-14" }) {
  return (
    <span className={`relative inline-flex shrink-0 ${className}`} aria-hidden="true">
      <span className="qs-halo absolute inset-0 rounded-full border-2 border-purple-500/70" />
      <svg viewBox="0 0 56 56" className="qs-mark relative h-full w-full">
        <circle cx="28" cy="28" r="28" fill="#611aa8" />
        <path d="M17.5 28.5l7 7 14-15" pathLength="1" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="qs-draw" />
      </svg>
    </span>
  );
}

export function ProgressBar({ value, max, label }) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <span className="qs-fill block h-full w-full origin-left rounded-full bg-purple-500" style={{ transform: `scaleX(${ratio})` }} />
    </span>
  );
}

function StepDot({ done, next, number }) {
  if (done) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-purple-500/15 text-xs text-purple-300" aria-hidden="true">
        <FontAwesomeIcon icon={faCheck} className="qs-mark" />
      </span>
    );
  }
  return (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-bold ${
        next ? "border-purple-500/70 text-white" : "border-white/[0.08] text-white/35"
      }`}
      aria-hidden="true"
    >
      {number}
    </span>
  );
}

export function SetupChecklist({ id, eyebrow, title, description, items, action, className = "" }) {
  const t = useT();
  const doneCount = items.filter((item) => item.done).length;
  const next = items.find((item) => !item.done);
  return (
    <section aria-labelledby={id} className={`qs-rise rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-xl">
          {eyebrow && <p className={labelClass}>{eyebrow}</p>}
          <h2 id={id} className={`${eyebrow ? "mt-3" : ""} text-xl font-bold text-white`}>
            {title}
          </h2>
          {description && <p className="mt-1.5 text-sm font-medium text-white/45">{description}</p>}
        </div>
        <div className="w-full sm:w-44">
          <p className="mb-2 text-xs font-bold tabular-nums text-white/50 sm:text-right">
            {t("{count} of {total} done", { count: doneCount, total: items.length })}
          </p>
          <ProgressBar value={doneCount} max={items.length} label={`${title}: ${t("{count} of {total} done", { count: doneCount, total: items.length })}`} />
        </div>
      </div>

      <ol className="mt-6 grid gap-2">
        {items.map((item, index) => {
          const isNext = item === next;
          const body = (
            <>
              <StepDot done={item.done} next={isNext} number={index + 1} />
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-bold ${item.done ? "text-white/50" : "text-white"}`}>{item.title}</span>
                {item.text && <span className="mt-0.5 block text-xs font-medium leading-5 text-white/40">{item.text}</span>}
              </span>
              {item.done ? (
                <span className="sr-only">{t("Done")}</span>
              ) : item.href ? (
                <span
                  className={`inline-flex shrink-0 items-center gap-2 text-xs font-bold transition-colors duration-200 ${
                    isNext ? "text-purple-300 group-hover:text-white" : "text-white/40 group-hover:text-white"
                  }`}
                >
                  <span className="hidden sm:inline">{item.cta ?? t("Start")}</span>
                  <FontAwesomeIcon icon={faArrowRight} className={`text-[10px] transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none ${EASE}`} aria-hidden="true" />
                </span>
              ) : null}
            </>
          );
          const tone = isNext ? "border-purple-500/40 bg-purple-500/[0.06]" : "border-white/[0.08] bg-white/[0.02]";
          return (
            <li key={item.key} className="qs-rise" style={{ "--i": index + 1 }}>
              {item.href && !item.done ? (
                <Link
                  href={item.href}
                  className={`qs-press group flex items-center gap-4 rounded-xl border p-3.5 hover:border-purple-500/60 sm:p-4 ${tone} ${focusRing}`}
                >
                  {body}
                </Link>
              ) : (
                <div className={`flex items-center gap-4 rounded-xl border p-3.5 sm:p-4 ${tone}`}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>

      {action && <div className="mt-6 flex flex-wrap items-center gap-3">{action}</div>}
    </section>
  );
}
