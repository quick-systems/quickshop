import { formatMoney } from "@/lib/currencies";
import { publicMotd } from "@/lib/motd";

export const PREVIEW_SHOP_ID = "theme-preview";

const CURRENCY = "USD";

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

const PRODUCTS = [
  { id: "prod_vip", name: "VIP rank", price: 4.99, categoryId: "cat_ranks" },
  { id: "prod_mvp", name: "MVP rank", price: 9.99, categoryId: "cat_ranks" },
  { id: "prod_legend", name: "Legend rank", price: 19.99, categoryId: "cat_ranks" },
  { id: "prod_key_vote", name: "Vote key x5", price: 1.49, categoryId: "cat_keys" },
  { id: "prod_key_epic", name: "Epic key", price: 2.99, categoryId: "cat_keys" },
  { id: "prod_trail", name: "Particle trail", price: 3.49, categoryId: "cat_cosmetics" },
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
      icon: null,
      categoryId: product.categoryId,
      price: product.price,
      priceLabel: formatMoney(product.price, CURRENCY),
    })),
    topBuyers: TOP_BUYERS.map((buyer) => ({ nickname: buyer.nickname, total: formatMoney(buyer.total, CURRENCY) })),
    players: { online: 128 },
    motd: publicMotd(MOTD),
  };
}
