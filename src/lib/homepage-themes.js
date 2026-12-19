import { unstable_cache } from "next/cache";

import { prisma } from "@/lib/prisma";
import { THEME_ROW_SELECT, isListed, themePaletteList } from "@/lib/theme-public";

const LIMIT = 8;
const PALETTES = 5;

/** Listed themes for the homepage storefront demo: free ones first, each with a few palettes. */
export function homepageThemeList(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(isListed)
    .map((row) => ({
      id: row.id,
      name: row.name,
      author: row.author ?? (typeof row.data?.author === "string" ? row.data.author : null),
      proOnly: Boolean(row.proOnly),
      palettes: themePaletteList(row.data).slice(0, PALETTES),
    }))
    .sort((a, b) => Number(a.proOnly) - Number(b.proOnly) || a.name.localeCompare(b.name))
    .slice(0, LIMIT);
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
  ["homepage-themes-v1"],
  { revalidate: 3600, tags: ["themes"] },
);

export async function homepageThemes() {
  try {
    return await cachedThemes();
  } catch {
    return [];
  }
}
