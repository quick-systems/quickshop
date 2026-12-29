import { prisma } from "@/lib/prisma";
import { shopAccessWhere } from "@/lib/shop-access";
import { roleCan, roleOf } from "@/lib/shop-role-names";
import { hashPluginKey, sameKeyHash } from "@/lib/plugin-keys";

export async function authPluginShop(request, shopId) {
  const key = request.headers.get("x-api-key");
  if (!key) return { error: { message: "Missing API key", status: 401 } };
  if (typeof shopId !== "string" || !shopId) return { error: { message: "Missing shop_id", status: 400 } };

  const keyHash = hashPluginKey(key);
  const credential = await prisma.credential.findUnique({
    where: { keyHash },
    select: { id: true, userId: true, shopId: true, keyHash: true },
  });
  if (!sameKeyHash(keyHash, credential?.keyHash)) return { error: { message: "Invalid API key", status: 401 } };

  const noShop = { error: { message: "No shop with that id for this key", status: 404 } };
  if (credential.shopId && credential.shopId !== shopId) return noShop;

  const found = await prisma.shop.findFirst({
    where: { id: shopId, ...shopAccessWhere(credential.userId) },
    select: { id: true, name: true, ownerId: true, members: { where: { userId: credential.userId }, select: { role: true }, take: 1 } },
  });
  if (!found) return noShop;
  // A member's key delivers orders, so it needs a role that may handle deliveries (a viewer's or editor's key
  // could otherwise mark orders delivered that the dashboard would not let them touch). Checked on every request,
  // so a role changed later applies to keys made before it.
  if (found.ownerId !== credential.userId && !roleCan(roleOf(found.members?.[0]?.role), "deliveries")) {
    return { error: { message: "This key's team role cannot deliver orders for that shop", status: 403 } };
  }
  const shop = { id: found.id, name: found.name };

  return { shop, userId: credential.userId, credentialId: credential.id };
}

// "Last seen" only needs minute precision, so a plugin polling every few seconds writes it once a minute per key
// and shop within one instance, not twice per poll.
const SEEN_EVERY_MS = 60 * 1000;
const lastSeen = new Map();

/** Call after the rate limit, so throttled requests do not count as "last seen". */
export function markPluginSeen(auth, { now = new Date(), memo = lastSeen } = {}) {
  if (!auth?.shop?.id || !auth.credentialId) return;
  const key = `${auth.credentialId}\n${auth.shop.id}`;
  const at = now.getTime();
  if (at - (memo.get(key) ?? 0) < SEEN_EVERY_MS) return;
  if (memo.size >= 10000) memo.clear();
  memo.set(key, at);
  const seenAt = now;
  prisma.credential
    .update({ where: { id: auth.credentialId }, data: { lastUsedAt: seenAt } })
    .catch(() => {});
  prisma.shop
    .update({ where: { id: auth.shop.id }, data: { lastPluginAt: seenAt } })
    .catch(() => {});
}

// A heartbeat is written at most once a minute per server, so a plugin polling every few seconds costs one row
// write a minute, not one per poll. The in-memory note skips the database entirely within one instance; the
// condition in the upsert keeps other instances from writing again inside the same minute.
export const HEARTBEAT_EVERY_MS = 60 * 1000;
export const MAX_SERVER_NAME = 100;
// Never part of a server address, so a name with one of these is not a server.
const NOT_A_SERVER_NAME = /[\u0000-\u001f\u007f<>"'`]/;
// Every distinct ?ip= value becomes a row, so one key cannot grow the table without bound.
export const MAX_SERVERS_PER_SHOP = 100;
const MAX_REMEMBERED = 5000;
const lastBeat = new Map();

const COUNT = /^\d{1,6}$/;
const PLATFORM = /^[A-Za-z0-9][A-Za-z0-9 ._()+/-]{0,39}$/;
const VERSION = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,31}$/;

function count(raw) {
  if (typeof raw !== "string" || !COUNT.test(raw)) return null;
  const value = Number(raw);
  return value <= 100000 ? value : null;
}

function text(raw, pattern) {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  return pattern.test(value) ? value : null;
}

/**
 * The optional facts a newer plugin adds to its poll: players, max_players, platform, version. The current plugin
 * sends none of them, and a malformed value is dropped on its own instead of failing the poll.
 */
export function heartbeatStats(params) {
  const get = (name) => (typeof params?.get === "function" ? params.get(name) : null);
  let players = count(get("players"));
  let maxPlayers = count(get("max_players"));
  if (players != null && maxPlayers != null && players > maxPlayers && maxPlayers > 0) players = null;
  return { players, maxPlayers, platform: text(get("platform"), PLATFORM), version: text(get("version"), VERSION) };
}

/**
 * Notes that a game server polled: one row per shop and ?ip= value ("" for a plugin without serverInternalIp).
 * Never throws and never blocks delivery: any failure is swallowed. Resolves true when a row was written.
 */
export async function recordHeartbeat(auth, server, stats = {}, { db = prisma, now = new Date(), memo = lastBeat } = {}) {
  try {
    const shopId = auth?.shop?.id;
    if (!shopId) return false;
    const name = typeof server === "string" ? server.trim() : "";
    if (name.length > MAX_SERVER_NAME || NOT_A_SERVER_NAME.test(name)) return false;
    const key = `${shopId}\n${name}`;
    const at = now.getTime();
    if (at - (memo.get(key) ?? 0) < HEARTBEAT_EVERY_MS) return false;
    if (memo.size >= MAX_REMEMBERED) memo.clear();
    memo.set(key, at);

    const cutoff = new Date(at - HEARTBEAT_EVERY_MS);
    const players = Number.isInteger(stats.players) ? stats.players : null;
    const maxPlayers = Number.isInteger(stats.maxPlayers) ? stats.maxPlayers : null;
    const platform = typeof stats.platform === "string" ? stats.platform : null;
    const version = typeof stats.version === "string" ? stats.version : null;
    const credentialId = typeof auth.credentialId === "string" ? auth.credentialId : null;
    // The cap check and the insert run under a per-store lock, so parallel polls from new servers cannot each see
    // room for one more and together pass the cap. Statements after the lock see rows committed before it.
    const upsert = (tx) => tx.$executeRaw`
      INSERT INTO "quicksystems"."plugin_servers"
        ("shopId", "server", "firstSeenAt", "lastSeenAt", "players", "maxPlayers", "platform", "pluginVersion", "credentialId")
      SELECT ${shopId}::text, ${name}::text, ${now}::timestamp(3), ${now}::timestamp(3), ${players}::int, ${maxPlayers}::int, ${platform}::text, ${version}::text, ${credentialId}::text
      WHERE EXISTS (SELECT 1 FROM "quicksystems"."plugin_servers" WHERE "shopId" = ${shopId}::text AND "server" = ${name}::text)
         OR (SELECT count(*) FROM "quicksystems"."plugin_servers" WHERE "shopId" = ${shopId}::text) < ${MAX_SERVERS_PER_SHOP}::int
      ON CONFLICT ("shopId", "server") DO UPDATE SET
        "lastSeenAt" = EXCLUDED."lastSeenAt",
        "players" = EXCLUDED."players",
        "maxPlayers" = EXCLUDED."maxPlayers",
        "platform" = COALESCE(EXCLUDED."platform", "plugin_servers"."platform"),
        "pluginVersion" = COALESCE(EXCLUDED."pluginVersion", "plugin_servers"."pluginVersion"),
        "credentialId" = COALESCE(EXCLUDED."credentialId", "plugin_servers"."credentialId")
      WHERE "plugin_servers"."lastSeenAt" < ${cutoff}::timestamp(3)`;
    const written = typeof db.$transaction === "function"
      ? await db.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quickshop:plugin-servers:${shopId}`}))`;
          return upsert(tx);
        })
      : await upsert(db);
    return Number(written) > 0;
  } catch {
    return false;
  }
}
