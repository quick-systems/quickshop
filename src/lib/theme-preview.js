import { formatMoney } from "@/lib/currencies";
import { publicMotd } from "@/lib/motd";

export const PREVIEW_SHOP_ID = "theme-preview";

const CURRENCY = "USD";

/** Same-origin pictures of the demo products; productImage() accepts this folder next to https addresses. */
export const DEMO_IMAGES = "/demo/items";

/** The product a preview shows when it is asked for the product page (?view=product). */
export const PREVIEW_PRODUCT_ID = "prod_mvp";

const SHOP = {
  id: PREVIEW_SHOP_ID,
  name: "Blockhaven Network",
  logo: "/logo.png",
  currency: CURRENCY,
  networkIp: "play.example.net",
};

const CATEGORIES = [
  { id: "cat_ranks", name: "Ranks", icon: null },
  { id: "cat_keys", name: "Crate keys", icon: null },
  { id: "cat_cosmetics", name: "Cosmetics", icon: null },
];

// Like a real store: every product has a picture (public/demo/items), a short description, and a few carry a
// badge or a sale, so a theme is judged on the cards and product pages shop owners actually get.
const PRODUCTS = [
  { id: "prod_vip", name: "VIP rank", price: 4.99, categoryId: "cat_ranks", image: "vip-rank", description: "Colored name in chat, /kit vip every day and 2 extra homes." },
  { id: "prod_mvp", name: "MVP rank", price: 9.99, compareAt: 12.99, badge: "popular", categoryId: "cat_ranks", image: "mvp-rank", description: "Everything from VIP, plus /fly in the lobby, 5 homes and a monthly crate key.\nThe rank is yours for good and works on every game mode." },
  { id: "prod_legend", name: "Legend rank", price: 19.99, categoryId: "cat_ranks", image: "legend-rank", description: "The top rank: every perk, a custom chat tag and early access to new modes." },
  { id: "prod_key_vote", name: "Vote key x5", price: 1.49, categoryId: "cat_keys", image: "vote-key", description: "Five vote crate keys with a chance at rare tools." },
  { id: "prod_key_epic", name: "Epic key", price: 2.99, categoryId: "cat_keys", image: "epic-key", description: "One epic crate key: enchanted gear, money and cosmetics." },
  { id: "prod_trail", name: "Particle trail", price: 3.49, categoryId: "cat_cosmetics", image: "particle-trail", isNew: true, description: "A sparkling trail that follows you around the lobby." },
];

const TOP_BUYERS = [
  { nickname: "Steve", total: 84.5 },
  { nickname: "Alex", total: 61.2 },
  { nickname: "Notch", total: 40 },
  { nickname: "Herobrine", total: 22.75 },
  { nickname: "Jeb_", total: 9.99 },
];

const MOTD = {
  enabled: true,
  title: "Summer season is live",
  body: "New **skyblock** islands and a fresh *survival* map are open.\nJoin us on Discord for the patch notes.",
  notice: "Payments are processed by Stripe.",
  highlight: { text: "Double vote rewards all weekend", tone: "success" },
  links: [{ label: "Patch notes", url: "https://example.com/patch-notes" }],
};

export function previewSample() {
  return {
    shop: { ...SHOP },
    categories: CATEGORIES.map((category) => ({ ...category })),
    products: PRODUCTS.map((product) => ({
      id: product.id,
      name: product.name,
      icon: `${DEMO_IMAGES}/${product.image}.png`,
      description: product.description,
      categoryId: product.categoryId,
      price: product.price,
      priceLabel: formatMoney(product.price, CURRENCY),
      ...(product.compareAt
        ? { compareAtLabel: formatMoney(product.compareAt, CURRENCY), percentOff: Math.round((1 - product.price / product.compareAt) * 100) }
        : {}),
      ...(product.badge ? { badge: product.badge } : {}),
      ...(product.isNew ? { isNew: true } : {}),
    })),
    topBuyers: TOP_BUYERS.map((buyer) => ({ nickname: buyer.nickname, total: formatMoney(buyer.total, CURRENCY) })),
    players: { online: 128 },
    motd: publicMotd(MOTD),
  };
}

/** "product" when a preview page is asked to show the product page of the demo store, otherwise "home". */
export function previewView(value) {
  return value === "product" ? "product" : "home";
}

/** The demo store's product page: the MVP rank, its category and the rest of the store as related products. */
export function previewDetail(sample) {
  const product = sample.products.find((item) => item.id === PREVIEW_PRODUCT_ID) ?? sample.products[0];
  const others = sample.products.filter((item) => item.id !== product.id);
  const same = others.filter((item) => item.categoryId === product.categoryId);
  const related = [...same, ...others.filter((item) => !same.includes(item))].slice(0, 4).map((item) => ({ ...item, href: "#" }));
  return {
    product,
    catalog: sample.products,
    category: sample.categories.find((category) => category.id === product.categoryId)?.name ?? null,
    related,
  };
}
