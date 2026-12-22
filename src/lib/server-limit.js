// The serversPerShop limit for server modes. A server is a distinct internal address on a store's modes. Only a save
// that adds a new address is checked: a store over its limit (from a bigger plan) keeps every mode, editing a mode
// without changing its address always works, and clearing an address always works.
import { limitCheck, routesTo, serverCount, shopOwner } from "@/lib/entitlements";

// Saves that add a server address serialise per store, so two at once cannot both take the last free server.
export const serverLock = (tx, shopId) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quickshop:servers:${shopId}`}))`;

/**
 * Null when the store may route to address, else the plan denial. An address it already routes to adds no server,
 * so it always passes; this only refuses a new address past serversPerShop. exceptCategoryId leaves out the mode
 * being edited, whose old address the save gives up.
 */
export async function serverDenial(tx, shopId, address, exceptCategoryId = null) {
  if (!address || (await routesTo(shopId, address, tx, exceptCategoryId))) return null;
  const owner = await shopOwner(shopId, tx);
  return limitCheck(owner, "serversPerShop", await serverCount(shopId, tx, exceptCategoryId));
}
