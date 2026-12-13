import { applyPalette, defaultTheme, themeFromData } from "@/lib/theme-schema";
import { hasProThemes } from "@/lib/plans";

const HERO_SECTIONS = new Set(["info", "network"]);

export function resolveStoreTheme(row, ownerPlan, palette = null) {
  if (!row) return { theme: defaultTheme(), applied: false, reason: "none" };
  if (row.proOnly && !hasProThemes(ownerPlan)) return { theme: defaultTheme(), applied: false, reason: "pro" };
  return { theme: applyPalette(themeFromData(row.data), palette), applied: true, reason: null };
}

export function storefrontSections(theme) {
  const order = Array.isArray(theme?.layout?.sections) && theme.layout.sections.includes("products")
    ? theme.layout.sections
    : ["info", "network", "motd", "products", "categories", "topBuyers"];
  const hero = [];
  let index = 0;
  while (index < order.length && HERO_SECTIONS.has(order[index])) hero.push(order[index++]);
  const body = [];
  let catalogPlaced = false;
  for (const id of order.slice(index)) {
    if (id === "products" || id === "categories") {
      if (catalogPlaced) continue;
      catalogPlaced = true;
      body.push("products");
      continue;
    }
    body.push(id);
  }
  return { hero, body, showCategories: order.includes("categories") };
}

export function catalogOptions(theme) {
  return {
    navigation: theme?.layout?.navigation?.style ?? "cards",
    cardVariant: theme?.components?.productCard?.variant ?? "classic",
    showPriceBadge: theme?.components?.productCard?.showPriceBadge === true,
  };
}
