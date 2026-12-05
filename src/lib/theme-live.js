import { LIVE_PATH, livePreviewPath } from "@/lib/gallery";
import { isListed } from "@/lib/theme-public";
import { applyPalette, hasPalette, themeFromData } from "@/lib/theme-schema";

export { LIVE_PATH, livePreviewPath };

const THEME_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export function liveThemeSelect() {
  return { id: true, name: true, data: true, proOnly: true, status: true, visibility: true };
}

export function validLiveId(id) {
  return typeof id === "string" && THEME_ID.test(id);
}

export function liveTheme(row, palette = null) {
  if (!isListed(row)) return null;
  const theme = themeFromData(row.data);
  if (palette !== null && palette !== "default" && !hasPalette(theme, palette)) return null;
  return applyPalette(theme, palette);
}
