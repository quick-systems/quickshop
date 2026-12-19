import { cache } from "react";
import { cookies, headers } from "next/headers";

import { HOME_LANG_COOKIE, pickHomeLang } from "@/lib/home-lang";

export const getHomeLang = cache(async () => {
  const [jar, list] = await Promise.all([cookies(), headers()]);
  return pickHomeLang({
    cookie: jar.get(HOME_LANG_COOKIE)?.value,
    country: list.get("x-vercel-ip-country"),
    acceptLanguage: list.get("accept-language"),
  });
});
