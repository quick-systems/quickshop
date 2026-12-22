import { STOREFRONT_CSS } from "@/lib/storefront-css";
import { protectionCss } from "@/lib/storefront-protect";
import { appearanceCss } from "@/lib/shop-appearance";
import { checkCustomCss, safeThemeCss, storeRootProps, themeCss } from "@/lib/theme-css";
import { WIDGETS_CSS } from "@/lib/store-widgets-css";
import { catalogOptions, storefrontSections } from "@/lib/storefront-theme";

export const FONT_FILES = {
  editorial: "/fonts/fraunces-latin.woff2",
  grotesk: "/fonts/space-grotesk-latin.woff2",
  condensed: "/fonts/oswald-latin.woff2",
  slab: "/fonts/roboto-slab-latin.woff2",
  technical: "/fonts/jetbrains-mono-latin.woff2",
  pixel: "/fonts/pixelify-sans-latin.woff2",
};

// The heading font loads through its @font-face (globals.css) when the page uses it. The store does not
// preload it: with font-display swap the title paints in the fallback first, and on a throttled phone a
// preload only competed with the page's own files (Ink: LCP about 1000 ms with it, 880 ms without, same CLS).
export function headingFontFile(theme) {
  const typography = theme?.tokens?.typography ?? {};
  const family = typography.headingFamily ?? typography.family;
  return typeof family === "string" && Object.hasOwn(FONT_FILES, family) ? FONT_FILES[family] : null;
}

// The owner's own CSS (Network plan), checked by the same rules as theme CSS and scoped the same way. It comes
// after the theme and the look settings and before the protection rules, which it can never override.
function ownCss(css) {
  if (typeof css !== "string" || !css.trim()) return "";
  const checked = checkCustomCss(css);
  return checked.ok && checked.rendered && safeThemeCss(checked.rendered) !== null ? `${checked.rendered}\n` : "";
}

/** customCss: the store's own CSS, only when it should render (see liveCustomCss in store-widgets.js). */
export function storefrontLook(theme, { customCss = "" } = {}) {
  const root = storeRootProps(theme);
  const own = ownCss(customCss);
  // The footer's readable colors follow the store's own background too, when its CSS sets one.
  const protectedTheme = own && theme ? { ...theme, customCss: `${theme.customCss ?? ""}\n${customCss}` } : theme;
  return {
    css: `${STOREFRONT_CSS}${WIDGETS_CSS}${themeCss(theme)}\n${appearanceCss(theme)}${own}${protectionCss(protectedTheme)}`,
    className: root.className,
    attributes: root.attributes,
    sections: storefrontSections(theme),
    catalog: catalogOptions(theme),
    heroStyle: theme?.layout?.hero?.style ?? "gradient",
  };
}
