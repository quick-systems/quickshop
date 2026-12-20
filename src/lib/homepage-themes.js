import { unstable_cache } from "next/cache";

import { prisma } from "@/lib/prisma";
import { THEME_LIST_TAG } from "@/lib/theme-cache";
import { THEME_ROW_SELECT, isListed, themePaletteList } from "@/lib/theme-public";
import { publicPaletteCovers, publicPreviews } from "@/lib/theme-previews";

const PALETTES = 5;

// Themes the homepage stage offers first, in this order, so the first few look
// unlike each other. Missing or unlisted ones are skipped; the rest follow by name.
export const FEATURED_THEMES = Object.freeze(["aurora", "blocky", "holo", "neon", "fjord", "deco", "sakura", "cyber", "nebula", "forge"]);

const rank = (id) => {
  const index = FEATURED_THEMES.indexOf(id);
  return index === -1 ? FEATURED_THEMES.length : index;
};

function shotsOf(data) {
  const shots = {};
  for (const item of publicPreviews(data?.previews)) shots[item.scene] = { url: item.url, width: item.width, height: item.height };
  return shots;
}

/** Listed themes for the homepage: palettes, the preview screenshots and one cover per palette. */
export function homepageThemeList(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(isListed)
    .map((row) => {
      const palettes = themePaletteList(row.data).slice(0, PALETTES);
      const covers = {};
      for (const cover of publicPaletteCovers(row.data?.paletteCovers, palettes.map((palette) => palette.id))) covers[cover.palette] = cover.url;
      return {
        id: row.id,
        name: row.name,
        author: row.author ?? (typeof row.data?.author === "string" ? row.data.author : null),
        proOnly: Boolean(row.proOnly),
        palettes,
        shots: shotsOf(row.data),
        covers,
      };
    })
    .sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));
}

const cachedThemes = unstable_cache(
  async () => {
    try {
      const rows = await prisma.theme.findMany({ orderBy: { name: "asc" }, select: THEME_ROW_SELECT });
      return homepageThemeList(rows);
    } catch (error) {
      console.error("homepage themes could not be read:", error?.code ?? error?.message ?? error);
      return [];
    }
  },
  ["homepage-themes-v2"],
  { revalidate: 3600, tags: [THEME_LIST_TAG] },
);

export async function homepageThemes() {
  try {
    return await cachedThemes();
  } catch {
    return [];
  }
}
