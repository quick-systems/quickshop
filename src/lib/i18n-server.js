import { cache } from "react";

import { loadMessages } from "@/content/i18n";
import { panelLang } from "@/lib/home-lang";
import { getHomeLang } from "@/lib/home-lang-server";
import { createT } from "@/lib/i18n";

// The dashboard's language on the server: the homepage's choice (cookie, country, browser).
export const getPanelLang = cache(async () => panelLang(await getHomeLang()));

export const getT = cache(async () => {
  const lang = await getPanelLang();
  return createT(lang, await loadMessages(lang));
});
