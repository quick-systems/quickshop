import { STOREFRONT_CSS } from "@/lib/storefront-css";
import { protectionCss } from "@/lib/storefront-protect";
import { appearanceCss } from "@/lib/shop-appearance";
import { storeRootProps, themeCss } from "@/lib/theme-css";
import { catalogOptions, storefrontSections } from "@/lib/storefront-theme";

export const FONT_FILES = {
  editorial: "/fonts/fraunces-latin.woff2",
  grotesk: "/fonts/space-grotesk-latin.woff2",
  condensed: "/fonts/oswald-latin.woff2",
  slab: "/fonts/roboto-slab-latin.woff2",
  technical: "/fonts/jetbrains-mono-latin.woff2",
  pixel: "/fonts/pixelify-sans-latin.woff2",
};

export function headingFontFile(theme) {
  const typography = theme?.tokens?.typography ?? {};
  const family = typography.headingFamily ?? typography.family;
  return typeof family === "string" && Object.hasOwn(FONT_FILES, family) ? FONT_FILES[family] : null;
}

export function storefrontLook(theme) {
  const root = storeRootProps(theme);
  return {
    css: `${STOREFRONT_CSS}${themeCss(theme)}\n${appearanceCss(theme)}${protectionCss(theme)}`,
    className: root.className,
    attributes: root.attributes,
    sections: storefrontSections(theme),
    catalog: catalogOptions(theme),
    heroStyle: theme?.layout?.hero?.style ?? "gradient",
    font: headingFontFile(theme),
  };
}
