// Split orders: when a server mode changes during payment, an order can span
// several servers. Each action then carries `part`, `server` and `mode`, and the
// plugin API lists every part as its own order `<order id>~<part>`.
//
// `claimToken` holds either a plugin claim token or, for split and manually
// delivered orders, JSON (a claim token never starts with "{"):
//   { "v": 1, "parts": { "0": "<token>" }, "manual": { "by": "<user id>", "at": "<ISO time>" } }
// NO_TOKEN marks a part claimed by a plugin that sends no token.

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

/** [{ index, server, actions }] of a split order, or null for any other order. */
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

/** Substring that finds split orders in a text search on `actions`. */
export const SPLIT_MARKER = '"part":';

/** An order across servers from before orders were split. Only the owner can settle it. */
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
 * Tags the actions of an order that spans servers. `lines` come from
 * orderActionLines. Parts are numbered by sorted address, products without an
 * address last.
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

/** Unclaimed parts for `ip`, or all of them without one. */
export function openParts(order, ip = null) {
  const parts = splitParts(order);
  if (!parts) return [];
  const state = deliveryState(order.claimToken);
  if (state.manual) return [];
  return parts.filter((part) => !state.parts[part.index] && (!ip || !part.server || part.server === ip));
}

/**
 * Moves a mode's unclaimed actions from address `from` to `to` ("" for none).
 * Actions sharing a part with another mode get a new part. Returns
 * { actions, serverIp } or null when nothing changes.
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
