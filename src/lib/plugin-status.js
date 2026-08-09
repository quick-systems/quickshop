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
 * Connection state for one shop, from its own `lastPluginAt`.
 *
 * Exact where the credential view is not: this stamp is written by
 * authPluginShop() for the shop the plugin actually asked about, so a seller
 * running two shops off one API key gets the truth for each.
 *
 * `hasKey` keeps the advice useful - a shop with no plugin and no key needs a
 * key first, and saying "check your config" would send them the wrong way.
 */
export function shopPluginConnection(lastPluginAt, hasKey = true) {
  if (!lastPluginAt) {
    if (!hasKey) {
      return {
        state: "no-key",
        title: "No API key yet",
        detail: "Create one on your account page, then paste it into the plugin config.",
      };
    }
    return {
      state: "never",
      title: "No plugin has connected yet",
      detail:
        "Nothing has polled quickshop for this shop. Check shopId, apiKey and apiBaseUrl in the plugin config, then run /quickshop test on your server.",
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

/**
 * Connection state across a seller's API keys, for the account page.
 *
 * Deliberately phrased around the key rather than a named shop: the stamp lives
 * on the credential, and one key may serve several shops. Per-shop truth comes
 * from shopPluginConnection().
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
