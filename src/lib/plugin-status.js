/**
 * How the dashboard describes whether a server plugin has reached us.
 *
 * `Credential.lastUsedAt` is stamped by authPluginShop() on every authenticated
 * plugin request, so a credential that has never been used is a plugin that has
 * never successfully connected - the single most useful thing to tell a seller
 * who has just pasted a key into a config file and restarted their server.
 *
 * Kept here rather than inline so the account page and the shop setup page say
 * the same thing about the same timestamp.
 */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "6 minutes ago", "3 days ago". Null for a missing date. */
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

/**
 * A plugin that has not called in this long is treated as quiet rather than
 * connected. The plugin polls for undelivered orders continuously, so a whole
 * day of silence means it is stopped, misconfigured, or the server is down.
 */
const STALE_AFTER = DAY;

/**
 * Reduces a set of credentials to one connection state.
 *
 * Deliberately phrased around the API key rather than a named shop: the stamp
 * lives on the credential, and one key may serve several shops. Claiming "this
 * shop is connected" would be more than the data supports.
 */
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
        "Nothing has used your API key. Check shopId, apiKey and apiBaseUrl in the plugin config, then run /quickshop test on your server.",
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
