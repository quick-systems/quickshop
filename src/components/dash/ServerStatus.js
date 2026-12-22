"use client";

// How the dashboard shows a game server's heartbeat: a health badge and "5 minutes ago", in the panel's language.
// The states come from serverHealth in src/lib/plugin-status.js.
import { useT } from "@/components/i18n/I18nProvider";
import { Badge } from "@/components/dash/ui";
import { msg } from "@/lib/msg";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const HEALTH = Object.freeze({
  online: { label: msg("Online"), tone: "success", dot: "bg-emerald-400" },
  stale: { label: msg("Quiet"), tone: "warning", dot: "bg-amber-400" },
  offline: { label: msg("Offline"), tone: "danger", dot: "bg-red-400" },
  never: { label: msg("Not seen yet"), tone: "muted", dot: "bg-white/30" },
});

export const HEALTH_HINT = Object.freeze({
  online: msg("Polled in the last 5 minutes."),
  stale: msg("No poll for over 5 minutes. The server may be restarting or the plugin stopped."),
  offline: msg("No poll for over a day. The server is offline or the plugin is not running."),
  never: msg("No plugin has polled for this address yet."),
});

/** "5 minutes ago" from a unix time in seconds, translated. Empty when there is no time. */
export function agoText(t, seconds, now = Date.now()) {
  if (!seconds) return "";
  const diff = Math.max(0, Math.floor(now / 1000) - Number(seconds));
  if (diff < MINUTE) return t("just now");
  if (diff < HOUR) return t.n(Math.floor(diff / MINUTE), "{count} minute ago", "{count} minutes ago");
  if (diff < DAY) return t.n(Math.floor(diff / HOUR), "{count} hour ago", "{count} hours ago");
  return t.n(Math.floor(diff / DAY), "{count} day ago", "{count} days ago");
}

export function HealthBadge({ health, className = "" }) {
  const t = useT();
  const state = HEALTH[health] ?? HEALTH.never;
  return (
    <span title={t(HEALTH_HINT[health] ?? HEALTH_HINT.never)} className={`inline-flex ${className}`}>
      <Badge tone={state.tone}>
        <span className={`h-1.5 w-1.5 rounded-full ${state.dot}`} aria-hidden="true" />
        {t(state.label)}
      </Badge>
    </span>
  );
}
