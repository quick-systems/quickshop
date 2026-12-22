import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowTrendDown, faCube, faArrowTrendUp, faMagnifyingGlass, faMinus, faRotate, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";

import { useT } from "@/components/i18n/I18nProvider";

export const panelClass = "rounded-2xl border border-white/[0.08] qs-surface";

export const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black";

export const secondaryButton = `inline-flex min-h-9 [@media(pointer:coarse)]:min-h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-white/[0.1] bg-white/[0.04] px-3.5 py-1.5 text-sm font-semibold text-white/85 transition-colors duration-200 hover:border-white/20 hover:bg-white/[0.07] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const primaryButton = `inline-flex min-h-9 [@media(pointer:coarse)]:min-h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-purple px-3.5 py-1.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_1px_2px_rgba(0,0,0,0.4)] transition-colors duration-200 hover:bg-[#7123c4] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

export const smallButton = `inline-flex min-h-8 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-xs font-semibold text-white/85 transition-colors duration-200 hover:border-white/20 hover:bg-white/[0.07] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const inputBase = "w-full rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-2 text-sm font-medium text-white outline-none transition-[color,background-color,border-color,box-shadow] duration-200 placeholder:text-white/25 hover:border-white/[0.16] focus:border-purple-500/70 focus:bg-white/[0.04] focus-visible:ring-[3px] focus-visible:ring-purple-500/25";

export const pageClass = "min-h-screen px-4 pb-16 pt-20 sm:px-6 qs-dash-pad-wide md:pr-8 md:pt-10";

export const dangerButton = `inline-flex min-h-9 [@media(pointer:coarse)]:min-h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-1.5 text-sm font-semibold text-red-300 transition-colors duration-200 hover:border-red-500/60 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const dangerSolidButton = `inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-red-500 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

export const textLink = `inline-flex items-center gap-2 rounded text-sm font-semibold text-white/55 transition-colors duration-200 hover:text-white [@media(pointer:coarse)]:-my-1.5 [@media(pointer:coarse)]:py-1.5 ${focusRing}`;

export const chipClass = (active) =>
  `inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-200 [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10 justify-center disabled:cursor-not-allowed disabled:opacity-40 ${focusRing} ${
    active ? "border-purple-500/50 bg-purple-500/[0.12] text-white" : "border-white/[0.08] bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white"
  }`;

export const segmentGroup = "inline-flex shrink-0 rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5";

export const segmentClass = (active) =>
  `inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors duration-200 [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing} ${
    active ? "bg-white/[0.1] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]" : "text-white/50 hover:text-white"
  }`;

export const iconButton = `inline-flex h-9 w-9 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/[0.08] text-sm text-white/45 transition-colors duration-200 hover:border-white/20 hover:bg-white/[0.05] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const iconDangerButton = `inline-flex h-9 w-9 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/[0.08] text-sm text-white/45 transition-colors duration-200 hover:border-red-500/40 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const shakeClass = (attempt) => (attempt % 2 ? "qs-shake" : "qs-shake-again");

export const labelClass = "font-mono text-[11px] uppercase tracking-[0.12em] text-white/40";

export const fieldLabel = "text-xs font-semibold text-white/65";

const TONES = {
  pro: "border-purple-500/40 bg-purple-500/10 text-purple-300",
  free: "border-white/[0.08] bg-white/5 text-white/60",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  danger: "border-red-500/30 bg-red-500/10 text-red-300",
  muted: "border-white/[0.08] bg-transparent text-white/40",
  locked: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  info: "border-sky-500/30 bg-sky-500/10 text-sky-300",
};

export function Badge({ tone = "free", children, className = "" }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] ${TONES[tone] ?? TONES.free} ${className}`}>
      {children}
    </span>
  );
}

export function PageHeader({ eyebrow, title, description, actions, back, className = "" }) {
  return (
    <header className={`qs-rise flex w-full flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-white/[0.06] pb-6 ${className}`}>
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className={`mb-4 inline-flex items-center gap-2 rounded text-xs font-semibold text-white/40 transition-colors duration-200 hover:text-white [@media(pointer:coarse)]:-my-3 [@media(pointer:coarse)]:py-3 [@media(pointer:coarse)]:pr-3 ${focusRing}`}>
            <FontAwesomeIcon icon={faArrowLeft} className="text-[10px]" />
            {back.label}
          </Link>
        )}
        {eyebrow && (
          <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-purple-400">
            <span className="qs-pip" aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <h1 className={`${eyebrow ? "mt-2.5" : ""} break-words text-2xl font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[28px]`}>{title}</h1>
        {description && <div className="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-white/50">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function EmptyState({ title, text, action, icon }) {
  return (
    <div className="qs-fade flex flex-col items-center rounded-xl border border-dashed border-white/[0.1] bg-white/[0.012] px-6 py-12 text-center">
      <span className="qs-pop qs-slot qs-slot-accent h-12 w-12 text-base" style={{ animationDelay: "80ms" }} aria-hidden="true">
        <FontAwesomeIcon icon={icon ?? faCube} />
      </span>
      <p className="mt-4 text-sm font-semibold text-white">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm font-medium leading-relaxed text-white/45">{text}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, text, onRetry, retrying = false }) {
  const t = useT();
  return (
    <div role="alert" className="qs-fade flex flex-col items-center rounded-2xl border border-red-500/20 bg-red-500/[0.04] px-6 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-sm text-red-400">
        <FontAwesomeIcon icon={faTriangleExclamation} />
      </span>
      <p className="mt-4 text-sm font-bold text-white">{title ?? t("Something went wrong")}</p>
      {text && <p className="mt-1 max-w-sm text-sm font-medium text-white/45">{text}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} disabled={retrying} className={`${secondaryButton} mt-5`}>
          <FontAwesomeIcon icon={faRotate} className={`text-xs ${retrying ? "animate-spin motion-reduce:animate-none" : ""}`} />
          {retrying ? t("Trying again...") : t("Try again")}
        </button>
      )}
    </div>
  );
}

export function RedirectingNotice({ status }) {
  const t = useT();
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-3 qs-dash-pad-wide">
      {status === "unauthenticated" ? (
        <p className="text-sm font-medium text-white/40">{t("Redirecting to Discord login...")}</p>
      ) : (
        <span className="loader" aria-label={t("Loading")} />
      )}
    </div>
  );
}

export function Panel({ label, title, description, actions, children, className = "", tone = "default", as: Tag = "section", ...rest }) {
  const border = tone === "danger" ? "border-red-500/20" : tone === "accent" ? "border-purple-500/40" : "border-white/[0.08]";
  return (
    <Tag className={`rounded-2xl border ${border} qs-surface p-5 sm:p-7 ${className}`} {...rest}>
      {(label || title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            {label && <p className={tone === "danger" ? "font-mono text-[11px] uppercase tracking-[0.12em] text-red-400/80" : labelClass}>{label}</p>}
            {title && <h2 className={`${label ? "mt-2" : ""} text-base font-semibold tracking-[-0.01em] text-white sm:text-[17px]`}>{title}</h2>}
            {description && <div className="mt-1.5 max-w-2xl text-sm font-medium leading-relaxed text-white/50">{description}</div>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}

export function TrendPill({ change, context }) {
  if (!change) return null;
  const icon = change.direction === "up" ? faArrowTrendUp : change.direction === "down" ? faArrowTrendDown : faMinus;
  const color = change.direction === "up" ? "text-emerald-300 border-emerald-500/30 bg-emerald-500/10" : change.direction === "down" ? "text-red-300 border-red-500/30 bg-red-500/10" : "text-white/50 border-white/[0.08] bg-white/5";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums ${color}`}>
      <FontAwesomeIcon icon={icon} className="text-[9px]" aria-hidden="true" />
      {change.label}
      {context && <span className="sr-only"> {context}</span>}
    </span>
  );
}

export function StatCard({ label, icon, value, hint, children, index = 0 }) {
  return (
    <div style={{ "--i": index }} className="qs-rise rounded-2xl border border-white/[0.08] qs-surface p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className={labelClass}>{label}</p>
        {icon && <FontAwesomeIcon icon={icon} className="text-xs text-white/20" aria-hidden="true" />}
      </div>
      <div className="mt-3 break-words text-2xl font-semibold tracking-[-0.02em] tabular-nums text-white">{value}</div>
      {children}
      {hint && <p className="mt-2 text-xs font-medium text-white/35">{hint}</p>}
    </div>
  );
}

export function SearchField({ label, className = "", inputClassName = "", ...props }) {
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">{label}</span>
      <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-white/30" aria-hidden="true" />
      <input type="search" maxLength={80} className={`${inputBase} py-2.5 pl-10 ${inputClassName}`} {...props} />
    </label>
  );
}

export function Switch({ checked, onChange, disabled = false, ...rest }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 before:absolute before:-inset-2 before:content-[''] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing} ${
        checked ? "border-purple-500/60 bg-purple" : "border-white/[0.08] bg-white/5"
      }`}
      {...rest}
    >
      <span
        aria-hidden="true"
        className={`absolute left-1 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="qs-error-in mt-2 text-xs font-bold text-red-400">
      {children}
    </p>
  );
}

const SLOT_SIZES = { sm: "h-9 w-9 text-xs", md: "h-11 w-11 text-sm", lg: "h-14 w-14 text-base" };

export function ItemSlot({ src, icon = faCube, size = "md", accent = false, className = "" }) {
  return (
    <span className={`qs-slot ${accent ? "qs-slot-accent" : ""} ${SLOT_SIZES[size] ?? SLOT_SIZES.md} ${className}`} aria-hidden="true">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <FontAwesomeIcon icon={icon} />
      )}
    </span>
  );
}

export function XpMeter({ ratio, className = "" }) {
  const pct = Math.max(0, Math.min(100, (Number(ratio) || 0) * 100));
  return (
    <div className={`qs-xp ${className}`} aria-hidden="true">
      <div className="transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: `${pct}%` }} />
    </div>
  );
}
