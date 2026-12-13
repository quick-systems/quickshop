import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowTrendDown, faArrowTrendUp, faMagnifyingGlass, faMinus, faRotate, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";

export const panelClass = "rounded-2xl border border-white/10 bg-[#0d0d0f]";

export const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black";

export const secondaryButton = `inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const primaryButton = `inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

export const smallButton = `inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const inputBase = "w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white outline-none transition-[color,background-color,border-color,box-shadow] duration-200 placeholder:text-white/25 focus:border-purple-500/60 focus-visible:ring-2 focus-visible:ring-purple-500/30";

export const pageClass = "min-h-screen px-4 pb-16 pt-20 sm:px-6 md:pl-72 md:pt-10";

export const dangerButton = `inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-bold text-red-300 transition-colors duration-200 hover:border-red-500/60 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const dangerSolidButton = `inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-red-500 px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

export const textLink = `inline-flex items-center gap-2 rounded text-sm font-bold text-white/50 transition-colors duration-200 hover:text-white ${focusRing}`;

export const chipClass = (active) =>
  `inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing} ${
    active ? "border-purple-500/60 bg-purple-500/15 text-white" : "border-white/10 bg-white/5 text-white/55 hover:border-white/25 hover:text-white"
  }`;

export const segmentGroup = "inline-flex shrink-0 rounded-xl border border-white/10 bg-white/5 p-1";

export const segmentClass = (active) =>
  `inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing} ${
    active ? "bg-purple text-white" : "text-white/50 hover:text-white"
  }`;

export const iconButton = `inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/45 transition-colors duration-200 hover:border-purple-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const iconDangerButton = `inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/45 transition-colors duration-200 hover:border-red-500/40 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const shakeClass = (attempt) => (attempt % 2 ? "qs-shake" : "qs-shake-again");

export const labelClass = "font-mono text-[10px] tracking-[0.3em] text-white/35";

export const fieldLabel = "text-xs font-bold text-white/60";

const TONES = {
  pro: "border-purple-500/40 bg-purple-500/10 text-purple-300",
  free: "border-white/10 bg-white/5 text-white/60",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  danger: "border-red-500/30 bg-red-500/10 text-red-300",
  muted: "border-white/10 bg-transparent text-white/40",
  locked: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  info: "border-sky-500/30 bg-sky-500/10 text-sky-300",
};

export function Badge({ tone = "free", children, className = "" }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${TONES[tone] ?? TONES.free} ${className}`}>
      {children}
    </span>
  );
}

export function PageHeader({ eyebrow, title, description, actions, back, className = "" }) {
  return (
    <header className={`qs-rise flex flex-wrap items-end justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className={`mb-5 inline-flex items-center gap-2 rounded text-xs font-bold text-white/40 transition-colors duration-200 hover:text-white ${focusRing}`}>
            <FontAwesomeIcon icon={faArrowLeft} className="text-[10px]" />
            {back.label}
          </Link>
        )}
        {eyebrow && <p className="font-mono text-xs tracking-[0.3em] text-purple-500">{eyebrow}</p>}
        <h1 className="mt-3 break-words text-2xl font-black text-white sm:text-3xl">{title}</h1>
        {description && <div className="mt-2 max-w-2xl text-sm font-medium text-white/45">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function EmptyState({ title, text, action, icon }) {
  return (
    <div className="qs-fade flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
      {icon && (
        <span className="qs-pop flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-sm text-purple-400" style={{ animationDelay: "80ms" }}>
          <FontAwesomeIcon icon={icon} />
        </span>
      )}
      <p className="mt-4 text-sm font-bold text-white">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm font-medium text-white/40">{text}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", text, onRetry, retrying = false }) {
  return (
    <div role="alert" className="qs-fade flex flex-col items-center rounded-2xl border border-red-500/20 bg-red-500/[0.04] px-6 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-sm text-red-400">
        <FontAwesomeIcon icon={faTriangleExclamation} />
      </span>
      <p className="mt-4 text-sm font-bold text-white">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm font-medium text-white/45">{text}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} disabled={retrying} className={`${secondaryButton} mt-5`}>
          <FontAwesomeIcon icon={faRotate} className={`text-xs ${retrying ? "animate-spin motion-reduce:animate-none" : ""}`} />
          {retrying ? "Trying again..." : "Try again"}
        </button>
      )}
    </div>
  );
}

export function RedirectingNotice({ status }) {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-3 md:pl-72">
      {status === "unauthenticated" ? (
        <p className="text-sm font-medium text-white/40">Redirecting to Discord login...</p>
      ) : (
        <span className="loader" aria-label="Loading" />
      )}
    </div>
  );
}

export function Panel({ label, title, description, actions, children, className = "", tone = "default", as: Tag = "section", ...rest }) {
  const border = tone === "danger" ? "border-red-500/20" : tone === "accent" ? "border-purple-500/40" : "border-white/10";
  return (
    <Tag className={`rounded-2xl border ${border} bg-[#0d0d0f] p-5 sm:p-8 ${className}`} {...rest}>
      {(label || title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            {label && <p className={tone === "danger" ? "font-mono text-[10px] tracking-[0.3em] text-red-400/80" : labelClass}>{label}</p>}
            {title && <h2 className={`${label ? "mt-3" : ""} text-lg font-bold text-white`}>{title}</h2>}
            {description && <div className="mt-1.5 max-w-2xl text-sm font-medium text-white/45">{description}</div>}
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
  const color = change.direction === "up" ? "text-emerald-300 border-emerald-500/30 bg-emerald-500/10" : change.direction === "down" ? "text-red-300 border-red-500/30 bg-red-500/10" : "text-white/50 border-white/10 bg-white/5";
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
    <div style={{ "--i": index }} className="qs-rise rounded-2xl border border-white/10 bg-[#0d0d0f] p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className={labelClass}>{label}</p>
        {icon && <FontAwesomeIcon icon={icon} className="text-xs text-white/20" aria-hidden="true" />}
      </div>
      <div className="mt-4 break-words text-2xl font-black tabular-nums text-white">{value}</div>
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
      className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing} ${
        checked ? "border-purple-500/60 bg-purple" : "border-white/10 bg-white/5"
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
