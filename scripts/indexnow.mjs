// Tells IndexNow (Bing, Yandex, Seznam, Naver) about this site's own pages. Run it by hand after a deploy
// that changed them: npm run indexnow. It is not part of the build, and customers' stores are never submitted.

import { readdir, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export const SITE = "https://quickshop.kotelek.dev";
// The platform's own pages. The stores have their own files under /sitemaps/stores/, which this never reads.
export const SITEMAP = `${SITE}/sitemaps/platform.xml`;
export const ENDPOINT = "https://api.indexnow.org/indexnow";
const PUBLIC = new URL("../public/", import.meta.url);

/** The key: the one public/<32 hex characters>.txt, whose content is its own name. */
export async function readKey(dir = PUBLIC) {
  const files = (await readdir(dir)).filter((name) => /^[0-9a-f]{32}\.txt$/.test(name));
  if (files.length !== 1) throw new Error(`Expected one IndexNow key file in public/, found ${files.length}`);
  const key = files[0].slice(0, -4);
  if ((await readFile(new URL(files[0], dir), "utf8")).trim() !== key) throw new Error(`public/${files[0]} must contain its own name`);
  return key;
}

/** The sitemap's page addresses on this host, without any store page. */
export function platformUrls(xml) {
  const host = new URL(SITE).host;
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url.trim().replaceAll("&amp;", "&"));
  return [...new Set(urls)].filter((url) => {
    const { host: urlHost, pathname } = new URL(url);
    return urlHost === host && !/^\/shop(\/|$)/.test(pathname);
  });
}

export function submission(key, urlList) {
  return { host: new URL(SITE).host, key, keyLocation: `${SITE}/${key}.txt`, urlList };
}

async function fetchText(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}

async function main() {
  const key = await readKey();
  const body = submission(key, platformUrls(await fetchText(SITEMAP)));
  if (!body.urlList.length) throw new Error(`${SITEMAP} lists no pages`);
  if ((await fetchText(body.keyLocation)).trim() !== key) throw new Error(`${body.keyLocation} does not return the key. Deploy it first.`);
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`IndexNow answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  console.log(`IndexNow accepted ${body.urlList.length} URLs (${response.status})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
