import { publicPaletteCovers, publicPreviews } from "@/lib/theme-previews";
import { paletteSummary } from "@/lib/theme-schema";
import { hasProThemes } from "@/lib/plans";

const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export const THEME_ROW_SELECT = { id: true, name: true, author: true, image: true, data: true, proOnly: true, status: true, visibility: true, previewStatus: true };

const LISTABLE_PREVIEWS = new Set(["ready", "stale", "legacy"]);

export function hasPreviews(row) {
  if (!row) return false;
  if (row.previewStatus === undefined || row.previewStatus === null) return true;
  if (LISTABLE_PREVIEWS.has(row.previewStatus)) return true;
  return isPlain(row.data) && Array.isArray(row.data.previews) && row.data.previews.length > 0;
}

export function isRetired(row) {
  return row?.status === "retired" || (isPlain(row?.data) && row.data.retired === true);
}

export function isOffered(row) {
  return Boolean(row) && !isRetired(row) && (row.status ?? "published") === "published" && row.visibility !== "hidden";
}

export function isListed(row) {
  return isOffered(row) && (row.visibility ?? "public") === "public" && hasPreviews(row);
}

/** plan is a plan id or the user row, whose grant counts as well. */
export function canUseFullTheme(row, plan) {
  return !row.proOnly || hasProThemes(plan);
}

export function themePaletteList(data) {
  const definition = isPlain(data) && isPlain(data.definition) ? data.definition : null;
  if (!definition || !Array.isArray(definition.palettes)) return paletteSummary(definition ?? {}).slice(0, 1);
  return paletteSummary(definition);
}

export function publicTheme(row, plan) {
  const data = isPlain(row.data) ? row.data : {};
  const meta = {
    author: typeof data.author === "string" ? data.author : row.author ?? null,
    version: typeof data.version === "string" ? data.version : null,
    description: typeof data.description === "string" ? data.description : null,
    tags: Array.isArray(data.tags) ? data.tags.filter((tag) => typeof tag === "string").slice(0, 8) : [],
  };
  const full = canUseFullTheme(row, plan);
  const palettes = themePaletteList(data);
  return {
    id: row.id,
    name: row.name,
    author: row.author ?? meta.author,
    image: row.image ?? null,
    previews: publicPreviews(data.previews),
    palettes,
    paletteCovers: publicPaletteCovers(data.paletteCovers, palettes.map((palette) => palette.id)),
    proOnly: Boolean(row.proOnly),
    retired: isRetired(row),
    listed: isListed(row),
    locked: !full,
    // Premium theme sources (tokens, custom CSS) never leave the server, on any plan:
    // the storefront renders them server-side and the dashboard needs only the meta.
    data: full && !row.proOnly ? { ...data, ...meta } : meta,
  };
}
