
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function timeAgo(value) {
  if (!value) return null;

  const then = new Date(value).getTime();
  if (!Number.isFinite(then)) return null;

  const diff = Date.now() - then;
  // A server clock running slightly ahead should not read "in -2 minutes".
  if (diff < MINUTE) return "just now";

  const plural = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (diff < HOUR) return plural(Math.floor(diff / MINUTE), "minute");
  if (diff < DAY) return plural(Math.floor(diff / HOUR), "hour");
  return plural(Math.floor(diff / DAY), "day");
}

const STALE_AFTER = DAY;

export function shopPluginConnection(lastPluginAt, hasKey = true) {
  if (!lastPluginAt) {
    if (!hasKey) {
      return {
        state: "no-key",
        title: "No API key yet",
        detail: "Create a key for this shop above, or one on your account page, then paste it into the plugin config.",
      };
    }
    return {
      state: "never",
      title: "No plugin has connected yet",
      detail:
        "Nothing has polled quickshop for this shop. Check shopId and apiKey in plugins/quickshop/config.yml, run /quickshop reload, then /quickshop test on your server.",
    };
  }

  const last = new Date(lastPluginAt).getTime();
  if (!Number.isFinite(last)) {
    return { state: "never", title: "No plugin has connected yet", detail: "" };
  }

  const ago = timeAgo(last);
  if (Date.now() - last > STALE_AFTER) {
    return {
      state: "stale",
      title: `Last contact ${ago}`,
      detail:
        "The plugin polls constantly, so a gap this long usually means the server is offline or the plugin is stopped.",
      lastPluginAt: last,
    };
  }

  return {
    state: "connected",
    title: `Plugin connected, last seen ${ago}`,
    detail: "Your server is reaching quickshop and will pick up paid orders for this shop.",
    lastPluginAt: last,
  };
}

export function pluginConnection(credentials) {
  const stamps = (credentials ?? [])
    .map((credential) => credential?.lastUsedAt)
    .filter(Boolean)
    .map((value) => new Date(value).getTime())
    .filter((time) => Number.isFinite(time));

  if (!(credentials ?? []).length) {
    return {
      state: "no-key",
      title: "No API key yet",
      detail: "Create one on your account page, then paste it into the plugin config.",
    };
  }

  if (!stamps.length) {
    return {
      state: "never",
      title: "No plugin has connected yet",
      detail:
        "Nothing has used your API key. Check shopId and apiKey in plugins/quickshop/config.yml, run /quickshop reload, then /quickshop test on your server.",
    };
  }

  const last = Math.max(...stamps);
  const ago = timeAgo(last);

  if (Date.now() - last > STALE_AFTER) {
    return {
      state: "stale",
      title: `Last contact ${ago}`,
      detail:
        "The plugin polls constantly, so a gap this long usually means the server is offline or the plugin is stopped.",
      lastUsedAt: last,
    };
  }

  return {
    state: "connected",
    title: `Plugin connected, last seen ${ago}`,
    detail: "Your server is reaching quickshop and will pick up paid orders.",
    lastUsedAt: last,
  };
}

// A game server's own heartbeat (plugin_servers.lastSeenAt). The plugin polls every few seconds and a heartbeat is
// written at most once a minute, so five quiet minutes already mean something is wrong; after a day it is offline.
export const SERVER_STALE_AFTER = 5 * MINUTE;
export const SERVER_OFFLINE_AFTER = DAY;

/** "online", "stale" or "offline" from a server's last heartbeat, or "never" when it has not sent one. */
export function serverHealth(lastSeenAt, now = Date.now()) {
  if (!lastSeenAt) return "never";
  const last = new Date(lastSeenAt).getTime();
  if (!Number.isFinite(last)) return "never";
  const gap = new Date(now).getTime() - last;
  if (gap <= SERVER_STALE_AFTER) return "online";
  if (gap <= SERVER_OFFLINE_AFTER) return "stale";
  return "offline";
}

/** The form a server address is compared in: the plugin and a mode may differ in case or spaces. */
export const serverKey = (address) => String(address ?? "").trim().toLowerCase();
