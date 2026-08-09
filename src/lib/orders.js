export const NOT_REFUNDED = { refundedAt: null };

/** Orders that earned a seller money: theirs, and not handed back. */
export function keptOrdersForOwner(ownerId) {
  return { shop: { ownerId }, ...NOT_REFUNDED };
}

/** Orders that earned a shop money. */
export function keptOrdersForShop(shopId) {
  return { shopId, ...NOT_REFUNDED };
}
