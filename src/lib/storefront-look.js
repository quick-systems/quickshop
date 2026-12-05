import { STOREFRONT_CSS } from "@/lib/storefront-css";
import { protectionCss } from "@/lib/storefront-protect";
import { storeRootProps, themeCss } from "@/lib/theme-css";
import { catalogOptions, storefrontSections } from "@/lib/storefront-theme";

export function storefrontLook(theme) {
  const root = storeRootProps(theme);
  return {
    css: `${STOREFRONT_CSS}${themeCss(theme)}\n${protectionCss(theme)}`,
    className: root.className,
    attributes: root.attributes,
    sections: storefrontSections(theme),
    catalog: catalogOptions(theme),
    heroStyle: theme?.layout?.hero?.style ?? "gradient",
  };
}
