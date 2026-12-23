// The game servers of one store: every server mode with an address, and every server whose plugin has polled
// (plugin_servers), merged by address, with health, players, plugin version and the deliveries waiting for each.
import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { NOT_HELD } from "@/lib/orders";
import { SERVER_JOIN } from "@/lib/order-delivery";
import { serverCount, shopOwner } from "@/lib/entitlements";
import { planLimit, planOf } from "@/lib/plans";
import { SERVER_STALE_AFTER, serverHealth, serverKey } from "@/lib/plugin-status";
import { ROLE_DENIED, roleCan, shopForCapability } from "@/lib/shop-roles";

export const dynamic = "force-dynamic";

const unix = (date) => (date ? Math.floor(new Date(date).getTime() / 1000) : null);

// Waiting orders per address. An order across servers counts once for each server it waits on.
function tally(groups) {
  const out = new Map();
  for (const group of groups) {
    const addresses = String(group.serverIp ?? "").split(SERVER_JOIN);
    for (const address of addresses) {
      const key = serverKey(address);
      out.set(key, (out.get(key) ?? 0) + (group._count?._all ?? 0));
    }
  }
  return out;
}

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await shopForCapability(id, user.id, "orders", { id: true, name: true, lastPluginAt: true });
  if (!access.shop) return fail("Unknown shop", 404);
  if (access.denied) return fail(ROLE_DENIED, 403);

  const waiting = { shopId: id, delivered: false, refundedAt: null, AND: [NOT_HELD] };
  const [modes, seen, pending, failed, owner, used, keys] = await Promise.all([
    prisma.category.findMany({
      where: { shopId: id },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true, name: true, icon: true, internalIp: true },
    }),
    prisma.pluginServer.findMany({
      where: { shopId: id },
      orderBy: { lastSeenAt: "desc" },
      take: 100,
      select: { server: true, firstSeenAt: true, lastSeenAt: true, players: true, maxPlayers: true, platform: true, pluginVersion: true },
    }),
    prisma.order.groupBy({ by: ["serverIp"], where: { ...waiting, deliveryError: null }, _count: { _all: true } }),
    prisma.order.groupBy({ by: ["serverIp"], where: { ...waiting, deliveryError: { not: null } }, _count: { _all: true } }),
    shopOwner(id),
    serverCount(id),
    prisma.credential.count({ where: { OR: [{ shopId: id }, { shopId: null, user: { shops: { some: { id } } } }] } }).catch(() => null),
  ]);

  const pendingBy = tally(pending);
  const failedBy = tally(failed);
  const servers = new Map();
  const entry = (address) => {
    const key = serverKey(address);
    if (!servers.has(key)) servers.set(key, { key, address: String(address ?? "").trim(), modes: [], seen: null });
    return servers.get(key);
  };
  for (const mode of modes) {
    if (mode.internalIp) entry(mode.internalIp).modes.push({ id: mode.id, name: mode.name, icon: mode.icon });
  }
  for (const row of seen) {
    const item = entry(row.server);
    if (!item.seen) item.seen = row;
  }
  // Orders without a server address go to any server; they are listed on the "" entry when one exists.
  const unrouted = modes.filter((mode) => !mode.internalIp).map((mode) => ({ id: mode.id, name: mode.name, icon: mode.icon }));

  const list = [...servers.values()].map((item) => ({
    address: item.address || null,
    modes: item.modes,
    health: serverHealth(item.seen?.lastSeenAt),
    first_seen_at: unix(item.seen?.firstSeenAt),
    last_seen_at: unix(item.seen?.lastSeenAt),
    players: item.seen?.players ?? null,
    max_players: item.seen?.maxPlayers ?? null,
    platform: item.seen?.platform ?? null,
    version: item.seen?.pluginVersion ?? null,
    pending: pendingBy.get(item.key) ?? 0,
    failed: failedBy.get(item.key) ?? 0,
  }));
  const order = { online: 0, stale: 1, offline: 2, never: 3 };
  list.sort((a, b) => (a.address ? 0 : 1) - (b.address ? 0 : 1) || order[a.health] - order[b.health] || String(a.address).localeCompare(String(b.address)));

  const plan = planOf(owner);
  return ok({
    shop: { id: access.shop.id, name: access.shop.name, last_plugin_at: unix(access.shop.lastPluginAt) },
    servers: list,
    unrouted_modes: unrouted,
    // Orders with no address wait for any server; shown apart when no plugin without an address has polled.
    any_server: { pending: pendingBy.get("") ?? 0, failed: failedBy.get("") ?? 0 },
    limit: { used, max: planLimit(plan, "serversPerShop"), plan },
    has_key: keys == null ? null : keys > 0,
    can_remove: roleCan(access.role, "deliveries"),
  });
}

// Removes a server from the list: its heartbeat rows, matched by address like the list merges them. Only a server
// that has not polled for five minutes, so a running plugin is never hidden; if it polls again it is listed again.
// Modes and orders are not touched: a mode's address stays listed while a mode uses it.
export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await shopForCapability(id, user.id, "deliveries", { id: true });
  if (!access.shop) return fail("Unknown shop", 404);
  if (access.denied) return fail(ROLE_DENIED, 403);

  let body = null;
  try {
    body = await request.json();
  } catch {}
  const raw = body?.address ?? "";
  if (typeof raw !== "string" || raw.length > 200) return fail("Unknown server", 400);
  const key = serverKey(raw);

  const rows = await prisma.pluginServer.findMany({ where: { shopId: id }, select: { server: true, lastSeenAt: true }, take: 500 });
  const matching = rows.filter((row) => serverKey(row.server) === key);
  if (!matching.length) return fail("This server is not on the list any more. Reload the page.", 404);
  if (matching.some((row) => serverHealth(row.lastSeenAt) === "online")) {
    return fail("This server's plugin polled in the last 5 minutes. Stop it or set its serverInternalIp, then remove it.", 409);
  }

  // The write repeats the condition, so a server that polls between the read and the write stays.
  const { count } = await prisma.pluginServer.deleteMany({
    where: { shopId: id, server: { in: matching.map((row) => row.server) }, lastSeenAt: { lt: new Date(Date.now() - SERVER_STALE_AFTER) } },
  });
  if (count === 0) return fail("This server's plugin polled in the last 5 minutes. Stop it or set its serverInternalIp, then remove it.", 409);
  return ok({ removed: count });
}
