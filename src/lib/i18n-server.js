import { cache } from "react";

import { PL_MESSAGES } from "@/content/i18n/pl";
import { panelLang } from "@/lib/home-lang";
import { getHomeLang } from "@/lib/home-lang-server";
import { createT } from "@/lib/i18n";

// The dashboard's language on the server: the homepage's choice (cookie, country, browser), read in English
// when the homepage speaks a language the dashboard does not.
export const getPanelLang = cache(async () => panelLang(await getHomeLang()));

export const getT = cache(async () => {
  const lang = await getPanelLang();
  return createT(lang, lang === "pl" ? PL_MESSAGES : null);
});
