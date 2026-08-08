/**
 * What counts as money the seller actually kept.
 *
 * A refunded order is money that went back to the buyer, so it has no business
 * in an earnings total. The admin report draws this line (see `admin-stats.js`)
 * and so does quickpay's dashboard; the seller-facing endpoints now draw it in
 * the same place, from the same predicate, so none of them can disagree.
 *
 * Refunds are all-or-nothing today: `Order.refundedAt` is a timestamp with no
 * companion amount, and the refund endpoint always refunds the full payment
 * intent. If partial refunds ever land, this is the spot that has to learn
 * about them.
 */
export const NOT_REFUNDED = { refundedAt: null };

/** Orders that earned a seller money: theirs, and not handed back. */
export function keptOrdersForOwner(ownerId) {
  return { shop: { ownerId }, ...NOT_REFUNDED };
}

/** Orders that earned a shop money. */
export function keptOrdersForShop(shopId) {
  return { shopId, ...NOT_REFUNDED };
}
