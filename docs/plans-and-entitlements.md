# Plans, entitlements and the December 2026 product expansion

## One plan contract, two apps

Quickshop and quickpay sell one subscription. `src/lib/plans.js` is the single definition of plans and is byte-identical
in both repos below `export const PLAN_IDS` (`tests/plans.test.mjs` diffs it against `../quickpay/src/lib/plans.js`).
Change it in one repo, copy the same span to the other, and ship both.

| | Free | Pro | Network |
|---|---|---|---|
| Price per month | 0 | $12 / €12 / 49 PLN | $29 / €29 / 119 PLN |
| Platform fee per sale | 5% | 1.5% | 0% |
| Stores (`shops`) | 1 | 5 | unlimited (fair use 100) |
| Servers per store (`serversPerShop`) | 1 | 5 | unlimited (fair use 100) |
| Visible products per store (`activeProductsPerShop`) | 25 | 250 | unlimited (fair use 5000) |
| Team members besides the owner (`teamMembers`) | 0 | 3 | 15 |
| Sales history (`analyticsDays`) | 30 days | 90 days | 365 days |
| Quickpay: Discord servers / websites / active products | 1 / 1 / 25 | 3 / 5 / 250 | unlimited (fair use 100 / 100 / 5000) |

Features (`planAllows(user, feature)`): Free has none. Pro has premiumThemes, customDomain, advancedAppearance,
advancedProducts, scheduledPromotions, advancedCoupons, advancedAnalytics, exports, branding, affiliates, automations.
Network has all of them plus customCss, apiAccess, advancedRoles, networkManagement, prioritySupport, webhookEndpoints.

Prices and fees can still be overridden with the `NEXT_PUBLIC_PLAN_*` variables. Stripe recurring prices are unchanged
(lookup keys `quicksystems_{pro,network}_monthly_{pln,eur,usd}`).

## Enforcement

`src/lib/entitlements.js` is the server-side gate: `limitCheck(owner, key, count)` and `featureCheck(owner, feature)`
return a denial, `planDenied(denial)` turns it into the 403 every route sends:

```json
{ "error": true, "message": "...", "code": "plan_limit" | "plan_feature", "limit" | "feature": "...",
  "max": 25, "current": 25, "plan": "BASIC", "upgrade": "PRO" | "NETWORK" | null }
```

`upgrade` is null at a fair-use cap. The plan of a store is its owner's plan, grants included. Limits are counted inside
a transaction behind a Postgres advisory lock (per seller for stores, per store for products, servers and seats), so
parallel requests cannot pass a limit together. The dashboard renders denials with
`src/components/dash/UpgradePrompt.js`; hiding a button is never the only check.

What counts:
- Stores: stores the seller owns.
- Servers: distinct internal addresses set on a store's server modes (categories with an address). Modes without an
  address deliver to any server and do not count.
- Visible products: products with `hidden = false`. Hidden products and imports (which arrive hidden) never count.
- Team seats: members plus pending invites when inviting; members only when an invite is accepted.

Team roles (`src/lib/shop-roles.js`): owner, manager (the default, the access every member had before roles), editor,
support, viewer. Picking a role other than manager needs Network. Capabilities: catalog, orders, refunds, deliveries,
reports, storefront. Buyer emails are visible only to the owner and managers.

## Downgrades and grandfathering

Nothing is deleted, hidden or paused when a plan ends or shrinks. Existing stores, products, server modes, members and
codes keep working; only adding more beyond the new plan is refused. Paid settings already saved keep working
(variants, bundles, stock, scheduled sales, advanced code rules, sales goal, recent purchases, roles) and can always be
removed, but not added or changed. Three things follow the live plan: premium themes and custom CSS stop rendering
(the stored values are kept, so upgrading again restores them), a custom domain stops serving, and the
"Powered by quickshop" credit returns. Premium themes are no longer cleared from the database on downgrade.

Production on 2026-12-22 had 11 users (10 Free, 1 Network) and 2 stores, both owned by the Network account, so no
account was over the new Free limits.

## What changed (feature matrix)

| Area | Before | Now |
|---|---|---|
| Products | price, original price, per-order max, hidden | + options (variants) with own price and commands, bundles, minimum per order, stock, scheduled sale (percent or price, countdown), badges, featured, publish window, manual order, bulk actions |
| Checkout | silent clamp to max, percent codes | prices only from the database incl. options and sales, min/max/stock refused with a message, Stripe line names "Product · Option" |
| Discount codes | percent, usage limit, expiry (not settable) | + fixed amount, start and end dates, minimum cart, product and category limits, per-player limit, sale stacking, storefront preview |
| Storefront | categories, cart | + search, sort, featured row, badges, sale countdown, stock notes, option picker, persisted cart, code preview, announcement bar, sales goal, recent purchases, Discord button |
| Design | themes, look settings, section order | + goal and recent sections, branding (hide credit, favicon), Network custom CSS with reset and pause |
| Delivery | delivered / pending / held / refunded | + failed state, attempts, delivery history, retry, per-server heartbeat, Servers page, Network overview |
| Reports | daily sales chart | + revenue by product, category, server, code; refunds, disputes, repeat buyers; CSV exports; store backup |
| Team | owner + members with full access | seat limits, roles |
| API | plugin keys only | Network read-only REST API (`/api/v1`) with separate `qsa_` keys |
| Pricing page | break-even calculator | plan comparison with exact prices, fees, limits and examples; calculator removed everywhere |

Bundles: saves that set or change a bundle, and deletes, run under one lock per store, so two saves cannot make
bundles of each other, and a product a bundle delivers cannot be deleted until it leaves the bundle.

Plugin keys of team members deliver only while the member's role includes deliveries (checked on every request).

Not built on purpose: gift cards with a balance (vouchers already cover free items; a stored balance would make
quickshop hold value for sellers).

Stock is held while a checkout is open: checkout takes the units when it opens the Stripe page, a paid order keeps them,
and an expired or failed checkout gives them back.

The plugin sends server stats since 1.10.0 and reports failed commands with its claim token since 1.11.0; both stay
optional for older plugins.

## Database changes

All additive, written once in `quickpay/prisma/migrations/20261222200000_quickshop_expansion` (quickpay owns the
migrations of the shared `quicksystems` schema): `products.config` JSONB, `products.stock`, `promo_codes.rules` JSONB,
`orders.promoCodeId`, `orders.discountAmount`, `orders.deliveryAttempts` (default 0), `orders.lastAttemptAt`,
`orders.deliveryError`, `shops.storefront` JSONB, `shops.customCss`, `shop_members.role`, and the tables
`plugin_servers` and `order_events`. Stock holds came later in `20261223160000_quickshop_stock_holds` (table
`stock_holds`). Nothing renamed or dropped, so the previous quickshop and quickpay versions keep
working on the new schema. Rollback is a code revert; the columns can stay.
