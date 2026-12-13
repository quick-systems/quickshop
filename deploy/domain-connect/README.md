# Connect with Cloudflare (Domain Connect)

Sellers whose DNS is on Cloudflare can connect a custom domain in one click,
the way Vercel does it: Settings, Custom domain, **Connect with Cloudflare**.
Cloudflare shows the two records, the seller approves them, Cloudflare creates
them set to DNS only and sends the seller back to the shop settings, which run
the DNS check on their own.

It uses the open [Domain Connect](https://www.domainconnect.org) standard,
synchronous flow, as [Cloudflare supports it](https://developers.cloudflare.com/dns/reference/domain-connect/).
Every apply URL is signed with an RSA key whose public half sits in DNS under
`quickshop.kotelek.dev`.

Files:

- `quickshop.kotelek.dev.storefront.json`: subdomains (`shop.example.com`).
  A CNAME at the applied host to `domains.quickshop.kotelek.dev` plus
  `_quickshop` TXT `quickshop-verify=%token%`. `hostRequired` is set, because a
  CNAME at the applied host is only valid with a host.
- `quickshop.kotelek.dev.storefront-apex.json`: root domains (`example.com`).
  An A record at `@` to `%ip%` (the proxy's IPv4 from `CUSTOM_DOMAIN_PROXY_IP`)
  plus the same TXT. Cloudflare does not accept `APEXCNAME`.
- `public-key-records.mjs`: prints the public key TXT records for a key.

Two templates instead of one with groups: the official linter
(`dc-template-linter`, DCTL1012) rejects a CNAME at `@` unless the whole
template has `hostRequired`, which the root domain variant cannot have. Both
templates pass `-merge-or-fail` and `-tolerate warn`.

## How quickshop decides to show the button

All of these must hold, otherwise the seller sees the manual records table:

1. `DOMAIN_CONNECT_PRIVATE_KEY` is set on Vercel (the feature is off without it).
2. The seller's zone has a `_domainconnect` TXT record whose value is on the
   allowlist in `src/lib/domain-connect.js` (today only Cloudflare's
   `api.cloudflare.com/client/v4/dns/domainconnect`). Any other value is
   ignored, so a seller-controlled record can never make quickshop fetch an
   arbitrary or private host.
3. Cloudflare's settings endpoint answers with `urlSyncUX` and `urlAPI` on
   Cloudflare's own hosts, and its template endpoint answers 200 for our
   template, which only happens after Cloudflare onboards it. Requests time out
   after 3 seconds, refuse redirects and bodies over 16 KB, and results are
   cached for 10 minutes per zone.
4. The zone's nameservers do not belong to a different provider, and the shop
   owner is on a plan that allows custom domains.

## Owner steps

### 1. The key pair

Already generated, outside the repo:

- private key: `~/.config/quickshop/domain-connect/private.pem` (mode 600, never
  commit it, never paste it anywhere but Vercel)
- public key: `~/.config/quickshop/domain-connect/public.pem`

To make a new one (for a rotation, see below):

```bash
umask 077
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out ~/.config/quickshop/domain-connect/private.pem
node deploy/domain-connect/public-key-records.mjs ~/.config/quickshop/domain-connect/private.pem
```

### 2. Public key in DNS

At Cloudflare, zone `kotelek.dev`, add two TXT records, both named
`_dck1.quickshop` (full name `_dck1.quickshop.kotelek.dev`), TTL Auto:

```
p=1,a=RS256,d=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA9JMn1VuvgrBDxpS5YQ3zQfFhmreBi96PaQLGmmPS3rlC8uCEzsJn9s8/0DzF1LnpWTEdid1FOboQeBIeVWcEQF/gIIJMkcQZ4me8nk0+Du3uWA4tahHFciP1PA+Ti5FbVtSy/RYOLLwmIFJTylSViEJJZHDH
```

```
p=2,a=RS256,d=Wx0HAay1i+zMNxpJTccPF71ZQLCBgvTGgpF2ggzo4M910tEbNcD24C0slVvfpLfvTJCeOHJCoeJjtbeAx0OEpAX7kXIWB6isyQVAGMmUsfpyym+EIl4s7BDi4b+zYa+JoJb8cZ1LLGkk9Crsda78oA0C4A6GcP1pMfgy1wqhgXw4q4Pk3yfUblJjmQIDAQAB
```

Check:

```bash
dig +short TXT _dck1.quickshop.kotelek.dev
```

### 3. Pull request to Domain-Connect/Templates

1. Fork https://github.com/Domain-Connect/Templates and copy both JSON files
   from this folder to the root of the fork.
2. Lint them (Go 1.22 or newer):

   ```bash
   go install github.com/Domain-Connect/dc-template-linter@latest
   dc-template-linter -merge-or-fail quickshop.kotelek.dev.storefront.json quickshop.kotelek.dev.storefront-apex.json
   dc-template-linter -tolerate warn quickshop.kotelek.dev.storefront.json quickshop.kotelek.dev.storefront-apex.json
   dc-template-linter -logos quickshop.kotelek.dev.storefront.json
   ```

3. Test each template in the [Online Editor](https://domainconnect.paulonet.eu/dc/free/templateedit)
   (required by the maintainers): load it, Check template, fill in domain
   `example.com` and `token` = `0123456789abcdef0123456789abcdef`, then Test
   apply template and Copy Markdown. For `storefront` set host `shop`; for
   `storefront-apex` leave host empty and set `ip` = `203.0.113.10`.
4. Open the PR with the repo's PR template. Title:
   `quickshop.kotelek.dev: storefront and storefront-apex`. Text for the
   sections:

   ```markdown
   # Description

   quickshop (https://quickshop.kotelek.dev) hosts storefronts for Minecraft
   servers. Sellers can open their store on their own domain through our proxy
   at domains.quickshop.kotelek.dev. These templates let them do it in one step:

   - `storefront`: for a subdomain (host is required). CNAME at the applied host
     to domains.quickshop.kotelek.dev, plus a `_quickshop` TXT record
     `quickshop-verify=%token%` that ties the domain to one store.
   - `storefront-apex`: for a root domain. A record at `@` to `%ip%` (our
     proxy's IPv4) plus the same TXT record.

   They are two templates rather than two groups because a CNAME at `@` needs
   `hostRequired: true` (DCTL1012), which the root domain variant cannot have.
   Requests are signed; the public key is at `_dck1.quickshop.kotelek.dev`.

   ## Type of change

   - [x] New template

   # How Has This Been Tested?

   - [x] Template functionality checked using Online Editor
   - [x] Template file name follows the pattern `<providerId>.<serviceId>.json`
   - [x] resource URL provided with `logoUrl` is actually served by a webserver

   # Checklist of common problems

   - [x] `syncPubKeyDomain` is set
   - [x] `warnPhishing` is not set alongside `syncPubKeyDomain`
   - [x] `syncRedirectDomain` is set whenever the template uses `redirect_uri` in the synchronous flow
   - [x] no TXT record contains SPF content
   - [x] `txtConflictMatchingMode` is set on every TXT record that must be unique per label or content prefix
   - [x] no variable is used as a bare full record value (`%ip%` in the A record is the only bare variable; the A record value is an IP address by definition and the request is signed)
   - [x] no bare variable is used as the full `host` label
   - [x] no variable is used in the `host` field to create a subdomain
   - [x] `%host%` does not appear explicitly in any `host` attribute
   - [x] `essential` is set to `OnApply` on records the end user may need to modify or remove without breaking the template (not needed: both records are required for the service)

   ## Online Editor test results

   **Editor test link(s):**
   - storefront, host `shop`: <paste link>
   - storefront-apex, apex: <paste link>
   ```

### 4. Email Cloudflare

Once the PR is merged, send this to `domain-connect@cloudflare.com`:

```text
Subject: Domain Connect onboarding: quickshop.kotelek.dev (storefront, storefront-apex)

Hello,

we would like to onboard two Domain Connect templates for quickshop
(https://quickshop.kotelek.dev), a storefront host for Minecraft servers whose
sellers connect their own domains to our proxy.

1. Templates:
   https://github.com/Domain-Connect/Templates/blob/master/quickshop.kotelek.dev.storefront.json
   https://github.com/Domain-Connect/Templates/blob/master/quickshop.kotelek.dev.storefront-apex.json
2. syncPubKeyDomain: quickshop.kotelek.dev. Our apply URLs send key=_dck1, so
   the public key is in the TXT records at _dck1.quickshop.kotelek.dev.
3. Logo: attached (logo.png, 512x512, also served at
   https://quickshop.kotelek.dev/logo.png). We do not have an SVG version yet.
4. Default proxy status: DNS only (not proxied) for the A and CNAME records in
   both templates. Our proxy issues the HTTPS certificate for the seller's
   domain and we verify the domain by resolving its CNAME or A record, so a
   proxied record breaks both.
5. Account ID for testing first: <your Cloudflare account ID, the one that
   holds kakobuy.md>

Our redirect_uri always points to https://quickshop.kotelek.dev/app/... and
every request is signed, with sig as the last parameter.

Thank you,
<name>
```

Attach `public/logo.png`.

### 5. Turn it on

After Cloudflare confirms the onboarding, set the key on Vercel (quickshop
project, Settings, Environment Variables, Production, mark it Sensitive):

| Variable | Value |
|---|---|
| `DOMAIN_CONNECT_PRIVATE_KEY` | single line Base64 of the whole PEM: `base64 -i ~/.config/quickshop/domain-connect/private.pem \| tr -d '\n' \| pbcopy` |
| `DOMAIN_CONNECT_KEY_HOST` | only when it is not `_dck1` |

```bash
vercel env add DOMAIN_CONNECT_PRIVATE_KEY production
```

Then redeploy production. The docs start describing the button as soon as the
key is set, and the button appears for every Cloudflare zone once Cloudflare's
template endpoint answers 200. While Cloudflare still limits the templates to
your test account, test locally instead: put the same value in `.env.local`
and run `npm run dev`; the signed `redirect_uri` follows `NEXTAUTH_URL`, so
Cloudflare sends you back to your local app.

Test with a shop you own, not TestShop: add a subdomain of a Cloudflare zone
(for example `shop.kakobuy.md` after removing it from its current shop), click
Connect with Cloudflare, approve, and check that you land back in Settings with
both checks green and both records DNS only in Cloudflare.

## Rotating the key

1. Generate a new key (step 1) and publish its records at `_dck2.quickshop`.
2. On Vercel set `DOMAIN_CONNECT_PRIVATE_KEY` to the new key and
   `DOMAIN_CONNECT_KEY_HOST` to `_dck2`, then redeploy.
3. A day later delete the `_dck1.quickshop` records.

## Notes

- Cloudflare ignores `txtConflictMatchingMode` (linter DCTL5008), so an old
  `quickshop-verify=` value from another store stays next to the new one. The
  DNS check only needs the shop's own value; the seller can delete the old one.
- Cloudflare ignores `state` and `syncRedirectDomain`; the signature covers
  `redirect_uri`, which always returns to `/app/shop/<id>/setup?domain_connect=1`.
  Cloudflare adds `error=access_denied` when the seller cancels, and the panel
  says so.
- To support another DNS provider, onboard the templates with it and add its
  `_domainconnect` value and API and UX origins to `DISCOVERY` in
  `src/lib/domain-connect.js`.
