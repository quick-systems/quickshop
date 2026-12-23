import { DEMO_IMAGES } from "@/lib/theme-preview";

// The picture of a product as the storefront shows it: an https address (http too where secure is false, as the
// catalog cards always allowed), or one of the demo store's own pictures. Anything else shows the placeholder.
export function productImage(url, { secure = false } = {}) {
  if (typeof url !== "string") return null;
  if ((secure ? /^https:\/\//i : /^https?:\/\//i).test(url)) return url;
  return url.startsWith(`${DEMO_IMAGES}/`) && /^[a-z0-9/_-]+\.png$/i.test(url) ? url : null;
}
