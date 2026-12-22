// The quickshop blog: practical guides for Minecraft server owners. Every product fact here comes
// from the code or the docs (src/content/docs.js, src/content/seller-guide.js, src/lib/plans.js);
// fees and prices are read from plans.js so they never drift. Links use [label](href).
//
// Blocks: { type: "p" | "h2" | "list" | "steps" | "code" | "note" | "table" }.

import { CURRENCIES, formatMoney, minimumOrder } from "@/lib/currencies";
import { LOCALES } from "@/lib/locales";
import { formatPercent, planCatalog } from "@/lib/plans";

const PLANS = planCatalog();
const FREE_FEE = formatPercent(PLANS.BASIC.feePercent);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const PRO_USD = PLANS.PRO.prices.USD;
const NETWORK_USD = PLANS.NETWORK.prices.USD;
const LANGUAGES = LOCALES.length;
const CURRENCY_COUNT = CURRENCIES.length;

// What the platform fee comes to at a monthly sales volume, plan price included. Stripe's fees are separate.
const monthly = (id, sales) => Math.round((PLANS[id].prices.USD + (sales * PLANS[id].feePercent) / 100) * 100) / 100;
const usd = (amount) => `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
const FEE_ROWS = [500, 1000, 3000].map((sales) => [usd(sales), usd(monthly("BASIC", sales)), usd(monthly("PRO", sales)), usd(monthly("NETWORK", sales))]);

export const BLOG_PUBLISHED = "2026-12-22";

export const POSTS = [
  {
    slug: "how-to-create-a-minecraft-server-store",
    alternates: { pl: "/pl/jak-zrobic-itemshop-minecraft" },
    title: "How to create a Minecraft server store, step by step",
    description:
      "Set up a webstore for your Minecraft server: create the shop, connect Stripe, add ranks with their commands, install the delivery plugin and test a purchase before launch.",
    summary: "From an empty dashboard to a store that takes payments and delivers in game, in six steps.",
    published: BLOG_PUBLISHED,
    minutes: 7,
    related: ["/minecraft-server-store", "/features/minecraft-plugin", "/features/stripe-payments", "/pricing"],
    blocks: [
      { type: "p", text: "A server store has three moving parts: a page where players pick what they want, a payment provider that takes the money, and something on your server that hands out the purchase. With quickshop those are your store page, your own Stripe account and the quickshop plugin. This guide walks through all of it in the order that avoids dead ends." },
      { type: "note", text: "You need a Discord account to sign in, a Stripe account that can accept payments in your country, and a Minecraft Java Edition server where you can install plugins (Spigot or Paper 1.8.8 and newer, Folia 1.20.1 and newer, or a BungeeCord, Waterfall or Velocity network)." },
      { type: "h2", text: "1. Create the shop" },
      { type: "p", text: `Sign in, open the dashboard and click New shop. The guided setup asks for a name, the game, a currency and a language, with a live preview beside it. Players pay in the shop's one currency (there are ${CURRENCY_COUNT} to choose from) and the store, cart and Stripe checkout speak the language you pick (one of ${LANGUAGES}). Both can be changed later in Settings.` },
      { type: "h2", text: "2. Connect Stripe" },
      { type: "p", text: "Open Wallet and click Connect Stripe. Stripe asks for your business and bank details on its own pages and sends you back. Nothing can be sold before this, because payments are created directly on your account. The status moves from Setup unfinished to In review to Connected; review usually clears within a day. More in [Connecting Stripe to your Minecraft store](/blog/connect-stripe-to-your-minecraft-store)." },
      { type: "h2", text: "3. Pick a theme" },
      { type: "p", text: "A new shop is not open yet: its page answers not found until a theme is installed. Open Themes, try any of them live, and install one on the shop. Look then lets you change colours, cards, buttons and the hero on top of the theme, on every plan." },
      { type: "h2", text: "4. Add products and their commands" },
      { type: "p", text: "Open Products and add what you sell: a name, a price, an optional image and description, and the console commands that deliver it. {player} becomes the buyer's name, so a rank is one LuckPerms command:" },
      { type: "code", text: "lp user {player} parent add vip" },
      { type: "p", text: "Use Limit per order 1 for anything a player only needs once, and Original price to show a sale. Moving from Tebex or CraftingStore? The importer copies your packages as hidden products, see [moving your store](/migrate)." },
      { type: "h2", text: "5. Install the plugin" },
      { type: "steps", items: [
        "Download the jar from the shop page (or the plugin's GitHub releases), drop it into plugins and start the server once.",
        "On the shop's Settings page, create an API key (it is shown once) and copy the shop ID.",
        "Paste both into plugins/quickshop/config.yml as shopId and apiKey, then run /quickshop reload.",
        "Run /quickshop test. \"Connected to the API successfully.\" means the server is linked.",
      ] },
      { type: "p", text: "On a network, read [selling across a BungeeCord or Velocity network](/blog/sell-on-a-bungeecord-or-velocity-network) first, so each order runs on the right backend." },
      { type: "h2", text: "6. Test a delivery, then share the link" },
      { type: "p", text: "Generate a voucher for one of your products, redeem it on your store page with your own username and watch the commands run. It costs nothing and shows in Orders as a free order. When it works, share the store link from View on the shop page, or put the store on [your own domain](/features/custom-domains)." },
      { type: "h2", text: "Before you launch" },
      { type: "list", items: [
        "Read Mojang's usage guidelines: you may not sell gameplay advantages over other players. The [donation store page](/minecraft-donation-store) sums up what is allowed.",
        "You are the seller of record. Taxes, refunds and chargebacks on your sales are yours, in your own Stripe account.",
        `The platform fee depends on your plan: ${FREE_FEE} on Free, ${PRO_FEE} on Pro and ${NETWORK_FEE} on Network. Stripe's processing fees are separate. See [pricing](/pricing).`,
      ] },
    ],
  },
  {
    slug: "sell-minecraft-ranks-with-automatic-delivery",
    title: "How to sell ranks on a Minecraft server with automatic delivery",
    description:
      "Sell VIP and MVP ranks that are granted the moment a player pays: LuckPerms commands, temporary ranks, variables, offline players and how to test it all for free.",
    summary: "The commands behind a rank, permanent or for 30 days, and what happens when the buyer is offline.",
    published: BLOG_PUBLISHED,
    minutes: 6,
    related: ["/features/minecraft-plugin", "/minecraft-server-store", "/blog/how-to-price-minecraft-ranks"],
    blocks: [
      { type: "p", text: "A rank is the most common thing a Minecraft server sells, and the easiest to deliver automatically: it is one permissions command. On quickshop each product carries the console commands that deliver it, and the plugin on your server runs them once the payment is confirmed." },
      { type: "h2", text: "The rank command" },
      { type: "p", text: "Most servers manage ranks with LuckPerms. A permanent rank adds the player to a group:" },
      { type: "code", text: "lp user {player} parent add vip" },
      { type: "p", text: "A rank for a limited time uses addtemp with a duration. quickshop has this as a preset (Rank for 30 days):" },
      { type: "code", text: "lp user {player} parent addtemp vip 30d" },
      { type: "p", text: "Add a second line to thank the buyer in chat. Commands run top to bottom, once per unit bought:" },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "h2", text: "Variables you can use" },
      { type: "table", columns: ["Variable", "Becomes"], rows: [
        ["{player}", "The buyer's Minecraft username, filled in by the plugin ({{player}} and %player% work too)"],
        ["{product}", "The product name"],
        ["{price}", "The price of one unit, before promo codes"],
        ["{currency}", "Your shop's currency code"],
        ["{shop}", "Your shop's name"],
        ["{order_id}", "The order ID, handy for logs and support"],
      ] },
      { type: "h2", text: "Set a limit per order" },
      { type: "p", text: "A player needs a rank once. Set Limit per order to 1 so nobody buys three VIP ranks by accident. Without a limit a product allows up to 64 per order, which suits crate keys and in-game currency." },
      { type: "h2", text: "When the buyer is offline" },
      { type: "p", text: "By default the plugin delivers even when the buyer is not online (deliverToOfflinePlayers: true). LuckPerms commands work for offline players, so ranks are fine. Commands that need the player in game, such as give, fail while they are away. Set deliverToOfflinePlayers: false on that server and the order waits until the buyer is online." },
      { type: "h2", text: "What makes delivery reliable" },
      { type: "list", items: [
        "The plugin polls for paid orders every few seconds (checkIntervalSeconds, 5 by default), so a paid rank usually arrives within seconds.",
        "If the server is offline when someone buys, the order waits and is delivered on the next poll.",
        "Each order is claimed once with a claim token saved in a delivery journal, so a lost answer or a crash does not hand out the rank twice.",
        "Refunded orders are never delivered, and an order with an open dispute is held until Stripe closes it.",
      ] },
      { type: "h2", text: "Test it without paying" },
      { type: "p", text: "Create a voucher for the rank and redeem it on your store with your own name. The plugin delivers it like a paid order, and the order page shows the exact commands that ran." },
      { type: "h2", text: "Keep ranks within the rules" },
      { type: "p", text: "Mojang's usage guidelines allow ranks with cosmetic perks (chat colours, particles, name tags) and perks that do not give an advantage over other players. Stronger kits or weapons for PvP are pay-to-win and not allowed. See [what a donation store may sell](/minecraft-donation-store) and [how to price your ranks](/blog/how-to-price-minecraft-ranks)." },
    ],
  },
  {
    slug: "connect-stripe-to-your-minecraft-store",
    title: "Connecting Stripe to your Minecraft store: payouts, fees and payment methods",
    description:
      "How Stripe works behind a quickshop store: your own Stripe account, direct charges, BLIK, iDEAL and Apple Pay, platform and Stripe fees, payouts, refunds and disputes.",
    summary: "Where the money goes when a player pays, which payment methods they see, and what you handle yourself.",
    published: BLOG_PUBLISHED,
    minutes: 6,
    related: ["/features/stripe-payments", "/pricing", "/blog/how-to-create-a-minecraft-server-store"],
    blocks: [
      { type: "p", text: "Every quickshop store takes payments on the seller's own Stripe account. The player pays on Stripe Checkout, the charge is created directly on your account, and Stripe pays your balance out to your bank. quickshop never holds your money and never sees card details or your Stripe API keys." },
      { type: "h2", text: "Connect your account" },
      { type: "steps", items: [
        "Open Wallet in the dashboard and click Connect Stripe.",
        "Enter your business and bank details on Stripe's pages. Many server owners sign up as an individual.",
        "Back on Wallet, the status shows Setup unfinished, In review or Connected. In review usually clears within a day.",
        "When it shows Connected, the checklist confirms business details, card payments and payouts.",
      ] },
      { type: "p", text: "One Stripe account serves every shop you own. Shops you only help run as a team member are paid into their owner's account." },
      { type: "h2", text: "Payment methods your players see" },
      { type: "p", text: "Stripe chooses the methods for each buyer from the ones switched on in your account that fit their country, your shop's currency and the amount." },
      { type: "table", columns: ["Method", "Shop currency"], rows: [
        ["Cards, Apple Pay, Google Pay, Link", "Any"],
        ["BLIK", "PLN"],
        ["Przelewy24", "PLN or EUR"],
        ["iDEAL, Bancontact, EPS", "EUR"],
      ] },
      { type: "p", text: "Turn on more in your Stripe Dashboard under Settings, Payment methods. PayPal and paysafecard are not available: Stripe does not offer PayPal to platforms where each seller takes payments on their own account, and Stripe does not process paysafecard." },
      { type: "h2", text: "Fees" },
      { type: "p", text: `quickshop takes a platform fee per sale by plan: ${FREE_FEE} on Free, ${PRO_FEE} on Pro and ${NETWORK_FEE} on Network. It is taken at the moment of the sale, so there is nothing to pay later, and refunding an order from quickshop returns it. Stripe's own processing fee is separate and comes out of your Stripe balance.` },
      { type: "h2", text: "Payouts" },
      { type: "p", text: "Stripe pays your balance out automatically on its normal schedule. There are no payout requests and no waiting on quickshop. Wallet shows what you earned per currency, after refunds." },
      { type: "h2", text: "Refunds and disputes" },
      { type: "list", items: [
        "Refund order on an order page returns the full amount from your Stripe account, and quickshop returns its platform fee on it.",
        "When a buyer disputes a payment, an undelivered order is held until Stripe closes the dispute. Respond in your Stripe Dashboard before the deadline.",
        "You are the seller of record, so taxes, refunds and chargebacks are yours. Invoices for buyers on Wallet can have Stripe issue an invoice for every payment.",
      ] },
    ],
  },
  {
    slug: "minecraft-store-custom-domain",
    title: "How to put your Minecraft store on a custom domain",
    description:
      "Open your quickshop store on shop.yourserver.net: the DNS records to add, why Cloudflare must be set to DNS only, how HTTPS is issued and what to do when Check DNS fails.",
    summary: "Two DNS records, one check, and your store opens on your own domain with HTTPS.",
    published: BLOG_PUBLISHED,
    minutes: 5,
    related: ["/features/custom-domains", "/pricing", "/blog/how-to-create-a-minecraft-server-store"],
    blocks: [
      { type: "p", text: "Your store always has its quickshop link. On the Pro and Network plans it can also open on a domain you own, such as shop.yourserver.net. Checkout, the plugin and delivery work the same, and buyers come back to your domain after paying on Stripe." },
      { type: "h2", text: "Pick the address" },
      { type: "p", text: "A subdomain like shop.yourserver.net is the easiest: it uses a CNAME record, which every DNS provider supports. A root domain like yourserver.net cannot have a CNAME at most providers, so it uses A records (or ALIAS, ANAME or CNAME flattening where your provider has them)." },
      { type: "h2", text: "Add the records" },
      { type: "steps", items: [
        "Open the shop's Settings, find Custom domain, enter the domain and click Add domain.",
        "If the dashboard offers Connect with Cloudflare, approve it and Cloudflare adds the records for you. Otherwise add them by hand where your DNS is managed.",
        "Create each record exactly as the dashboard's table shows: a CNAME (or A records) pointing at quickshop, and a TXT record named _quickshop that proves the domain is yours.",
        "Wait a few minutes and click Check DNS. When both checks pass, the domain shows Live.",
      ] },
      { type: "note", text: "On Cloudflare, set the CNAME or A record to DNS only (grey cloud), never Proxied (orange cloud). A proxied record hides quickshop's address, so Check DNS fails and the domain cannot get its certificate." },
      { type: "h2", text: "HTTPS" },
      { type: "p", text: "There is nothing to upload. The certificate is issued on the first visit to the domain, which can take a few seconds. If the browser shows a certificate warning, wait a minute and reload." },
      { type: "h2", text: "When Check DNS does not pass" },
      { type: "table", columns: ["Message", "Fix"], rows: [
        ["No CNAME record / No A record", "The record is missing or not published yet. Check its name and wait a few minutes."],
        ["Proxied by Cloudflare", "Set Proxy status to DNS only (grey cloud)."],
        ["Points somewhere else", "Change the value to the one the dashboard shows."],
        ["Ownership TXT not found yet", "Create the TXT record from the dashboard and wait a few minutes."],
      ] },
      { type: "p", text: "Most providers publish records within minutes, some take a few hours, and rarely up to 48 hours. A TTL of 300 seconds while you set up helps changes show sooner." },
      { type: "h2", text: "If you change plan" },
      { type: "p", text: "Back on Free, the domain stops opening the store but stays saved, and works again as soon as the owner is on Pro or Network. The quickshop link keeps working the whole time. Compare plans on the [pricing page](/pricing)." },
    ],
  },
  {
    slug: "how-to-price-minecraft-ranks",
    title: "How to price ranks and items on a Minecraft server store",
    description:
      "A practical way to set prices for ranks, keys and cosmetics: what Mojang allows you to sell, tiers, currency minimums, sales, promo codes and what fees take from each sale.",
    summary: "A method, not magic numbers: build tiers from what each perk is worth, then check the rules and the fees.",
    published: BLOG_PUBLISHED,
    minutes: 6,
    related: ["/pricing", "/minecraft-donation-store", "/blog/sell-minecraft-ranks-with-automatic-delivery"],
    blocks: [
      { type: "p", text: "There is no right price for a VIP rank: it depends on your community, your perks and how much your players can spend. What you can get right is the structure, the rules and the arithmetic. This guide covers those three." },
      { type: "h2", text: "Start from what is allowed" },
      { type: "p", text: "Mojang's Minecraft Usage Guidelines decide what a server may sell. Cosmetics, server access at one price for everyone, and perks that do not give an advantage over other players are fine. Pay-to-win items, capes and anything that looks official are not. The [donation store page](/minecraft-donation-store) summarises the rules; read the full guidelines at minecraft.net/usage-guidelines." },
      { type: "h2", text: "Build tiers from the perks" },
      { type: "list", items: [
        "List every perk you can offer within the rules: chat colours, particles, pets, extra homes, a reserved slot, a cosmetic tag.",
        "Group them into a few tiers that each add something visible, so the next tier is an easy step up.",
        "Keep the cheapest tier affordable for a younger player and the top one clearly special. Three or four tiers are easier to read than ten.",
        "Offer time-limited ranks (LuckPerms addtemp, for example 30d) next to permanent ones if your players prefer smaller payments.",
      ] },
      { type: "h2", text: "Check the currency minimum" },
      { type: "p", text: `Every paid order must reach Stripe's minimum for the shop's currency, after promo codes: for example ${formatMoney(minimumOrder("USD"), "USD")}, ${formatMoney(minimumOrder("EUR"), "EUR")}, ${formatMoney(minimumOrder("GBP"), "GBP")} or ${formatMoney(minimumOrder("PLN"), "PLN")}. If your Stripe payouts are in another currency, the converted total must reach that currency's minimum too, so pricing in your payout currency avoids surprises.` },
      { type: "h2", text: "Use sales and codes, not constant discounts" },
      { type: "list", items: [
        "Original price shows a crossed-out price next to the real one, for a sale.",
        "Promo codes give a percentage off, with an optional limit on uses. Delete a code when the promotion ends.",
        "Vouchers give one unit of a product free, for giveaways and events.",
      ] },
      { type: "h2", text: "Know what each sale costs you" },
      { type: "p", text: `The platform fee is ${FREE_FEE} on Free, ${PRO_FEE} on Pro (${usd(PRO_USD)} a month) and ${NETWORK_FEE} on Network (${usd(NETWORK_USD)} a month). What you pay quickshop in a month, plan included, at a few sales volumes in USD:` },
      { type: "table", columns: ["Sales in a month", "Free", "Pro", "Network"], rows: FEE_ROWS },
      { type: "p", text: "Stripe's processing fees come on top on every plan and depend on the payment method and the buyer's country. The [pricing page](/pricing) has a calculator for any volume, in USD, EUR or PLN." },
      { type: "h2", text: "Then watch the numbers" },
      { type: "p", text: "The shop page charts revenue and orders over 7 and 30 days on Free, up to 90 days on Pro and 365 days on Network, compared with the period before. Change one thing at a time, such as a price or a new tier, and compare." },
    ],
  },
  {
    slug: "sell-on-a-bungeecord-or-velocity-network",
    title: "Selling on a Minecraft network: BungeeCord, Waterfall and Velocity",
    description:
      "Run one store for a whole network of SkyBlock, BedWars, survival or prison servers: server modes, routing each order to the right backend and delivering proxy commands on Velocity.",
    summary: "One store, many backends: route every product to the server that should run its commands.",
    published: BLOG_PUBLISHED,
    minutes: 6,
    related: ["/features/minecraft-plugin", "/minecraft-server-store", "/blog/sell-minecraft-ranks-with-automatic-delivery"],
    blocks: [
      { type: "p", text: "A network sells different things on different servers: a SkyBlock island upgrade only makes sense on SkyBlock, a BedWars cosmetic only on BedWars. quickshop handles this with server modes. Each mode is one backend server, each product belongs to a mode, and each order runs only on the backend it belongs to." },
      { type: "h2", text: "Where the plugin goes" },
      { type: "table", columns: ["Platform", "Plugin"], rows: [
        ["Backends on Spigot, Paper (1.8.8 and newer) or Folia (1.20.1 and newer)", "On every backend that delivers orders"],
        ["BungeeCord or Waterfall proxy", "Not on the proxy. Install it on the backends."],
        ["Velocity proxy (Velocity 3.4 API, Java 17)", "Optional, for products whose commands are proxy commands"],
      ] },
      { type: "h2", text: "Set up the modes" },
      { type: "steps", items: [
        "In the shop, open Server modes and add one mode per backend, with its internal address, for example 10.0.0.5:25565.",
        "Install the same jar on every backend with the same shopId and an API key.",
        "In each backend's config.yml, set serverInternalIp to that server's address, exactly as in the mode: same text, same port.",
        "Give every product a mode.",
      ] },
      { type: "p", text: "On your store, players pick a mode and see its products. A checkout cannot mix modes with different addresses. If a mode changes while someone is paying, the order is split so every server runs only its own products' commands." },
      { type: "h2", text: "Proxy commands on Velocity" },
      { type: "p", text: "Some commands only exist on the proxy, such as LuckPerms on Velocity:" },
      { type: "code", text: "lpv user {player} parent add vip" },
      { type: "p", text: "Put the same jar on the Velocity proxy, add a mode for it with the address proxy, set serverInternalIp: 'proxy' in the proxy's config.yml and give those products that mode. On the proxy, use /quickshopv test to check the connection." },
      { type: "h2", text: "Rules worth knowing" },
      { type: "list", items: [
        "A product without a mode can be delivered by whichever backend claims it first. On a network, give every product a mode unless any server may deliver it.",
        "A backend with serverInternalIp left blank runs every order, including other servers' orders. Set it on every backend.",
        "A mode without an internal address only groups products on the store, without routing.",
        "A reward for the whole network needs a command that works from one backend, such as a LuckPerms command when LuckPerms shares its data between backends.",
        "Up to 30 modes per shop.",
      ] },
      { type: "p", text: "A single server needs none of this: leave Server modes empty and every order is delivered on that server. More on the plugin on the [Minecraft plugin page](/features/minecraft-plugin)." },
    ],
  },
];

export const postBySlug = (slug) => POSTS.find((post) => post.slug === slug) ?? null;
