// Every marketing page: its address, language, translation, title and description, and where
// it sits in the site. The pages read their metadata from here (src/lib/marketing-seo.js), the
// sitemap list in src/lib/marketing-pages.js is built from it, and the tests check it.
// Keyword targets per page: docs/seo/keyword-map.md.

import { BLOG_PUBLISHED, POSTS } from "@/content/marketing/blog";
import { GUIDE_PL, GUIDE_PL_PUBLISHED } from "@/content/marketing/guide-pl";

export const MARKETING_UPDATED = "2026-12-22";

const HOME = { en: { name: "quickshop", path: "/" }, pl: { name: "quickshop", path: "/" } };

export const LANDING_PAGES = [
  {
    id: "server-store",
    path: "/minecraft-server-store",
    lang: "en",
    alternates: { pl: "/pl/itemshop-minecraft" },
    title: "Minecraft server store, paid to your own Stripe - quickshop",
    description:
      "Open a store for your Minecraft server in minutes. Sell ranks, keys and items, get paid straight to your own Stripe account and deliver every purchase in game with one plugin.",
    crumb: "Minecraft server store",
    changeFrequency: "monthly",
    priority: 0.9,
  },
  {
    id: "donation-store",
    path: "/minecraft-donation-store",
    lang: "en",
    title: "Minecraft donation store within Mojang's rules - quickshop",
    description:
      "Take donations and sell cosmetic ranks on your Minecraft server within Mojang's usage guidelines: what you may sell, what you must show, and a store that handles receipts.",
    crumb: "Minecraft donation store",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    id: "features",
    path: "/features",
    lang: "en",
    title: "Features of a quickshop Minecraft server store",
    description:
      "Everything a quickshop Minecraft store includes: live themes, Stripe checkout with local payment methods, a delivery plugin for Spigot, Paper, Folia and Velocity, and custom domains.",
    crumb: "Features",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    id: "custom-domains",
    path: "/features/custom-domains",
    lang: "en",
    parent: "features",
    title: "Custom domain for your Minecraft store - quickshop",
    description:
      "Open your Minecraft store on shop.yourserver.net. Add two DNS records, click Check DNS and the HTTPS certificate is issued on the first visit. Included on Pro and Network.",
    crumb: "Custom domains",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    id: "stripe-payments",
    path: "/features/stripe-payments",
    lang: "en",
    parent: "features",
    title: "Stripe payments for Minecraft server stores - quickshop",
    description:
      "Players pay on Stripe Checkout with cards, Apple Pay, Google Pay, BLIK, iDEAL and more. Every charge is created on your own Stripe account and paid out to your bank by Stripe.",
    crumb: "Stripe payments",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    id: "minecraft-plugin",
    path: "/features/minecraft-plugin",
    lang: "en",
    parent: "features",
    title: "Minecraft store plugin for Spigot, Paper and Velocity - quickshop",
    description:
      "One plugin jar delivers paid orders on Spigot and Paper 1.8.8+, Folia 1.20.1+ and Velocity. Each order is claimed once, offline buyers are handled, and networks route by server.",
    crumb: "Minecraft plugin",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    id: "pricing",
    path: "/pricing",
    lang: "en",
    alternates: { pl: "/pl/cennik" },
    title: "Pricing: free to start, fees from 0% - quickshop",
    description:
      "Compare the Free, Pro and Network plans for your Minecraft store: platform fee per sale, monthly price in USD, EUR or PLN, shops, sales charts, premium themes and custom domains.",
    crumb: "Pricing",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    id: "migrate",
    path: "/migrate",
    lang: "en",
    title: "Move from Tebex or CraftingStore to quickshop",
    description:
      "Import your Tebex or CraftingStore packages into quickshop in a few minutes, add their commands, install the plugin and switch over without losing a day of sales.",
    crumb: "Move from Tebex or CraftingStore",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    id: "compare-tebex",
    path: "/compare/tebex",
    lang: "en",
    title: "quickshop vs Tebex: fees, payouts and merchant of record",
    description:
      "A neutral, sourced comparison of quickshop and Tebex for Minecraft server stores: platform fees, plan prices, merchant of record, payouts and custom domains, checked December 2026.",
    crumb: "quickshop vs Tebex",
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    id: "blog",
    path: "/blog",
    lang: "en",
    title: "Minecraft server store guides - quickshop blog",
    description:
      "Practical guides for Minecraft server owners: create a server store, sell ranks with automatic delivery, connect Stripe, use a custom domain, price ranks and sell across a network.",
    crumb: "Blog",
    changeFrequency: "weekly",
    priority: 0.6,
  },
  {
    id: "pl-server-store",
    path: "/pl/itemshop-minecraft",
    lang: "pl",
    alternates: { en: "/minecraft-server-store" },
    title: "Itemshop Minecraft na serwer: start bez abonamentu, BLIK - quickshop",
    description:
      "Załóż itemshop Minecraft na swój serwer bez abonamentu. Sprzedawaj rangi, klucze i przedmioty, przyjmuj BLIK i Przelewy24 na własne konto Stripe, a plugin wyda zakup w grze.",
    crumb: "Itemshop Minecraft",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    id: "pl-pricing",
    path: "/pl/cennik",
    lang: "pl",
    alternates: { en: "/pricing" },
    title: "Cennik quickshop: start za darmo, prowizja od 0%",
    description:
      "Porównaj plany Free, Pro i Network dla sklepu serwera Minecraft: prowizja od sprzedaży, cena w PLN, EUR lub USD, liczba sklepów, wykresy sprzedaży, motywy premium i własna domena.",
    crumb: "Cennik",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    id: "pl-guide-itemshop",
    path: "/pl/jak-zrobic-itemshop-minecraft",
    lang: "pl",
    parent: "pl-server-store",
    type: "article",
    alternates: { en: "/blog/how-to-create-a-minecraft-server-store" },
    title: "Jak zrobić itemshop Minecraft za darmo (krok po kroku) - quickshop",
    headline: GUIDE_PL.title,
    description:
      "Poradnik: jak zrobić itemshop na serwer Minecraft bez abonamentu. Zakładasz sklep, łączysz Stripe z BLIK, dodajesz rangi z komendami i instalujesz plugin, który sam wydaje zakupy.",
    crumb: "Jak zrobić itemshop",
    published: GUIDE_PL_PUBLISHED,
    modified: GUIDE_PL_PUBLISHED,
    changeFrequency: "yearly",
    priority: 0.6,
  },
];

export const BLOG_PAGES = POSTS.map((post) => ({
  id: `blog/${post.slug}`,
  path: `/blog/${post.slug}`,
  lang: "en",
  parent: "blog",
  type: "article",
  title: `${post.title} - quickshop`,
  headline: post.title,
  description: post.description,
  crumb: post.title,
  ...(post.alternates ? { alternates: post.alternates } : {}),
  published: post.published ?? BLOG_PUBLISHED,
  modified: post.modified ?? post.published ?? BLOG_PUBLISHED,
  changeFrequency: "yearly",
  priority: 0.5,
}));

export const MARKETING_PAGE_LIST = [...LANDING_PAGES, ...BLOG_PAGES];

export function marketingPage(id) {
  const page = MARKETING_PAGE_LIST.find((entry) => entry.id === id);
  if (!page) throw new Error(`Unknown marketing page: ${id}`);
  return page;
}

/** Home, then each parent, then the page: [{ name, path }]. */
export function breadcrumbsFor(page) {
  const trail = [page];
  let current = page;
  while (current.parent) {
    current = marketingPage(current.parent);
    trail.unshift(current);
  }
  return [HOME[page.lang] ?? HOME.en, ...trail.map((entry) => ({ name: entry.crumb, path: entry.path }))];
}
