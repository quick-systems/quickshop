import { revalidatePath } from "next/cache";

export function forgetThemePages(slug) {
  if (typeof slug !== "string" || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(slug)) return;
  try {
    revalidatePath(`/shop/theme-preview/live/${slug}`, "layout");
    revalidatePath("/shop/theme-preview/showcase", "layout");
    revalidatePath("/app/themes");
  } catch {
    return;
  }
}
