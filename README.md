<p align="center">
  <img alt="quickshop banner" src="img/banner.png">
</p>

<h1 align="center">quickshop</h1>

<p align="center">
  <strong>The future of item shops.</strong>
</p>

<p align="center">
  A ready made storefront for Minecraft servers. Create a shop, add items, share
  the link. A player buys a rank on the web and the plugin runs the command in
  game a few seconds later.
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
  <a href="https://discord.gg/HJJtYx3jJT">Discord</a>
</p>

---

## What it is

Server owners have always sold ranks and kits through some combination of a
hand built website, a payment processor and a plugin nobody maintains.
quickshop is all three, ready to go.

1. **Sign in with Discord** and create a shop.
2. **Connect Stripe.** Payments are created on your own account, so the money is
   yours from the moment it clears.
3. **Add items** with a price and the commands to run. Variables such as
   `{player}`, `{product}` and `{order_id}` are filled in for each order.
4. **Share the link.** The plugin picks up paid orders and delivers them in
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
                              ├── runs the product's command
                              └── broadcasts the sale
```

The order is recorded from the **Stripe webhook**, not from the browser
returning to a success page. A player closing the tab still gets their rank.

## Features

| | |
|---|---|
| **Storefronts** | A hosted shop page per server, with categories, item images and a cart. |
| **Themes** | Swap the whole look from a library of CSS themes, synced from [quickshop-themes](https://github.com/quick-systems/quickshop-themes). |
| **In game delivery** | The [Spigot plugin](https://github.com/quick-systems/minecraft-plugin) claims paid orders and runs each product's command. One jar covers 1.8 to latest. |
| **Proxy networks** | Server modes route each order to the backend that owns it, for BungeeCord and Waterfall setups. |
| **Promo codes** | Percentage off with usage limits and expiry, validated at checkout. |
| **Shop teams** | Invite staff by email or Discord username to manage a shop. They get the shop, not the account: deleting it, the team list and payouts stay with the owner. |
| **Analytics** | Revenue and order charts, per shop and a rolling 30 days across the account. |
| **Refunds** | One click, on your own connected account. |
| **Free items** | A 100% off code or a zero price records the order directly, skipping Stripe's minimum. |
| **API credentials** | Scoped keys so the plugin, or your own tooling, can read and claim orders - and only the shops that account may manage. |

## Stack

- **Next.js 16** (App Router, React 19, Turbopack dev)
- **Tailwind CSS 4** with a small shadcn style component layer
- **Prisma 7** on **Postgres**, in a shared `quicksystems` schema
- **NextAuth** with Discord OAuth and database sessions
- **Stripe** Connect direct charges plus application fees
- **Cloudflare R2** for logo and asset uploads
- **Recharts** for the analytics views

## Repository layout

```
img/banner.png       repo banner
prisma/schema.prisma shared with quickpay
public/              static assets
src/
  app/
    api/             route handlers
      storefront/    the public shop and checkout endpoints
      webhooks/      Stripe webhook, where orders are recorded
      themes/        theme sync from quickshop-themes
    app/             the seller dashboard
    docs/            public documentation
  components/        UI, including onboarding and storefront pieces
  lib/               stripe, config, currencies, auth, theme sync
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

Every environment variable is documented in [`.env.example`](.env.example).
R2 and SMTP are optional: leaving them blank disables uploads and the deletion
confirmation email respectively.

The database client always uses TLS with full certificate and hostname
verification for a non-local host, whatever `sslmode` the URL carries. Set
`DATABASE_SSL_CA` (a PEM path or the PEM itself) when the server uses a private
CA. `DATABASE_SSL=disable` is the only opt-out and is meant for a trusted
private network. Local hosts and Unix sockets connect as the URL says. The rules
match quickpay's `src/lib/database-config.mjs`.

## Monitoring

`GET /api/health` answers 200 `{"status":"ok"}` when a `SELECT 1` against the
database finishes within about 2 seconds, and 503 `{"status":"degraded"}`
otherwise. It never returns versions, settings or error details, and it is never
cached. Point any external HTTP uptime monitor at it (for example every minute,
alerting on anything but 200), and use the Vercel runtime logs for errors.

## Release checks

Apply the quickpay migrations first. This version reads columns and calls SQL
functions that only exist after quickpay's migrations up to and including
`20261205100000_plugin_key_hashes` (`users.deletedAt`, `deletionRequestedAt`
and `stripeSubscriptionStatus`, `sessions.createdAt`, `orders.claimToken` and
the dispute columns, `shop_invites.discordUserId`, `promo_code_reservations`,
the legal, theme draft, GitHub and admin tables, `credentials.keyHash`,
`keyPrefix` and `shopId`, and the `account_deletion_*` and
`account_data_export` functions). Run
`node scripts/migrate.mjs` in quickpay, confirm
`node scripts/migrate.mjs --status` reports nothing pending, and only then
deploy quickshop. Deployed before them, every signed-in API route, the plugin
routes and the Stripe webhook fail with a missing column, and account deletion
and export fail on the missing functions.

```bash
npm run lint
npm test
npm audit
npm run build
```

Configure both Stripe webhook destinations at `/api/webhooks/stripe` to receive
`checkout.session.completed` and `checkout.session.async_payment_succeeded`.
The platform destination also needs `customer.subscription.updated` and
`customer.subscription.deleted`. Orders and Pro access wait for a paid checkout
(or a no-payment-required subscription trial); delayed payments are fulfilled
when Stripe confirms success.

The connected destination also needs `checkout.session.expired` and
`checkout.session.async_payment_failed`. A limited promo code reserves one use
when a checkout starts, and these events hand the use back when the buyer never
pays. Checkouts expire after 31 minutes, and a full code also reclaims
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
`charge.dispute.created`, `charge.dispute.updated` and `charge.dispute.closed`.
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
the delete is refused with 503). A payment, refund or dispute that still
arrives for a deleted shop is acked, logged and mailed to the seller who owns
the Stripe account, so they can refund or answer it in the Stripe Dashboard.

Subscription events are never trusted as they arrive: the handler re-reads the
subscription from Stripe, grants Pro only for an active or trialing quickshop
Pro price, and downgrades only the subscription stored on the user. A subscription
that is not active or trialing (past_due, unpaid, canceled) moves the account to
Basic but keeps `stripeSubscriptionId` and records `stripeSubscriptionStatus`,
so the shared deletion check keeps blocking until Stripe ends it. Before the
deletion page lists blockers and again before it deletes, quickshop re-reads the
stored subscription from Stripe and, when that one has ended, lists the
customer's subscriptions and tracks any quickshop Pro subscription that has not
ended, so a retrying past_due one still blocks the deletion. An event for a
deleted account never writes to it; a quickshop Pro subscription that is still
running on a deleted account is canceled in Stripe. Pro lives in
the `users.accountType` column that quickshop shares with quickpay, so one Pro
account covers both apps, as before. quickshop never grants Pro for a quickpay
subscription; quickpay's own webhook does that.

A Pro checkout first creates the user's Stripe customer (idempotently, stored
only while the column is empty), refuses with 409 while that customer has an
active, trialing or past_due quickshop Pro subscription, expires the user's
other open quickshop Pro checkouts and holds a per user advisory lock, so a
second tab or double click gets 409 instead of a second checkout. If a second
quickshop Pro subscription still becomes active while the stored one is active,
the webhook refunds its latest paid invoice and cancels it without proration,
both with idempotency keys. quickpay subscriptions and checkouts on the shared
customer are never expired, refunded or canceled by quickshop.

Discord sign-in adopts an existing `users` row by its verified, unique email
only when that row has no linked account, API key or live session and its
stored Discord avatar, if it has one, names the same Discord id (quickpay does
the same). A legacy row without such an avatar is still adopted by its verified
email. Whether to close that remaining case, for example with a manual claim
step, is an open owner decision.

Rate limits key on the client address from `x-vercel-forwarded-for`, then
`x-real-ip`, then the last `x-forwarded-for` hop, with IPv6 addresses grouped by
their /64. Run the app on Vercel or behind a proxy that overwrites those headers. The admin login, data export and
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
| [**minecraft-plugin**](https://github.com/quick-systems/minecraft-plugin) | The Spigot plugin that delivers paid orders in game. |
| [**quickshop-themes**](https://github.com/quick-systems/quickshop-themes) | Community CSS themes for storefronts. |
| [**quickpay**](https://github.com/quick-systems/quickpay) | Payments for Discord servers and websites, on the same Stripe Connect plumbing. |
| [**quickpay-bot**](https://github.com/quick-systems/quickpay-bot) | The Discord bot half of quickpay. |

## License

See [LICENSE](LICENSE). Copyright 2024 to 2026
[xKotelek](https://kotelek.dev).
