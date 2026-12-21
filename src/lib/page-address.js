// The proxy passes a page's own address on to the root layout under this request header
// (the layout cannot see the address it renders). Kept apart from document-lang.js so the
// proxy does not bundle the page copy that module reads.
export const PAGE_HEADER = "x-qs-page";

/** The address the proxy passed on, or null when there is none or it is not a path. */
export function pageAddress(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  try {
    const url = new URL(value, "http://page.invalid");
    return { pathname: url.pathname, lang: url.searchParams.get("lang") };
  } catch {
    return null;
  }
}
