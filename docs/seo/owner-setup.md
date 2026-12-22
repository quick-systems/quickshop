# Search engine setup for quickshop.kotelek.dev (owner steps)

Everything here needs the owner's accounts (Google, Microsoft, the DNS provider of kotelek.dev, Vercel). Nothing in this
list is automated by the code. Do the steps after the marketing pages are deployed.

## 1. Google Search Console

Two ways to verify. The Domain property is better: it covers http, https and every subdomain, including any future
ones, and survives redeploys.

### Option A: Domain property with a DNS TXT record (recommended)

1. Open https://search.google.com/search-console and click Add property.
2. Choose Domain and enter `kotelek.dev` (a Domain property must be the registrable domain; it then covers
   quickshop.kotelek.dev, quickpay.kotelek.dev and status.kotelek.dev).
   If you only want quickshop in this property, use Option B with the URL prefix instead.
3. Google shows a TXT value like `google-site-verification=...`. Copy it.
4. In the DNS provider of kotelek.dev (for example Cloudflare: dashboard, the kotelek.dev zone, DNS, Records, Add record):
   - Type: TXT
   - Name: `@` (the root of kotelek.dev)
   - Content: the full `google-site-verification=...` value
   - TTL: Auto
   - Proxy status does not apply to TXT records.
5. Back in Search Console, click Verify. If it fails, wait 10 to 30 minutes and try again. Keep the TXT record forever:
   removing it un-verifies the property.

### Option B: URL prefix property with an HTML file or meta tag

1. Add property, choose URL prefix, enter `https://quickshop.kotelek.dev/`.
2. HTML file: download `googleXXXXXXXX.html`, put it in `public/` of this repository, commit it, deploy, then Verify.
   The file must stay in `public/` for good.
3. Or the HTML tag: add `verification: { google: "<the content value>" }` to the `metadata` export in `src/app/layout.js`,
   deploy, then Verify. Next.js renders it as `<meta name="google-site-verification" ...>`.

### After verification

1. Sitemaps (left menu): submit `https://quickshop.kotelek.dev/sitemap.xml`. It lists the homepage, docs, legal pages and,
   once merged, the marketing pages from `src/lib/marketing-pages.js`.
2. URL inspection: inspect `/minecraft-server-store`, `/pricing` and `/pl/sklep-serwera-minecraft`, then Request indexing
   for each. Use it sparingly; the sitemap does the rest.
3. Check Pages (indexing report) after a week. Expected exclusions: `/app/*`, `/api/*`, `/auth/*`, `/admin/*` (blocked in
   robots.txt) and the theme showcase previews (noindex).
4. Check Enhancements for Breadcrumbs. The marketing pages also carry Organization, WebSite, SoftwareApplication and,
   on guides, BlogPosting. Validate any page at https://search.google.com/test/rich-results.
5. International targeting is driven by hreflang: the English and Polish pages list each other (`/minecraft-server-store`
   with `/pl/sklep-serwera-minecraft`, `/pricing` with `/pl/cennik`). Do not set a country target.

## 2. Bing Webmaster Tools

1. Open https://www.bing.com/webmasters and sign in.
2. Fastest: Import from Google Search Console. It copies the verified site and its sitemaps.
3. Otherwise add `https://quickshop.kotelek.dev/` and verify with one of:
   - XML file: put `BingSiteAuth.xml` in `public/`, deploy, Verify.
   - Meta tag: add `verification: { other: { "msvalidate.01": "<value>" } }` to the layout metadata, deploy, Verify.
   - DNS: a CNAME record Bing gives you, added in the kotelek.dev zone (DNS only on Cloudflare).
4. Submit `https://quickshop.kotelek.dev/sitemap.xml` under Sitemaps.
5. Bing data also feeds DuckDuckGo and other engines that use Bing's index.

## 3. IndexNow (optional, Bing, Yandex, Seznam, Naver)

IndexNow tells participating engines that a URL changed, so they recrawl sooner. Google does not use it.

1. Generate a key: 32 hex characters, for example with `openssl rand -hex 16`.
2. Host it: create `public/<key>.txt` whose only content is the key. Deploy and check that
   `https://quickshop.kotelek.dev/<key>.txt` returns it.
3. After a deploy that changes marketing pages, submit the changed URLs:

   ```sh
   curl -X POST https://api.indexnow.org/indexnow \
     -H 'Content-Type: application/json; charset=utf-8' \
     --data '{"host":"quickshop.kotelek.dev","key":"<key>","keyLocation":"https://quickshop.kotelek.dev/<key>.txt","urlList":["https://quickshop.kotelek.dev/pricing"]}'
   ```

   A 200 or 202 answer means accepted. Submit only URLs that really changed; do not ping on every deploy.
4. If this becomes routine, a small script or a post-deploy step can read `src/lib/marketing-pages.js` and submit the
   paths whose `lastModified` changed. Not built yet.

## 4. Analytics notes

- The site already uses Vercel Web Analytics (`@vercel/analytics`), loaded only after the visitor accepts analytics
  cookies (`src/components/legal/AnalyticsGate.js`). Visitors who decline are not counted, so traffic in Vercel will be
  lower than in Search Console. That is expected.
- Search Console needs no cookies and no script: it reports impressions, clicks, queries and positions from Google's side.
  Use it as the source of truth for SEO.
- Useful Search Console filters: page contains `/blog/` (guides), page contains `/pl/` (Polish), query contains `tebex`
  (comparison intent).
- Speed: Vercel Speed Insights is not installed. Core Web Vitals for real users appear in Search Console's Core Web
  Vitals report once there is enough Chrome traffic.
- If another analytics tool is ever added, it must go behind the same cookie consent and be listed in the cookie policy
  before release.

## 5. Checklist

- [ ] Search Console: kotelek.dev Domain property verified by DNS TXT (or quickshop URL prefix)
- [ ] Sitemap submitted in Search Console
- [ ] Bing: imported from Search Console, sitemap present
- [ ] IndexNow key hosted (optional)
- [ ] Rich results test passes for /minecraft-server-store and one blog guide
- [ ] Re-check the Tebex facts on /compare/tebex every quarter and update the date in the page
