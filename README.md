<p align="center">
  <img alt="quickshop banner" src="img/banner.png">
</p>

<h1 align="center">quickshop</h1>

<p align="center">
  <strong>The future of item shops.</strong>
</p>

<p align="center">
  Hosted item shops for Minecraft servers. Create a shop, add items, share the
  link. A player buys a rank on the web and the plugin runs its commands in game
  a few seconds later.
</p>

<p align="center">
  <a href="https://nextjs.org"><img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000?logo=next.js&logoColor=white"></a>
  <a href="https://react.dev"><img alt="React 19" src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black"></a>
  <a href="https://prisma.io"><img alt="Prisma 7" src="https://img.shields.io/badge/Prisma-7-2d3748?logo=prisma&logoColor=white"></a>
  <a href="https://stripe.com/connect"><img alt="Stripe Connect" src="https://img.shields.io/badge/Stripe-Connect-635bff?logo=stripe&logoColor=white"></a>
  <a href="https://postgresql.org"><img alt="Postgres" src="https://img.shields.io/badge/Postgres-16-4169e1?logo=postgresql&logoColor=white"></a>
</p>

<p align="center">
  <a href="https://quickshop.kotelek.dev">Live site</a> &nbsp;&bull;&nbsp;
  <a href="https://quickshop.kotelek.dev/docs">Docs</a> &nbsp;&bull;&nbsp;
  <a href="https://status.kotelek.dev">Status</a> &nbsp;&bull;&nbsp;
  <a href="https://discord.gg/HJJtYx3jJT">Discord</a>
</p>

---

## What it is

quickshop combines the storefront, the payments (Stripe Connect) and the
in-game delivery (a plugin for Spigot, Paper, Folia and Velocity) for selling
ranks, keys and kits on a Minecraft server.

1. **Sign in with Discord** and create a shop.
2. **Connect Stripe.** Payments are created on your own account, so the money is
   yours from the moment it clears.
3. **Install a theme** from the theme store. That opens the shop to players.
4. **Add items** with a price and up to 20 console commands. Variables such as
   `{player}`, `{product}` and `{order_id}` are filled in for each order.
5. **Share the link.** The plugin picks up paid orders and delivers them in
   game.

quickshop never holds a balance. Stripe pays you out to your bank on its normal
schedule, and you are the merchant of record for your own sales.

## How an order moves

```
player ──▶ storefront ──▶ Stripe Checkout (your connected account)
                              │
                              └── webhook ─▶ quickshop records the order
                                                │
                        Minecraft plugin polls ─┘
                              │
                              ├── claims the order (once, atomically)
                              ├── runs the products' commands
                              └── broadcasts the sale
```

The order is recorded from the **Stripe webhook**, not from the browser
returning to a success page. A player closing the tab still gets their rank.

A cart can hold products of server modes with different internal addresses, and
a mode can also change while the buyer pays. The order is then split into one
part per server: every action carries its `part`, `server` and `mode`, and the
plugin API lists one delivery per server as `<order id>~<part>`, which every
plugin version claims like an ordinary order. Claimed parts are kept as JSON in
the order's `claimToken` column (a plugin token never starts with `{`), next to
the owner's "Mark as delivered" record (who and when). Changing a mode's address moves its
waiting orders and unclaimed parts in the same transaction. No schema change
was needed for any of this.

## Features

| | |
|---|---|
| **Storefronts** | A hosted shop page per server, with server modes, item descriptions and images, sale prices, hidden items, per order limits, a cart, top buyers and a live player count. Products can have options, bundles, stock, a minimum per order, scheduled sales, badges and a publish window. The store has search, sort, a saved cart, an announcement bar, a sales goal and recent purchases. |
| **19 languages, 13 currencies** | The store, cart and Stripe checkout speak the shop's language; the homepage, the docs and the dashboard speak the language you pick, from the same 19. Minimum orders and price limits follow Stripe's rules for each currency. Switching the shop's currency converts every amount the shop keeps at the day's rate: product, original, option and fixed sale prices, fixed amount codes, minimum carts and the monthly goal. |
| **23 themes** | Swap the whole look from the theme store, each theme with its own color palettes, synced from [quickshop-themes](https://github.com/quick-systems/quickshop-themes). Pro themes come with Pro and Network. Sellers can design their own in the theme editor and submit it for review. |
| **Custom domains** | Pro and Network stores can open on the seller's own domain, with automatic HTTPS through our proxy. Sellers add a CNAME (or A record) and a TXT record. Connect with Cloudflare, which adds both in one click, is built and waits for Cloudflare's onboarding, so it is not live yet. |
| **Import** | Bring categories and packages over from Tebex or CraftingStore: names, prices, descriptions and images. Neither shares package commands, so sellers add those by hand. |
| **In game delivery** | The [plugin](https://github.com/quick-systems/minecraft-plugin) claims paid orders and runs every command of each product, once per unit. One jar covers Spigot and Paper 1.8.8 or newer, Folia 1.20.1 or newer, and Velocity proxies. Orders the plugin cannot deliver can be marked as delivered by the shop owner. A command that fails leaves the order failed with its error, and Retry delivery runs the commands the products have now. The Servers page shows every server that polls. |
| **Commands** | Up to 20 commands per product, with `{player}`, `{product}`, `{price}`, `{currency}`, `{shop}` and `{order_id}` and presets for common plugins. |
| **Proxy networks** | Server modes route each order to the backend that owns it, for BungeeCord, Waterfall and Velocity setups. On Velocity the plugin can also deliver proxy commands on the proxy itself, with a mode of its own. An order spanning servers is split per server, and a mode's new address takes its waiting orders along. |
| **Promo codes** | Percentage off with an optional usage limit and end date, reserved while a checkout is open. Pro and Network add fixed amounts, start dates, minimum carts, product and category limits and a limit per player. |
| **Vouchers** | Single-use codes that grant a product for free, redeemed on the store page. |
| **MOTD** | A message of the day with a highlight, text, notice and links at the top of the store. |
| **Shop teams** | Invite staff by email or Discord username to manage a shop. They get the shop, not the account: deleting it, the team list, the theme and payouts stay with the owner. Seats come with the owner's plan: none on Free, 3 on Pro, 15 on Network, where each person also gets a role (manager, editor, support or viewer). |
| **Analytics** | Revenue and order charts per shop over 7, 30, 90 or 365 days (30 days of history on Free, 90 on Pro, 365 on Network), plus the account's last 30 days. Pro and Network add reports by product, category, server and code, CSV exports and a store backup. |
| **Payment methods** | Whatever Stripe offers on the seller's account for the buyer's country and currency: cards, Apple Pay, Google Pay, Link, BLIK, Przelewy24, iDEAL, Bancontact, EPS and more. No PayPal (Stripe does not offer it on direct charges) and no paysafecard (Stripe does not process it). |
| **Refunds and disputes** | One click refunds on your own connected account; disputed orders are held until Stripe closes the dispute. |
| **Receipts and invoices** | Buyer receipts linking Stripe's receipt, opt-in Stripe invoices for buyers with VAT ID collection, credit notes on full and partial refunds, plan invoices and monthly platform fee documents with PDFs on the Account page. |
| **Free items** | A 100% off code or a voucher records the order directly, skipping Stripe and its minimum. |
| **API credentials** | Per shop or per account keys so the plugin, or your own tooling, can read and claim orders - and only for the shops that account may manage. Network accounts also get a read-only REST API at `/api/v1` with separate `qsa_` keys. |
| **Plans** | Start free. Lower fees as you grow. Free (5% per sale, 1 shop, 1 server and 25 visible products, no team members, 30 days of sales history), Pro (49 PLN, 12 EUR or 12 USD a month: 1.5%, up to 5 shops, 5 servers and 250 visible products per shop, 3 team members per shop, Pro themes, a custom domain, options, bundles, stock, scheduled sales, advanced promo codes, reports and CSV exports, 90 days of history) and Network (119 PLN, 29 EUR or 29 USD a month: 0%, no plan limit on shops, servers or products under fair use, 15 team members per shop with roles, custom CSS, a read-only API, an overview of all shops, 365 days of history, priority support), shared with quickpay. The limits live in [`src/lib/plans.js`](src/lib/plans.js). Admins can grant Pro or Network from quickpay's admin, with or without an end date, and the seller gets the higher of the grant and their subscription. A seller's individual fee rate overrides the plan's. |
| **Legal documents** | Terms, seller terms, data processing agreement, privacy and cookie policies in Polish and English at `/terms`, `/seller-terms`, `/dpa`, `/privacy` and `/cookies` (`?lang=en` for English), shared word for word with quickpay. Sellers accept the current versions before creating a shop, connecting Stripe or changing a paid plan, a banner asks again after a new version, and analytics load only after cookie consent. |
| **Seller guide** | Payment methods, a healthy Stripe account, disputes, minors and refunds, fraud, Mojang's rules and taxes, in the docs and linked from the dashboard. |

## Stack

- **Next.js 16** (App Router, React 19, Turbopack dev)
- **Tailwind CSS 4** with shared dashboard class helpers
- **Prisma 7** on **Postgres**, in a shared `quicksystems` schema
- **NextAuth** with Discord OAuth and database sessions
- **Stripe** Connect direct charges plus application fees
- **Cloudflare R2** for logo and asset uploads
- **Nodemailer** over SMTP for receipts and notices
- Hand drawn **SVG** charts for the analytics views, no chart library

## Repository layout

```
img/banner.png       repo banner
deploy/              custom domain proxy and Domain Connect templates
docs/                plans and SEO notes
prisma/schema.prisma shared with quickpay
public/              static assets
scripts/             theme preview generator, IndexNow submission (`npm run indexnow`)
vercel.json          status page schedule
src/
  app/
    api/             route handlers
      plugin/        the endpoints the Minecraft plugin polls and claims
      storefront/    the public shop and checkout endpoints
      webhooks/      Stripe webhook, where orders are recorded
      themes/        theme sync from quickshop-themes
      v1/            read-only REST API for Network
    app/             the seller dashboard
    shop/            the public storefront pages
    docs/            public documentation
    blog/, features/, pricing/, compare/, migrate/, pl/   marketing pages
  components/        UI, including onboarding and storefront pieces
  content/           docs, seller guide, homepage and marketing copy, legal documents
  lib/               stripe, plans, config, currencies, locales, auth, theme sync
  proxy.js           custom domain routing and same origin checks for the API
tests/               node:test suite
```

## Running locally

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev                  # http://localhost:3000
```

Migrations live in the [quickpay](https://github.com/quick-systems/quickpay)
repo, since both apps share the `quicksystems` schema. Apply them from there
with `node scripts/migrate.mjs`.

The Prisma CLI in this repo never reads `.env.local`, `DATABASE_URL` or
`DIRECT_URL`. `npx prisma validate` and `npx prisma generate` work offline, and
any command that needs a database refuses to run unless
`QUICKSHOP_PRISMA_CLI_DATABASE_URL` is set for that one command. This schema
does not model every quickpay table, so never run `prisma db push` or
`prisma migrate` from here.

Every environment variable is documented in detail in
[`.env.example`](.env.example). In short:

| Variable | Needed | What it does |
|---|---|---|
| `DATABASE_URL` | yes | Pooled Postgres connection used at runtime. `DIRECT_URL` is for quickpay's migrations and is not read here. |
| `DATABASE_SSL_CA`, `DATABASE_SSL` | no | A private CA for the TLS check, or `disable` for a trusted private network without TLS. See below. |
| `NEXTAUTH_URL` | yes | Public site URL without a trailing slash. Used for sign-in callbacks, Stripe return links, invitation links and the sitemap. |
| `NEXTAUTH_SECRET` | yes | Session secret, 32 random bytes or more. |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | yes | Discord OAuth app for sign-in. |
| `STRIPE_SECRET_KEY` | for payments | Platform Stripe key. Without it checkout, Connect and paid plans are switched off. |
| `STRIPE_WEBHOOK_SECRET`, `STRIPE_WEBHOOK_SECRET_CONNECT` | for payments | Signing secrets of the platform and the connected accounts webhook endpoints, both at `/api/webhooks/stripe`. The events each needs are listed under Release checks. |
| `CHECKOUT_SIGNING_SECRET`, `CHECKOUT_SIGNING_SECRET_PREVIOUS` | no | Signs the metadata of every shop checkout. Empty derives a key from `STRIPE_SECRET_KEY`. Keep the old value in `_PREVIOUS` for a few days after a change. |
| `STRIPE_SHOP_PAYMENT_METHOD_CONFIGURATION` | no | A payment method configuration for connected accounts (`pmc_...`), made in Settings, Connect, Payment methods, used for shop checkouts instead of the default one. |
| `STRIPE_CONNECT_APPLICATION_ID` | no | The platform's Connect client id (`ca_...`). Without a configuration above, it helps the dashboard pick quickshop's payment method configuration on the seller's account. |
| `STRIPE_PRO_PRICE_ID` | no | The Pro price sold before Network existed; subscriptions on it stay Pro. New plan prices are found or created by lookup key `quicksystems_{pro,network}_monthly_{pln,eur,usd}`. |
| `STRIPE_PORTAL_CONFIG_ID` | no | Pins the Billing Portal configuration behind Manage plan and Billing details. Turn on Customer information (name, email, address, tax ID) and Invoice history in it. |
| `NEXT_PUBLIC_PLAN_FEE_PERCENT_FREE`, `_PRO`, `_NETWORK` | no | Platform fee per plan, in percent. Defaults `5`, `1.5`, `0`. A per-account `feePercentOverride` wins. Keep equal to quickpay's `PLAN_FEE_PERCENT_*`. |
| `NEXT_PUBLIC_PLAN_PRICE_PRO_PLN`, `_EUR`, `_USD`, `NEXT_PUBLIC_PLAN_PRICE_NETWORK_PLN`, `_EUR`, `_USD` | no | Monthly plan prices. Defaults 49 PLN, 12 EUR, 12 USD for Pro and 119 PLN, 29 EUR, 29 USD for Network. A new amount gets a new Stripe price at the next checkout. |
| `ISSUER_NAME`, `ISSUER_ADDRESS`, `ISSUER_VAT_NOTE`, `ISSUER_ACTIVITY_NOTE` | no | Issuer lines on plan invoices and their credit notes. Empty uses the legal documents' name and address and the VAT exemption and działalność nierejestrowana notes. Keep equal to quickpay. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` | no | Cloudflare R2 for logos and product images. All five or uploads are off. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | no | Mail for buyer receipts, shop invitations, data exports, account deletion and deleted-shop notices. Host, user and password are required for any mail; the port defaults to 465 (TLS) when unset. |
| `CRON_SECRET`, `STATUS_DISPATCH_TOKEN` | no | Let the Vercel schedule in `vercel.json` start the status page's checks every 15 minutes. |
| `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` | no | The `/admin` panel. Without a password `/admin` is a 404. |
| `GITHUB_TOKEN` | no | Raises GitHub API limits for theme sync and previews. |
| `THEME_SYNC_SECRET` | no | Bearer secret for `POST /api/themes/sync`. Empty closes the route. |
| `THEMES_COMMIT`, `PRO_THEME_IDS` | no | Pin the themes repo to a commit; force public themes to be Pro only. |
| `THEME_SUBMISSIONS_ENABLED` | no | `0` pauses theme submissions. On by default. |
| `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `GITHUB_OAUTH_REDIRECT_URI`, `THEME_TOKEN_KEY`, `THEME_TOKEN_KEY_PREVIOUS`, `THEME_SUBMISSIONS_REPO` | for submissions | GitHub OAuth app, token encryption key and target repository for theme pull requests. |
| `THEME_GITHUB_APP_ID`, `THEME_GITHUB_APP_INSTALLATION_ID`, `THEME_GITHUB_APP_PRIVATE_KEY` | no | GitHub App behind Approve & Merge in the themes admin. |
| `ADMIN_THEME_USER_IDS` | no | Bootstrap theme admins; prefer the `admin_roles` table. |
| `THEME_PREVIEW_DIR` | dev only | Local themes folder for `scripts/theme-previews.mjs`. Ignored on Vercel. |
| `QUICKPAY_DISCORD_CLIENT_ID`, `QUICKPAY_DISCORD_CLIENT_SECRET` | no | Lets account deletion revoke quickpay's Discord authorization too. |
| `NEXT_PUBLIC_QUICKPAY_URL`, `NEXT_PUBLIC_DISCORD_INVITE` | no | Links to quickpay and to the Discord server behind `/discord`. |
| `CUSTOM_DOMAIN_PROXY_SECRET` | for custom domains | Shared secret the custom domain proxy sends as `X-QS-Proxy-Secret`, at least 32 characters (`openssl rand -hex 32`). Empty or shorter = custom domains are off: the `X-QS-*` headers are ignored, `/api/domains/check` answers 404 and the dashboard hides the section. |
| `CUSTOM_DOMAIN_PROXY_SECRET_PREVIOUS` | no | The old secret while you rotate it. Both are accepted until you clear this. |
| `CUSTOM_DOMAIN_PROXY_HOST` | no | Host sellers point their CNAME at. Default `domains.quickshop.kotelek.dev`. |
| `CUSTOM_DOMAIN_PROXY_IP` | for root domains | Public IP of the proxy server for sellers' A records, comma separated if it has several (IPv4 and IPv6). Empty = resolved from `CUSTOM_DOMAIN_PROXY_HOST`. |
| `CUSTOM_DOMAINS_BASIC` | no | `1` opens custom domains to Free. Pro and Network only by default. |
| `DOMAIN_CONNECT_PRIVATE_KEY` | for Connect with Cloudflare | Single line Base64 of the RSA private key PEM that signs Domain Connect apply URLs. Empty = sellers only get the manual DNS records. |
| `DOMAIN_CONNECT_KEY_HOST` | no | Label of the public key TXT records under `quickshop.kotelek.dev`. Default `_dck1`; change it when rotating the key. |

R2 and SMTP are optional: leaving them blank disables uploads and email.

The database client always uses TLS with full certificate and hostname
verification for a non-local host, whatever `sslmode` the URL carries. Set
`DATABASE_SSL_CA` (a PEM path or the PEM itself) when the server uses a private
CA. `DATABASE_SSL=disable` is the only opt-out and is meant for a trusted
private network. Local hosts and Unix sockets connect as the URL says. The rules
match quickpay's `src/lib/database-config.mjs`.

## Custom domains

Pro and Network sellers can open their store on their own domain. Traffic goes through a
Caddy server you run, not through Vercel domains, so there is no per-project
domain limit:

```
buyer -> shop.example.com (CNAME domains.quickshop.kotelek.dev)
      -> Caddy, on-demand TLS, asks GET /api/domains/check?domain=...
      -> https://quickshop.kotelek.dev with Host quickshop.kotelek.dev and
         X-QS-Custom-Domain, X-QS-Client-IP, X-QS-Proxy-Secret
      -> src/proxy.js rewrites / to /shop/<id>
```

- The headers are trusted only when `X-QS-Proxy-Secret` matches
  `CUSTOM_DOMAIN_PROXY_SECRET` (constant time). A wrong secret or an unknown
  domain gets a 404 and never another shop.
- `/api/domains/check` answers 200 only for a verified domain of an open shop
  whose owner is on a plan that allows it (Pro or Network, or Free too with
  `CUSTOM_DOMAINS_BASIC=1`), at most 60 approvals a minute per caller, so the
  proxy has its own budget.
  A downgraded shop keeps its domain, which comes back on a paid plan.
- A domain is verified when it points at the proxy (CNAME to the proxy host, or
  A/AAAA records on its IPs) and `_quickshop.<domain>` has a TXT record
  `quickshop-verify=<token>`. The token is derived from the shop id and the
  domain, so a leftover DNS record cannot hand the domain to another shop.
- On a custom domain the storefront, `/_next`, public files, the shop's own
  `/api/storefront/<id>/**`, avatars and the OG image pass through; the
  dashboard, sign-in, admin, docs and legal pages redirect to
  `NEXTAUTH_URL`. Stripe return URLs, canonical, Open Graph, `robots.txt` and
  `sitemap.xml` use the custom domain, and rate limits key on
  `X-QS-Client-IP`.

- The dashboard names the seller's DNS host from the zone's nameservers (the
  zone comes from the Public Suffix List) and shows every record relative to the
  zone, with a Proxy column that says DNS only on Cloudflare. When the zone's
  `_domainconnect` record points to Cloudflare and Cloudflare has onboarded our
  templates, it offers Connect with Cloudflare: a signed Domain Connect apply
  URL that creates both records and returns to the settings, which check DNS on
  their own. The flow is built but not live yet: it waits for Cloudflare to
  onboard the templates, so until then every seller adds the records by hand.

Server setup, DNS and secret rotation are in
[`deploy/custom-domains/README.md`](deploy/custom-domains/README.md); the
Domain Connect templates, key and onboarding steps in
[`deploy/domain-connect/README.md`](deploy/domain-connect/README.md).

## Invoices and receipts

| Money flow | Merchant | Documents |
|---|---|---|
| A player buys in a store | The seller's connected account (direct charge, `application_fee_amount` by plan) | quickshop's receipt email with a link to the Stripe receipt (`charge.receipt_url`). Stripe's own receipt email when the seller turned on Successful payments in their Stripe account. With Invoices for buyers on, Checkout runs with `invoice_creation`, `tax_id_collection` and `billing_address_collection: required`, and the receipt links the invoice PDF. |
| A seller refunds an order | The seller's connected account | A refund email to the buyer. A credit note linking each refund (`creditNotes.create` with `refunds`) when the payment has an invoice, for refunds from quickshop and from the Stripe Dashboard. |
| A seller pays for Pro or Network | The platform account (Stripe Billing) | A Stripe invoice per payment, in the PLN, EUR or USD the seller chose at checkout. The checkout collects the billing address and, optionally, a company name and tax ID (`customer_update` keeps them on the customer). Account, Invoices lists invoices and credit notes with PDF links from the Stripe API. |
| A plan payment is refunded, fully or in part | The platform account | A credit note linking the refund: for duplicate subscriptions at once, for any other refund through the platform `charge.refunded` event. |
| Platform fees | The platform account (Stripe Invoicing) | quickpay's monthly cron issues one document per seller, month and currency, marked paid, listing quickshop and quickpay fees. It goes on a separate fee customer, linked from the billing customer's `quicksystems_fee_customer` metadata, so plan credit is never spent on it. The Invoices list merges both customers' invoices and credit notes, newest first. |
| Payouts, disputes | Stripe | Application fees and payouts also show in the seller's Stripe Dashboard. |

Invoices for buyers is a per seller choice stored on the connected account as
metadata `quicksystems_buyer_invoices=on`, so it needs no database column and is
shared with quickpay. Checkouts read it through a one minute cache; when Stripe
cannot be read, the checkout goes ahead without an invoice. Stripe charges the
seller for each post-payment invoice.

Credit notes are best effort, for full refunds and for partial refunds made in
the Stripe Dashboard alike (a partial refund keeps the order): a failure is
logged and never fails a refund or a webhook, and every credit note uses the idempotency key `credit-note:<refund id>`
after checking the invoice's existing credit notes, so retries and the two apps
never issue one twice. quickshop only credits invoices whose subscription carries
`app=quickshop`; quickpay credits the rest.

Settings that live in the Stripe Dashboard and not in code: the platform's
public business details, tax ID and invoice template, invoice numbering
(sequential across the account), customer emails (successful payments, refunds,
finalized invoices and credit notes), the Billing Portal's customer information,
and Stripe Tax registrations. Each seller sets the same on their own account.

## Monitoring

`GET /api/health` answers 200 `{"status":"ok"}` when a `SELECT 1` against the
database finishes within about 2 seconds, and 503 `{"status":"degraded"}`
otherwise. It never returns versions, settings or error details, and it is never
cached. Point any external HTTP uptime monitor at it (for example every minute,
alerting on anything but 200), and use the Vercel runtime logs for errors.

The public status page at [status.kotelek.dev](https://status.kotelek.dev)
([xKotelek/status](https://github.com/xKotelek/status)) checks the site, this
endpoint and the custom domain proxy every five minutes.

## Release checks

Apply the quickpay migrations first. This version reads columns and calls SQL
functions that only exist after quickpay's migrations up to and including
`20261222200000_quickshop_expansion`: everything through
`20261205100000_plugin_key_hashes` (`users.deletedAt`, `deletionRequestedAt`
and `stripeSubscriptionStatus`, `sessions.createdAt`, `orders.claimToken` and
the dispute columns, `shop_invites.discordUserId`, `promo_code_reservations`,
the legal, theme draft, GitHub and admin tables, `credentials.keyHash`,
`keyPrefix` and `shopId`, and the `account_deletion_*` and
`account_data_export` functions), then `shops.themePalette`, `locale` and
`customDomain`, the product options, the `NETWORK` plan, `users.grantedPlan`
and `grantedPlanUntil`, `users.affiliateCookieDays`, `websites.linkOnly` and
the role subscription, tip and affiliate tables the data export reads, then
`shops.appearance`, the `shops.seo*` columns, `products.config` and `stock`,
`promo_codes.rules`, the order delivery columns, `shop_members.role`,
`plugin_servers` and `order_events`. `20261223160000_quickshop_stock_holds`
turns on stock holds; without it checkout only checks the stock. Run
`node scripts/migrate.mjs` in quickpay, confirm
`node scripts/migrate.mjs --status` reports nothing pending, and only then
deploy quickshop. Deployed before them, every signed-in API route, the plugin
routes and the Stripe webhook fail with a missing column, and account deletion
and export fail on the missing functions.

The legal documents in `src/content/legal-v2` are always live, with no flag to
switch them off, and must stay byte-identical to quickpay's, which a test
checks. A document whose status is not `FINAL`, or whose text still contains
`OWNER CONFIRMATION REQUIRED`, fails the tests and `npm run build`, so an
unfinished edit cannot ship.

```bash
npm run lint
npm test
npm audit
npm run build
```

Configure both Stripe webhook destinations at `/api/webhooks/stripe` to receive
`checkout.session.completed` and `checkout.session.async_payment_succeeded`.
The platform destination also needs `customer.subscription.updated`,
`customer.subscription.deleted` and `charge.refunded` (credit notes for refunded
Pro invoices). Orders and Pro access wait for a paid checkout
(or a no-payment-required subscription trial); delayed payments are fulfilled
when Stripe confirms success.

The connected destination also needs `checkout.session.expired` and
`checkout.session.async_payment_failed`. A limited promo code reserves one use
when a checkout starts, and these events hand the use back when the buyer never
pays. The same events give back the stock a checkout held. Checkouts expire after 31 minutes, and a full code also reclaims
reservations past that age whose session Stripe reports as expired. One client
address (an IPv6 client counts by its /64) holds at most one open use of a code
at a time, or two for codes with 20 or more uses. A checkout that carries a code
with a usage limit excludes the delayed payment methods (bank debits, bank
transfers and vouchers such as SEPA Direct Debit, ACH, Bacs, BECS, Boleto, OXXO,
Konbini and Multibanco), so its buyer cannot hold a use for days without paying.
If such a checkout still completes unpaid, its use stays held until
`checkout.session.async_payment_succeeded` consumes it or
`checkout.session.async_payment_failed` hands it back, so a code never ends
above its limit.

The connected destination also needs `charge.refunded`,
`charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed` and
`account.application.deauthorized` (a deleted or disconnected Stripe account is
unlinked).
A full refund made anywhere, including the Stripe Dashboard, marks the order
refunded, so the plugin never delivers it. An open dispute holds an undelivered
order, a won or closed inquiry releases it, and a lost dispute marks the order
refunded. Delivered orders stay delivered and keep the refund or dispute flag.
The one exception is a plugin claim whose answer was lost: when the plugin
retries it with the same claim token while a dispute is open, the commands have
not run yet, so the claim is handed back (the order is undelivered again) and
the answer is 409 disputed. A won or closed dispute then lists the order again.

Deleting a shop also deletes its orders, so the delete is refused while an order
has an open dispute or a recent paid order is undelivered, and while a Stripe
Checkout of the shop is still open or completed but waiting for a delayed
payment (checked on the seller's Stripe account; when Stripe cannot be reached
the delete is refused with 503, and when the account itself was deleted or
disconnected it is unlinked and the delete goes on). A payment, refund or dispute that still
arrives for a deleted shop is acked, logged and mailed to the seller who owns
the Stripe account, so they can refund or answer it in the Stripe Dashboard.

Subscription events are never trusted as they arrive: the handler re-reads the
subscription from Stripe, grants the plan its price sells (Pro or Network, see
`src/lib/plans.js` and `src/lib/plan-billing.js`, identical in quickpay) only
while it is active or trialing, and downgrades only the subscription stored on
the user. Pro sold before Network (`quickshop_pro_monthly`,
`quickpay_pro_monthly`, `STRIPE_PRO_PRICE_ID`, or any subscription carrying our
`userId`) stays Pro. A subscription that is not active or trialing (past_due,
unpaid, canceled) moves the account to Free but keeps `stripeSubscriptionId` and
records `stripeSubscriptionStatus`, so the shared deletion check keeps blocking
until Stripe ends it. Before the deletion page lists blockers and again before
it deletes, quickshop re-reads the stored subscription from Stripe and, when
that one has ended, lists the customer's subscriptions and tracks any plan
subscription that has not ended. An event for a deleted account never writes to
it; a quickshop plan subscription still running on a deleted account is
canceled in Stripe. The plan lives in the `users.accountType` column shared with
quickpay (`BASIC`, `PRO`, `NETWORK`), so one plan covers both apps and both
webhooks write the same value for any plan subscription. A grant from
quickpay's admin (`users.grantedPlan`, optionally until `grantedPlanUntil`)
sits next to it and is never touched by a webhook: the seller gets the higher of
the two, and the plan page points out a subscription that a grant with no end
date already covers, so the seller can cancel it.

A plan checkout takes the plan and a currency (PLN, EUR or USD, preselected from
the browser language), first creates the user's Stripe customer (idempotently,
stored only while the column is empty), refuses with 409 while that customer has
any active, trialing or past_due subscription, expires the user's other open
quickshop plan checkouts and holds a per user advisory lock, so a second tab or
double click gets 409 instead of a second checkout. Switching between Pro and
Network opens Stripe's confirmation page with the prorated amount
(`subscription_update_confirm` on a portal configuration with plan switching).
If a second quickshop plan subscription still becomes active while the stored
one is active, the webhook refunds its latest paid invoice and cancels it
without proration, both with idempotency keys. quickpay subscriptions and
checkouts on the shared customer are never expired, refunded or canceled by
quickshop.

Discord sign-in adopts an existing `users` row by its verified, unique email
only when that row has no linked account, API key or live session and its
stored Discord avatar names the same Discord id. A row without such an avatar is
refused, so a verified email alone never claims an account.

On Vercel, rate limits key on the client address from `x-vercel-forwarded-for`,
then `x-real-ip`. Anywhere else those two are ignored and only the last
`x-forwarded-for` hop counts. IPv6 addresses are grouped by their /64. Run the
app on Vercel or behind a proxy that appends the client address to
`x-forwarded-for`. The admin login, data export and
Stripe account lookups fail closed when the limiter cannot reach the database.

The full test suite needs a local scratch Postgres with the shared schema:

```bash
QUICKSHOP_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/quickshop_test npm test
```

Without it the database tests are skipped. The variable is only honoured for a
local host, so a production URL can never be used by mistake.

## The quick systems family

| Repo | What |
|---|---|
| [**quickshop**](https://github.com/quick-systems/quickshop) | This repo. Storefronts for Minecraft servers. |
| [**minecraft-plugin**](https://github.com/quick-systems/minecraft-plugin) | The plugin for Spigot, Paper, Folia and Velocity that delivers paid orders in game. |
| [**quickshop-themes**](https://github.com/quick-systems/quickshop-themes) | Themes for storefronts: design tokens plus optional, checked CSS. |
| [**quickpay**](https://github.com/quick-systems/quickpay) | Payments for Discord servers and websites, on the same Stripe Connect plumbing. |
| [**quickpay-bot**](https://github.com/quick-systems/quickpay-bot) | The Discord bot half of quickpay. |

## License

[PolyForm Noncommercial 1.0.0](LICENSE). You may read, run, change and share the
code for any noncommercial purpose. Making money with it needs written permission.
Copyright 2024 to 2026 [xKotelek](https://kotelek.dev). The fonts in
`public/fonts` keep their own licenses.

Not an official Minecraft product. Not approved by or associated with Mojang or
Microsoft.
