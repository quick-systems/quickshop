import { SPLIT_MARKER, rerouteParts } from "@/lib/order-delivery";

function orderProductIds(order) {
  const fromItems = Array.isArray(order.items) ? order.items.map((item) => item?.productId).filter((id) => typeof id === "string") : [];
  if (fromItems.length) return fromItems;
  return order.productId ? [order.productId] : [];
}

/**
 * When a server mode's internal address changes, its waiting orders follow it,
 * in the caller's transaction. Only orders no plugin has claimed are touched:
 * undelivered and unrefunded, and for a split order only the parts still
 * waiting. If another mode of the shop still uses the old address, a whole
 * order moves only when every product in it belongs to this mode. Orders of a
 * mode that had no address carry none and stay deliverable anywhere.
 * Returns how many orders were re-routed.
 */
export async function rerouteWaitingOrders(tx, { shopId, categoryId, from, to }) {
  if (!from) return 0;
  const target = to || null;
  const waiting = { shopId, delivered: false, refundedAt: null };
  let count = 0;

  const shared = await tx.category.count({ where: { shopId, id: { not: categoryId }, internalIp: from } });
  if (!shared) {
    count += (await tx.order.updateMany({ where: { ...waiting, serverIp: from }, data: { serverIp: target } })).count;
  } else {
    const mine = new Set((await tx.product.findMany({ where: { shopId, categoryId }, select: { id: true } })).map((product) => product.id));
    const candidates = await tx.order.findMany({ where: { ...waiting, serverIp: from }, select: { id: true, items: true, productId: true } });
    const ids = candidates
      .filter((order) => {
        const products = orderProductIds(order);
        return products.length > 0 && products.every((id) => mine.has(id));
      })
      .map((order) => order.id);
    if (ids.length) {
      count += (await tx.order.updateMany({ where: { ...waiting, id: { in: ids }, serverIp: from }, data: { serverIp: target } })).count;
    }
  }

  const split = await tx.order.findMany({
    where: { ...waiting, actions: { contains: SPLIT_MARKER } },
    select: { id: true, actions: true, serverIp: true, claimToken: true },
  });
  for (const order of split) {
    const next = rerouteParts(order, categoryId, from, to || "");
    if (!next) continue;
    const moved = await tx.order.updateMany({ where: { ...waiting, id: order.id, claimToken: order.claimToken }, data: next });
    count += moved.count;
  }
  return count;
}
