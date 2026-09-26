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
3. **Add items** with a price and the command to run.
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

Every environment variable is documented in [`.env.example`](.env.example).
R2 and SMTP are optional: leaving them blank disables uploads and the deletion
confirmation email respectively.

## Release checks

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
