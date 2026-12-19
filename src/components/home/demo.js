// Art for the demo catalog in src/lib/theme-preview.js (Blockhaven Network), used by the homepage illustrations.
export const DEMO_ART = {
  prod_vip: "/demo/items/vip-rank.png",
  prod_mvp: "/demo/items/mvp-rank.png",
  prod_legend: "/demo/items/legend-rank.png",
  prod_key_vote: "/demo/items/vote-key.png",
  prod_key_epic: "/demo/items/epic-key.png",
  prod_trail: "/demo/items/particle-trail.png",
};

/** The demo catalog trimmed to what the illustrations need. */
export function demoCatalog(sample) {
  const categories = Object.fromEntries((sample?.categories ?? []).map((category) => [category.id, category.name]));
  return {
    shop: { name: sample?.shop?.name ?? "Blockhaven Network", address: sample?.shop?.networkIp ?? null },
    online: sample?.players?.online ?? null,
    categories: (sample?.categories ?? []).map((category) => category.name),
    products: (sample?.products ?? []).map((product) => ({
      id: product.id,
      name: product.name,
      price: product.priceLabel,
      category: categories[product.categoryId] ?? null,
      art: DEMO_ART[product.id] ?? null,
    })),
  };
}
