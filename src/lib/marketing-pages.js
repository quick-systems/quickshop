// The marketing pages for the platform sitemap, in the shape of src/lib/platform-sitemap-pages.js:
// { path, changeFrequency, priority, lastModified, alternates }. Paths are relative to the site;
// alternates.languages maps each hreflang to a path, x-default included, for pages with a translation.

import { MARKETING_PAGE_LIST, MARKETING_UPDATED } from "@/content/marketing/pages";
import { languageAlternates } from "@/lib/marketing-seo";

export const MARKETING_PAGES = MARKETING_PAGE_LIST.map((page) => {
  const languages = languageAlternates(page);
  return {
    path: page.path,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
    lastModified: page.modified ?? page.published ?? MARKETING_UPDATED,
    ...(languages ? { alternates: { languages } } : {}),
  };
});

export default MARKETING_PAGES;
