import { revalidatePath, revalidateTag } from "next/cache";

// Every cached list of themes (the homepage themes, in homepage-themes.js) carries this tag.
export const THEME_LIST_TAG = "themes";

// The catalog changed: the next request reads the theme list again instead of a cached one. A sync or a
// review is not a Server Action, so the tag expires at once rather than serving the old list once more.
export function forgetThemeList() {
  try {
    revalidateTag(THEME_LIST_TAG, { expire: 0 });
    revalidatePath("/app/themes");
    return true;
  } catch {
    return false;
  }
}

export function forgetThemePages(slug) {
  if (typeof slug !== "string" || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(slug)) return;
  try {
    // Next tags a cached page with its route segments (live/[id], not live/ink) and its own URL, so
    // "live/ink" as a layout matches nothing and the URL alone leaves the palette pages under it. The
    // live segment as a layout reaches every theme and palette preview, as the showcase one does.
    revalidatePath("/shop/theme-preview/live", "layout");
    revalidatePath("/shop/theme-preview/showcase", "layout");
  } catch {
    return;
  }
  forgetThemeList();
}
