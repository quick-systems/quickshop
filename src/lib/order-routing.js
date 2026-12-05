export const MIXED_SERVERS_MESSAGE =
  "Your cart has items that are delivered on different servers. Check out the items for each server separately.";

const HELD_JOIN = " + ";

export function cartServerIp(products) {
  const ips = [];
  for (const product of products) {
    const ip = product?.category?.internalIp;
    if (typeof ip === "string" && ip && !ips.includes(ip)) ips.push(ip);
  }
  if (ips.length > 1) return { mixed: true, serverIp: null, ips };
  return { mixed: false, serverIp: ips[0] ?? null, ips };
}

export function heldServerIp(ips) {
  return [...ips].sort().join(HELD_JOIN);
}

export const ROUTABLE = { OR: [{ serverIp: null }, { NOT: { serverIp: { contains: HELD_JOIN } } }] };
