export const SERVER_JOIN = " + ";
export const PART_SEPARATOR = "~";
export const NO_TOKEN = "-";

const PART_ID = /^(.{1,64})~(\d{1,2})$/;

// A plugin claim token never starts with "{", so JSON here is our own delivery state.
export function deliveryState(claimToken) {
  if (typeof claimToken === "string" && claimToken.startsWith("{")) {
    try {
      const value = JSON.parse(claimToken);
      if (value && typeof value === "object") {
        const parts = value.parts && typeof value.parts === "object" && !Array.isArray(value.parts) ? value.parts : {};
        const manual = value.manual && typeof value.manual === "object" ? value.manual : null;
        const state = { parts: { ...parts }, manual };
        // A claimed delivery whose command failed on the server: the whole order (failedOrder) or some parts
        // (failedParts), each with the claim token of the run that failed. They stay off the plugin queue until the
        // seller retries them, so commands that did work are never run again on their own.
        if (typeof value.failedOrder === "string" && value.failedOrder) state.failedOrder = value.failedOrder;
        const failedParts = value.failedParts && typeof value.failedParts === "object" && !Array.isArray(value.failedParts) ? value.failedParts : null;
        if (failedParts && Object.keys(failedParts).length) state.failedParts = { ...failedParts };
        return state;
      }
    } catch {}
  }
  return { parts: {}, manual: null };
}

export function serialiseState(state) {
  const out = { v: 1 };
  if (state?.parts && Object.keys(state.parts).length) out.parts = state.parts;
  if (state?.manual) out.manual = state.manual;
  if (state?.failedParts && Object.keys(state.failedParts).length) out.failedParts = state.failedParts;
  if (state?.failedOrder) out.failedOrder = state.failedOrder;
  return JSON.stringify(out);
}

// The stored state of a whole order whose claimed delivery failed. Always written in this shape, so the plugin
// queue can leave such orders out in the database query by the prefix.
export const FAILED_ORDER_PREFIX = '{"v":1,"failedOrder":';

export function failedOrderState(claimToken) {
  return JSON.stringify({ v: 1, failedOrder: claimToken });
}

/** Whether the order (or the given part) failed after a claim and waits for the seller. */
export function failedDelivery(order, index = null) {
  const state = deliveryState(order?.claimToken);
  return index == null ? Boolean(state.failedOrder) : Boolean(state.failedParts?.[index]);
}

/** The claim token without any failure, for "Retry delivery": null when nothing else is left in it. */
export function clearFailures(claimToken) {
  const state = deliveryState(claimToken);
  if (!state.failedOrder && !state.failedParts) return claimToken ?? null;
  if (!Object.keys(state.parts).length && !state.manual) return null;
  return serialiseState({ parts: state.parts, manual: state.manual });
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

export const SPLIT_MARKER = '"part":';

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

export function openParts(order, ip = null) {
  const parts = splitParts(order);
  if (!parts) return [];
  const state = deliveryState(order.claimToken);
  if (state.manual) return [];
  return parts.filter((part) => !state.parts[part.index] && !state.failedParts?.[part.index] && (!ip || !part.server || part.server === ip));
}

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
