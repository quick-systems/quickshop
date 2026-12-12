// Delivery bookkeeping beyond an order's `delivered` flag, kept in columns the
// order already has so no schema change is needed.
//
// Split orders. Checkout refuses a cart whose products belong to server modes
// with different internal addresses, but the Stripe webhook records an order
// from the products as they are when the payment is confirmed, and a mode can
// change in between. Such an order is split: every action carries `part` (the
// delivery it belongs to), `server` (that delivery's address, "" for products
// without one) and `mode` (the server mode's id, or null); the tags, not
// `serverIp`, are what make an order split. `serverIp` holds the parts' sorted
// addresses joined by SERVER_JOIN, for display and for routing queries. The
// plugin API offers each part as its own order with the
// ID `<order id>~<part>`, so every backend claims and runs only its own
// commands, with no plugin update.
//
// State. A plugin claim token is 16 to 64 letters, digits or dashes and is
// stored in `claimToken` as before. Anything else quickshop records there as
// JSON, which no claim token can start with:
//   { "v": 1, "parts": { "0": "<claim token>" }, "manual": { "by": "<user id>", "at": "<ISO time>" } }
// parts:  which parts a plugin claimed, with the token it claimed them with
//         ("-" for a plugin too old to send one).
// manual: the shop owner marked the order delivered by hand.

export const SERVER_JOIN = " + ";
export const PART_SEPARATOR = "~";
export const NO_TOKEN = "-";

const PART_ID = /^(.{1,64})~(\d{1,2})$/;

/** The delivery state stored in `claimToken`. A plain plugin token reads as no state. */
export function deliveryState(claimToken) {
  if (typeof claimToken === "string" && claimToken.startsWith("{")) {
    try {
      const value = JSON.parse(claimToken);
      if (value && typeof value === "object") {
        const parts = value.parts && typeof value.parts === "object" && !Array.isArray(value.parts) ? value.parts : {};
        const manual = value.manual && typeof value.manual === "object" ? value.manual : null;
        return { parts: { ...parts }, manual };
      }
    } catch {
      // Not ours: treated as no state.
    }
  }
  return { parts: {}, manual: null };
}

export function serialiseState(state) {
  const out = { v: 1 };
  if (state?.parts && Object.keys(state.parts).length) out.parts = state.parts;
  if (state?.manual) out.manual = state.manual;
  return JSON.stringify(out);
}

export function joinServers(servers) {
  const unique = [...new Set((servers ?? []).filter((server) => typeof server === "string" && server))];
  return unique.sort().join(SERVER_JOIN);
}

export function spansServers(serverIp) {
  return typeof serverIp === "string" && serverIp.includes(SERVER_JOIN);
}

function parseActions(actions) {
  if (typeof actions !== "string" || !actions) return null;
  try {
    const value = JSON.parse(actions);
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * The parts of a split order, in part order: [{ index, server, actions }] with
 * the plain { type, command } actions of each part. Null for any other order,
 * including one recorded across servers before orders were split.
 */
export function splitParts(order) {
  const actions = parseActions(order?.actions);
  if (!actions?.length) return null;
  const parts = new Map();
  for (const action of actions) {
    if (!action || !Number.isInteger(action.part) || action.part < 0 || action.part > 99 || typeof action.server !== "string") return null;
    if (!parts.has(action.part)) parts.set(action.part, { index: action.part, server: action.server, actions: [] });
    parts.get(action.part).actions.push({ type: action.type, command: action.command });
  }
  return [...parts.values()].sort((a, b) => a.index - b.index);
}

/** Marks the actions of a split order in a text search, for the plugin listing query. */
export const SPLIT_MARKER = '"part":';

/** An order recorded across servers before orders were split: no plugin can deliver it. */
export function unroutable(order) {
  return spansServers(order?.serverIp) && !splitParts(order);
}

export function partId(orderId, index) {
  return `${orderId}${PART_SEPARATOR}${index}`;
}

export function parsePartId(value) {
  const match = typeof value === "string" ? PART_ID.exec(value) : null;
  return match ? { orderId: match[1], index: Number(match[2]) } : null;
}

/**
 * Tags the actions of an order whose products span several servers. lines is
 * [{ product: { categoryId, category: { internalIp } }, actions: [...] }] with
 * each line's own rendered actions; parts are numbered by address, sorted, with
 * products without an address last.
 */
export function splitActions(lines) {
  const servers = [...new Set(lines.map((line) => line.product?.category?.internalIp || ""))].sort((a, b) => {
    if (a === b) return 0;
    if (!a) return 1;
    if (!b) return -1;
    return a < b ? -1 : 1;
  });
  const out = [];
  for (const line of lines) {
    const server = line.product?.category?.internalIp || "";
    const part = servers.indexOf(server);
    const mode = line.product?.categoryId ?? null;
    for (const action of line.actions) out.push({ ...action, part, server, mode });
  }
  return out;
}

/** The parts still waiting for a plugin, as the plugin API lists them for `ip` (all of them without one). */
export function openParts(order, ip = null) {
  const parts = splitParts(order);
  if (!parts) return [];
  const state = deliveryState(order.claimToken);
  if (state.manual) return [];
  return parts.filter((part) => !state.parts[part.index] && (!ip || !part.server || part.server === ip));
}

/**
 * A split order after a server mode moved from address `from` to `to` ("" for
 * none): the mode's actions in parts no plugin claimed yet go to `to`. A part
 * that also holds another mode's actions keeps them, and the moved actions
 * become a part of their own. Returns { actions, serverIp } to write, or null
 * when nothing changes.
 */
export function rerouteParts(order, modeId, from, to) {
  const actions = splitParts(order) ? parseActions(order.actions) : null;
  if (!actions) return null;
  const state = deliveryState(order.claimToken);
  if (state.manual) return null;
  const moving = (action) => action.mode === modeId && action.server === from && !state.parts[action.part];
  const touched = new Set(actions.filter(moving).map((action) => action.part));
  if (!touched.size) return null;
  let nextPart = Math.max(...actions.map((action) => action.part)) + 1;
  const newIndex = new Map();
  for (const part of touched) {
    const shared = actions.some((action) => action.part === part && !moving(action));
    newIndex.set(part, shared ? nextPart++ : part);
  }
  const next = actions.map((action) => (moving(action) ? { ...action, part: newIndex.get(action.part), server: to } : action));
  return { actions: JSON.stringify(next), serverIp: joinServers(next.map((action) => action.server)) || null };
}
