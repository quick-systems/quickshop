import { LOW_STOCK, productBadges } from "@/lib/storefront-cart";

// What a product card and a product page both say about a product beyond its name and price: badges, how many are
// left and what a bundle includes. Plain markup without hooks, so the server-rendered product page and the client
// catalog share it and say the same thing.

const BADGE_CLASS = { sale: "sale", soldOut: "sold-out", new: "new", popular: "popular", limited: "limited", bestValue: "best-value" };
const BADGE_TEXT = { soldOut: "soldOut", sale: "badgeSale", new: "badgeNew", popular: "badgePopular", limited: "badgeLimited", bestValue: "badgeBestValue" };

function badgeText(badge, t) {
  if (badge.text) return badge.text;
  if (badge.kind === "sale" && badge.percent) return t("saleOff", { percent: badge.percent });
  return t(BADGE_TEXT[badge.kind] ?? "badgeSale");
}

export function ProductBadges({ product, t }) {
  const badges = productBadges(product).filter((badge) => BADGE_CLASS[badge.kind]);
  if (!badges.length) return null;
  return (
    <ul className="qs-badges">
      {badges.map((badge) => (
        <li key={badge.kind} className={`qs-badge qs-badge-${BADGE_CLASS[badge.kind]}`}>
          {badgeText(badge, t)}
        </li>
      ))}
    </ul>
  );
}

/** "Only 3 left" while stock is low; a sold out product says so on its badge and its button instead. */
export function StockNote({ product, t }) {
  const left = product?.stockLeft;
  if (!Number.isInteger(left) || left < 1 || left > LOW_STOCK) return null;
  return <p className="qs-stock">{t("onlyLeft", { count: left })}</p>;
}

export function BundleIncludes({ product, t }) {
  const parts = Array.isArray(product?.includes) ? product.includes : [];
  if (!parts.length) return null;
  const items = parts.map((part) => (part.quantity > 1 ? `${part.quantity}x ${part.name}` : part.name)).join(", ");
  return <p className="qs-includes">{t("includes", { items })}</p>;
}
