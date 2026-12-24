// The "connect your server" guide and the shop's setup checklist, kept apart from the pages so tests can read them.
// A store takes orders once it has a theme, a product and Stripe, but nothing reaches a player until a plugin on the
// seller's Minecraft server polls for this shop. These helpers decide which step the seller is on.

// The newest release of the plugin. One jar runs on Spigot and Paper 1.8.8 and newer, Folia 1.20.1 and newer, and Velocity.
export const PLUGIN_RELEASES_URL = "https://github.com/quick-systems/minecraft-plugin/releases/latest";
export const PLUGIN_CONFIG_PATH = "plugins/quickshop/config.yml";
export const PLUGIN_KEY_PLACEHOLDER = "paste-your-key-here";

// While the guide waits for the first poll it asks again this often, and gives up after LISTEN_FOR without a sign
// of life, so a tab left open does not poll forever. The seller can always ask again by hand.
export const LISTEN_EVERY_MS = 5000;
export const LISTEN_FOR_MS = 15 * 60 * 1000;

// A YAML single-quoted scalar: the only character to escape is the quote itself, written twice.
function yamlQuote(value) {
  return `'${String(value ?? "").replace(/'/g, "''")}'`;
}

/** The two lines of plugins/quickshop/config.yml that connect a server to this shop. */
export function pluginConfig({ shopId, apiKey } = {}) {
  const key = typeof apiKey === "string" && apiKey.trim() ? apiKey.trim() : PLUGIN_KEY_PLACEHOLDER;
  return `shopId: ${yamlQuote(shopId)}\napiKey: ${yamlQuote(key)}`;
}

export const CONNECT_STEPS = Object.freeze(["download", "key", "config", "test"]);

/**
 * Which steps of the guide are done and which one is next.
 * downloaded: the seller said they have the jar. hasKey: a key usable for this shop exists. freshKey: one was made
 * on this page, so its value can go into the config. copied: the config was copied. connected: a plugin polled.
 * A connected shop has every step done, whatever the page remembers.
 */
export function connectProgress({ downloaded = false, hasKey = false, freshKey = false, copied = false, connected = false } = {}) {
  const done = {
    download: connected || Boolean(downloaded),
    key: connected || Boolean(hasKey) || Boolean(freshKey),
    config: connected || Boolean(copied),
    test: Boolean(connected),
  };
  const current = CONNECT_STEPS.find((step) => !done[step]) ?? null;
  return { done, current, count: CONNECT_STEPS.filter((step) => done[step]).length, total: CONNECT_STEPS.length };
}

/** True when the guide should ask the server again: not connected yet, inside the listening window, tab visible. */
export function shouldListen({ connected, startedAt, now = Date.now(), visible = true }) {
  if (connected || !visible) return false;
  return now - Number(startedAt || 0) < LISTEN_FOR_MS;
}

/**
 * The shop home's setup checklist, step by step. stripe is null when it does not apply (Stripe is not configured on
 * this deployment, its state is not known yet, or the shop belongs to someone else, whose payouts the viewer cannot
 * fix) and otherwise true when the owner's Stripe account can take payments.
 */
export function shopSetupSteps({ onboardingCompleted = false, productCount = 0, stripe = null, lastPluginAt = null } = {}) {
  const steps = [
    { key: "created", done: true },
    { key: "theme", done: Boolean(onboardingCompleted) },
    { key: "product", done: Number(productCount) > 0 },
  ];
  if (stripe !== null) steps.push({ key: "stripe", done: Boolean(stripe) });
  steps.push({ key: "server", done: Boolean(lastPluginAt) });
  return steps;
}

/** The checklist stays on the shop home until every step is done, the server connection included. */
export function setupComplete(steps) {
  return (steps ?? []).every((step) => step.done);
}
