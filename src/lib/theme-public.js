import { publicPreviews } from "@/lib/theme-previews";

const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export const THEME_ROW_SELECT = { id: true, name: true, author: true, image: true, data: true, proOnly: true, status: true, visibility: true };

export function isRetired(row) {
  return row?.status === "retired" || (isPlain(row?.data) && row.data.retired === true);
}

export function isOffered(row) {
  return Boolean(row) && !isRetired(row) && (row.status ?? "published") === "published" && row.visibility !== "hidden";
}

export function isListed(row) {
  return isOffered(row) && (row.visibility ?? "public") === "public";
}

export function canUseFullTheme(row, accountType) {
  return !row.proOnly || accountType === "PRO";
}

export function publicTheme(row, accountType) {
  const data = isPlain(row.data) ? row.data : {};
  const meta = {
    author: typeof data.author === "string" ? data.author : row.author ?? null,
    version: typeof data.version === "string" ? data.version : null,
    description: typeof data.description === "string" ? data.description : null,
    tags: Array.isArray(data.tags) ? data.tags.filter((tag) => typeof tag === "string").slice(0, 8) : [],
  };
  const full = canUseFullTheme(row, accountType);
  return {
    id: row.id,
    name: row.name,
    author: row.author ?? meta.author,
    image: row.image ?? null,
    previews: publicPreviews(data.previews),
    proOnly: Boolean(row.proOnly),
    retired: isRetired(row),
    locked: !full,
    data: full ? { ...data, ...meta } : meta,
  };
}
