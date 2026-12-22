import { PAGES_CSS } from "@/lib/storefront-css";

// The two pieces of a store page written as raw text, kept apart from StorefrontView so the theme
// CSS stays its only <style>. Neither carries owner text unescaped: the CSS is a constant, and the
// structured data comes from jsonLd() (store-seo.js), which escapes <, >, & and line separators.

/** Base styles for product links, product pages and the server details block. */
export function PagesStyle() {
  return <style dangerouslySetInnerHTML={{ __html: PAGES_CSS }} />;
}

/** A JSON-LD block. json must be the output of jsonLd(). */
export function StructuredData({ json }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
