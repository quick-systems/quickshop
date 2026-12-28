import { ANALYTICS_DAYS, PLATFORM_FEE_PERCENT } from "@/lib/config";
import { CURRENCIES, formatMoney, minimumOrder } from "@/lib/currencies";
import { LOCALES } from "@/lib/locales";
import { MOTD_LIMITS } from "@/lib/motd";
import { COMMAND_PRESETS, COMMAND_VARIABLES } from "@/lib/product-commands";
import { PRODUCT_LIMITS, productPriceLimits } from "@/lib/product-input";
import { MAX_CODE_LENGTH, MAX_USAGE_LIMIT } from "@/lib/promo-code-form";
import { MAX_NETWORK_ADDRESS, MAX_SHOP_NAME } from "@/lib/shop-settings";
import { PLAN_CURRENCIES, formatPercent, formatPlanAmount, planCatalog } from "@/lib/plans";
import { MAX_PALETTES } from "@/lib/theme-contract";
import { customDomainPlans, customDomainsEnabled, proxyHost } from "@/lib/custom-domain-server";
import { domainConnectConfig } from "@/lib/domain-connect";
import { IMPORT_DOC, SELLER_GUIDE_DOCS } from "@/content/seller-guide";
import { API_REFERENCE_DOC } from "@/content/api-reference";

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "None" : formatPercent(PLANS[id].feePercent));
const SHOP_LIMIT = PLANS.BASIC.maxShops;
// The plan table reads every limit and feature from the catalog, Free, Pro and Network in that order.
const PLAN_ORDER = ["BASIC", "PRO", "NETWORK"];
const planHas = (feature, yes, no) => PLAN_ORDER.map((id) => (PLANS[id].features[feature] ? yes : no));
const planCount = (key, unlimited) => PLAN_ORDER.map((id) => (PLANS[id].limits[key] == null ? unlimited : String(PLANS[id].limits[key])));
const planSeats = (none, withRoles) =>
  PLAN_ORDER.map((id) => {
    const seats = PLANS[id].limits.teamMembers;
    if (!seats) return none;
    return PLANS[id].features.advancedRoles ? withRoles.replace("{n}", seats) : String(seats);
  });
const FREE_LIMITS = PLANS.BASIC.limits;
const PRO_LIMITS = PLANS.PRO.limits;
const NETWORK_LIMITS = PLANS.NETWORK.limits;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currency.label})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("en-US");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [
    `${currency.code} (${currency.label})`,
    formatMoney(minimumOrder(currency.code), currency.code),
    `${min} to ${max.toLocaleString("en-US")}`,
  ];
});

const CUSTOM_DOMAIN = {
  section: "Selling",
  slug: "custom-domain",
  title: "Custom domain",
  summary: "Open your store on your own domain, like shop.example.com.",
  blocks: [
    { type: "p", text: "Your store can open on a domain you own, such as shop.example.com, instead of its quickshop link. Checkout, the plugin and delivery work the same, buyers come back to your domain after paying on Stripe, and the quickshop link keeps working." },
    { type: "heading", text: "Set it up" },
    {
      type: "steps",
      items: [
        "Open the shop's Settings, find Custom domain, enter the domain and click Add domain. The dashboard shows where the DNS for that domain is managed, for example Cloudflare.",
        DOMAIN_CONNECT
          ? "If it offers Connect with Cloudflare, click it, sign in to Cloudflare if asked and approve the change. Cloudflare adds both records set to DNS only and sends you back to Settings, which checks DNS on its own. Otherwise, or if you prefer, click Add records by hand."
          : "Sign in where you manage DNS for that domain (your registrar, Cloudflare, OVH and so on).",
        `${DOMAIN_CONNECT ? "To add the records by hand, create" : "Create"} each one exactly as the dashboard's table shows: type, name, value and, on Cloudflare, Proxy status set to DNS only.`,
        "Wait a few minutes, then click Check DNS. When both checks pass the domain shows Live.",
        "Open the domain. The first visit can take a few seconds while its HTTPS certificate is issued.",
      ],
    },
    { type: "heading", text: "The records" },
    {
      type: "table",
      columns: ["Your domain", "Record", "Value", "Proxy"],
      rows: [
        ["A subdomain, like shop.example.com", "CNAME named shop", PROXY_HOST, "DNS only"],
        ["A root domain, like example.com", "A record named @", "The IP addresses shown in the dashboard, one A record each (and an AAAA record for each IPv6 address it lists)", "DNS only"],
        ["Either", "TXT named _quickshop.shop (or _quickshop for a root domain)", "quickshop-verify= and the code shown in the dashboard", "Not proxied"],
      ],
    },
    { type: "p", text: "The TXT record proves the domain is yours and ties it to this shop, so nobody else can connect it. Keep it in place. Names are relative to your domain, the way most DNS providers want them: shop, @ or _quickshop.shop. If yours asks for the full name, like _quickshop.shop.example.com, use the grey one the dashboard shows under each name." },
    { type: "note", text: "On Cloudflare, the CNAME or A record must be DNS only (grey cloud), never Proxied (orange cloud). The orange cloud hides quickshop's address, so Check DNS fails and your domain cannot get its HTTPS certificate. The dashboard says DNS only next to every record that has a proxy switch." },
    { type: "note", text: `A subdomain is the easiest. A root domain cannot have a CNAME at most providers, so it uses an A record. ALIAS, ANAME or CNAME flattening at the root, pointed at ${PROXY_HOST}, works too. A store can use your domain (example.com) or one subdomain of it (shop.example.com), not a deeper one like a.shop.example.com.` },
    { type: "heading", text: "How long it takes" },
    { type: "p", text: "Most providers publish new records within minutes, some take a few hours, and in rare cases it takes up to 48 hours. Check DNS looks the records up fresh every time, so click it again later if it does not pass yet. A changed record can stay cached for as long as its old TTL, so a TTL of 300 seconds while you set up helps." },
    { type: "heading", text: "Plans and team" },
    { type: "p", text: DOMAINS_ON_BASIC ? "Custom domains work on every plan." : "Custom domains come with the Pro and Network plans. If the shop owner goes back to Free, the domain stops opening the store but stays saved, and it works again as soon as the owner is on Pro or Network." },
    { type: "p", text: "Only the shop owner can add, connect, check or remove the domain. Signing in, the dashboard and the legal pages always open on quickshop itself." },
    { type: "heading", text: "Remove a domain" },
    { type: "p", text: "Click Remove in Settings. The store stops loading on that domain within a minute; then delete the records at your DNS provider." },
    { type: "heading", text: "Troubleshooting" },
    {
      type: "table",
      columns: ["What you see", "Fix"],
      rows: [
        ["Not pointing to quickshop yet: No CNAME record / No A record", "The record is missing or not published yet. Check its name and wait a few minutes."],
        ["Proxied by Cloudflare", "The record is set to Proxied (orange cloud). In Cloudflare, edit it and set Proxy status to DNS only (grey cloud)."],
        ["Points somewhere else", "The CNAME or A record has another value. Change it to the value the dashboard shows."],
        ["Another record is in the way", "An extra A record, or an AAAA (IPv6) record, points elsewhere, so some visitors would miss your store. Delete the one the message names."],
        ["Ownership TXT not found yet", "Create the TXT record with the name and value from the dashboard, then wait a few minutes."],
        ["Ownership TXT has another value", "Copy the value from the dashboard again, without quotes or spaces."],
        ["This domain is connected to another quickshop store", "Someone added it first. If it is yours, add the TXT record shown, delete any other quickshop-verify= TXT record with the same name, wait a few minutes and add the domain again: it moves to your shop."],
        ["Root domains are not available yet", "Use a subdomain, like shop.example.com."],
        ["A certificate or privacy warning in the browser", "Wait a minute and reload; the certificate is issued on the first visit. If it stays, click Check DNS: the domain must show Live."],
        ["A plain Not found page on the domain", "The domain is not Live: it is not verified yet, the shop is not open yet, or the owner is not on Pro or Network."],
      ],
    },
  ],
};

export const DOCS = [
  {
    section: "Getting started",
    slug: "introduction",
    title: "Introduction",
    summary: "What quickshop is and how selling works.",
    blocks: [
      { type: "p", text: "quickshop lets you sell items on your game server - ranks, keys, kits, anything - and have them delivered automatically the moment a player pays. Minecraft Java Edition servers on Spigot and Paper 1.8.8 or newer, Folia 1.20.1 or newer, and BungeeCord, Waterfall or Velocity networks are supported today, with more games coming. See [Supported platforms](#platforms)." },
      { type: "p", text: "There are three parts. The dashboard is where you set up shops, products and payments. Your store page is where players buy. The quickshop plugin on your server picks up paid orders and runs their commands in the console." },
      { type: "p", text: "You keep your own money. Payments are created on your own Stripe account, quickshop never holds a balance, and Stripe pays out to your bank on its normal schedule. Start free, and move to Pro or Network when a lower fee or more shops help." },
      { type: "note", text: "You will need a Discord account to sign in, a Stripe account that can accept payments in your country, and a Minecraft server where you can install plugins." },
      { type: "p", text: "New here? Read [Create a shop](#create-a-shop), [Connect Stripe](#connect-stripe) and [Go live checklist](#go-live) in that order. [Troubleshooting](#troubleshooting) lists the common error messages and what to do about each." },
    ],
  },
  {
    section: "Getting started",
    slug: "create-a-shop",
    title: "Create a shop",
    summary: "Open your first shop in a minute.",
    blocks: [
      { type: "p", text: "Sign in with Discord, open the dashboard and click New shop. A guided setup asks for five things, with a live preview of your store beside it:" },
      {
        type: "table",
        columns: ["Step", "What to choose"],
        rows: [
          ["Name", `What players see in your store header, up to ${MAX_SHOP_NAME} characters.`],
          ["Game", "Minecraft. More games are coming later."],
          ["Currency", "The currency players pay in. Products are priced in it and Stripe charges in it. See [Currencies and languages](#currencies-languages)."],
          ["Language", "The language of your store, cart, messages and Stripe checkout. It starts as your browser's language, and picking a currency such as PLN or JPY suggests the matching language until you choose one yourself."],
          ["Review", "Check everything and click Create shop. Edit jumps back to any step."],
        ],
      },
      { type: "p", text: "You can change the name, currency and language later in the shop's Settings." },
      { type: "heading", text: "After you create it" },
      { type: "p", text: "You land on the shop's page. It shows the total earned, a sales chart, takings for the last 24 hours, 7 days and 30 days, and a Manage grid: Products, Server modes, Promo codes, Vouchers, Orders, Team, MOTD and Settings. Edit opens Settings and View opens your store page in a new tab." },
      { type: "note", text: "A new shop is not open yet. Its store page answers \"not found\" and checkout is refused until you install a theme - the Pick a theme step on the shop page leads there. See [Go live checklist](#go-live)." },
      { type: "heading", text: "How many shops" },
      { type: "p", text: `Free includes ${SHOP_LIMIT} shop you own, Pro up to ${PRO_LIMITS.shops} and Network has no plan limit, under fair use. Shops other people share with you do not count. One shop per server or network is the usual setup. Shops you already have keep working after a move to a smaller plan; you only cannot open another one.` },
      { type: "p", text: "If quickshop asks you to accept the current terms first, read the listed documents, tick the box and continue. Reading, exporting your data and deleting your account never need this." },
    ],
  },
  {
    section: "Getting started",
    slug: "connect-stripe",
    title: "Connect Stripe",
    summary: "Set up payments before you sell.",
    blocks: [
      { type: "p", text: "Open Wallet in the dashboard menu and click Connect Stripe. Stripe asks for your business and bank details on its own pages, then sends you back. Nothing can be sold until this is done, because payments go straight to your account." },
      {
        type: "table",
        columns: ["Status", "What it means"],
        rows: [
          ["Not connected", "No Stripe account yet. Click Connect Stripe."],
          ["Setup unfinished", "Stripe still needs details. Click Finish Stripe setup; the page says how many items Stripe is waiting for."],
          ["In review", "Your details are in and Stripe is checking them. It usually clears within a day with nothing more for you to do. A test mode account can stay here until it is switched to live."],
          ["Connected", "Ready to sell. The page shows your country and payout currency."],
        ],
      },
      { type: "p", text: "The checklist under the status tracks Business details sent, Card payments enabled and Payouts to your bank enabled. Stripe dashboard opens your own Stripe account, where you see payments, refunds, disputes and payouts. Once connected, Invoices for buyers below it turns on Stripe invoices for your sales (see [Invoices and receipts](#invoices))." },
      { type: "note", text: "quickshop never sees your card details or Stripe API keys. One Stripe account serves every shop you own. Shops you only help run as a team member are paid into their owner's Stripe account, not yours." },
    ],
  },
  {
    section: "Getting started",
    slug: "go-live",
    title: "Go live checklist",
    summary: "Everything a shop needs before players can buy.",
    blocks: [
      {
        type: "steps",
        items: [
          "Stripe shows Connected on the Wallet page.",
          "The shop has a theme. Open Themes, pick one and install it on the shop - this is what opens the store.",
          "At least one product with its commands, with Show in store switched on.",
          "The plugin is installed, the shop ID and an API key are in its config, and /quickshop test answers \"Connected to the API successfully.\"",
          "The shop's Settings show Plugin connected under Connecting your server.",
          "Do a test delivery: generate one voucher, redeem it on your store page with your own username, and watch the commands run. It costs nothing and appears in Orders as a free order.",
        ],
      },
      { type: "p", text: "Then share the link from View on the shop page: https://quickshop.kotelek.dev/shop/<your shop ID>. Link previews on Discord and elsewhere show your logo and shop name." },
    ],
  },

  {
    section: "Your shop",
    slug: "shop-settings",
    title: "Shop settings",
    summary: "Every option on the Settings page.",
    blocks: [
      { type: "p", text: "Open a shop and click Settings (or Edit). Changes collect in a bar at the bottom of the screen: Save changes (or Ctrl+S / Cmd+S) saves them, Discard throws them away, and leaving the page asks before dropping unsaved changes." },
      {
        type: "table",
        columns: ["Option", "What it does", "Limits"],
        rows: [
          ["Shop name", "Shown in your store header and link previews.", `Up to ${MAX_SHOP_NAME} characters.`],
          ["Logo", "Shown in your store header and on link previews.", "PNG, JPG, WEBP or GIF, up to 2 MB."],
          ["Currency", "What players pay in. Saving a new one converts every product price, see below.", `One of the ${CURRENCIES.length} supported currencies.`],
          ["Store language", "Players see the store, cart and Stripe checkout in this language. Product names and descriptions stay as you write them.", `One of the ${LOCALES.length} supported languages.`],
          ["Network address", "The public address players join, for example play.example.net. Your store shows a live player count and a Copy IP button. Leave it blank to hide both.", `Up to ${MAX_NETWORK_ADDRESS} characters.`],
        ],
      },
      { type: "heading", text: "Changing the currency" },
      { type: "p", text: "Saving a new currency asks you to confirm, then converts every product price and every original (crossed out) price at today's exchange rate, rounded to cents (whole yen for JPY). Players see the new prices right away. Past orders keep their original currency. Percentage codes need no change. This also converts option prices, fixed sale prices, fixed amount codes, minimum carts and the monthly goal." },
      { type: "note", text: "If today's exchange rate cannot be loaded, nothing is saved and you see \"Today's exchange rate could not be loaded, so nothing was changed.\" Try again a few minutes later." },
      { type: "heading", text: "Theme" },
      { type: "p", text: "The Theme panel shows the installed theme. If it has more than one color palette, the owner can switch palettes here and the store uses the new colors at once. Change theme opens the theme store, and Customize look opens the shop's Look page. See [Themes](#themes) and [Look](#look)." },
      { type: "heading", text: "Connecting your server" },
      { type: "p", text: "This panel walks through the plugin setup: Create a key for this shop, Copy ID, paste both into the plugin config, then run /quickshop test. The status underneath updates once the plugin reaches quickshop. See [Install the plugin](#install-plugin)." },
      { type: "heading", text: "Deleting a shop" },
      { type: "p", text: "Only the owner sees the Danger zone. Delete shop permanently removes the shop with every product, server mode, promo code, voucher, order and uploaded image. Request your data on the Account page first if you want to keep the order history. The delete is refused while:" },
      {
        type: "list",
        items: [
          "an order has an open Stripe dispute - wait until Stripe closes it;",
          "an order from the last 120 days, paid or free, is neither delivered nor refunded - deliver it, mark it as delivered or refund it first;",
          "a Stripe checkout of the shop is still open or waiting for a delayed payment such as a bank transfer - wait until it is paid or expires (checkouts expire after about 30 minutes).",
        ],
      },
    ],
  },
  {
    section: "Your shop",
    slug: "currencies-languages",
    title: "Currencies and languages",
    summary: "What players are charged in and what they read.",
    blocks: [
      { type: "heading", text: "Currencies" },
      { type: "p", text: `A shop has one currency: ${CURRENCY_LIST}. Players always pay in it - there is no currency switcher on the store. If it differs from your payout currency, Stripe converts it.` },
      { type: "p", text: "Every paid order must total at least Stripe's minimum for the currency, after promo codes. The cart shows the minimum while the total is below it, and checkout answers \"Minimum order value is ...\" with the amount. A free order (a 100% code or a voucher) has no minimum. Prices of one product range as below." },
      {
        type: "table",
        columns: ["Currency", "Smallest paid order", "Price of one product"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY has no decimals: prices are whole yen.",
          "If your Stripe payouts are in another currency, Stripe converts the total and it must also meet that currency's minimum (for example 2.00 PLN or 15.00 CZK). A total that falls short gets \"This order is below the smallest payment this shop can accept. Add more items.\" Pricing in your payout currency avoids it.",
        ],
      },
      { type: "heading", text: "Languages" },
      { type: "p", text: `The store speaks the language set in Settings: ${LANGUAGE_LIST}. Players cannot switch it.` },
      { type: "p", text: "Translated: buttons, cart, messages and errors, and the Stripe checkout page (Ukrainian uses Stripe's automatic language). Not translated: anything you type (shop name, products, server modes, MOTD), receipt emails and link previews. Legal pages exist in English and Polish; the other languages link to the English ones." },
    ],
  },
  {
    section: "Your shop",
    slug: "team",
    title: "Invite people to your shop",
    summary: "Let staff manage a shop without sharing your login.",
    blocks: [
      { type: "p", text: `Open a shop and click Team (in the shop menu or the Manage grid) to invite someone to help run it. Invite them by email address, or by their Discord username - the @handle they sign in with, not their display name. Team seats come with the shop owner's plan: none on Free, up to ${PRO_LIMITS.teamMembers} people per shop on Pro and ${NETWORK_LIMITS.teamMembers} on Network, pending invitations included. People already on the team stay after a move to a smaller plan.` },
      {
        type: "steps",
        items: [
          "Open the shop, then Team.",
          "Type their email address or Discord username and click Invite.",
          "They get an email with a link. If there is no address to email, the link is copied to your clipboard so you can send it yourself. Pending invitations lists every link with a copy button.",
          "They sign in with Discord and accept. The shop then appears in their dashboard, marked Shared with you.",
        ],
      },
      { type: "p", text: "An invitation works only for the person it names: an email invitation for the Discord account with that email, a username invitation for the account with that Discord username. It is valid for 7 days, until it is used, or until you revoke it. You can send up to 20 invitations an hour." },
      { type: "p", text: "On Pro everyone on the team manages the whole shop: products, server modes, promo codes, vouchers, MOTD, orders and refunds. On Network you give each person a role that decides what they can do, for example support staff who handle orders and deliveries but not products. An API key they create works for this shop too, so they can run the plugin on their own server." },
      { type: "note", text: "Only you, the owner, can delete the shop, change its theme, palette or look, mark orders as delivered by hand, and invite or remove people - your plan, your other shops and your Stripe payouts stay yours. Remove someone from the Team page and their access, including their API keys for this shop, ends immediately. A team member can also leave a shop on their own." },
      { type: "heading", text: "When an invitation is refused" },
      {
        type: "table",
        columns: ["Message", "What to do"],
        rows: [
          ["This invitation was sent to ...", "They are signed in with a different Discord account. Sign in with the invited one."],
          ["Sign out and sign in with Discord again ...", "quickshop could not read their current Discord username. Signing in again refreshes it."],
          ["More than one account matches this Discord username", "Invite them by email instead."],
          ["This invitation is no longer valid", "It expired, was used or was revoked. Send a new one."],
        ],
      },
    ],
  },
  {
    section: "Your shop",
    slug: "motd",
    title: "Message of the day",
    summary: "Put news and links at the top of your store.",
    blocks: [
      { type: "p", text: "Open a shop and click MOTD. Switch on Show on my store, fill in what you need and save (Ctrl+S / Cmd+S). The preview shows it on desktop and mobile. Nothing shows while the switch is off or every field is empty." },
      {
        type: "table",
        columns: ["Field", "What it is", "Limit"],
        rows: [
          ["Highlight", "A short banner line with a tone: Info, Success, Warning or Danger.", `${MOTD_LIMITS.highlight} characters`],
          ["Title", "A heading, one line.", `${MOTD_LIMITS.title} characters`],
          ["Message", "The main text. Supports **bold**, *italic*, [label](https://example.com) and line breaks; everything else shows as plain text.", `${MOTD_LIMITS.body} characters`],
          ["Notice", "A smaller note, for example maintenance times. Supports bold, italic and links.", `${MOTD_LIMITS.notice} characters`],
          ["Links", "Buttons such as Discord or Rules.", `Up to ${MOTD_LIMITS.links}, labels up to ${MOTD_LIMITS.linkLabel} characters`],
        ],
      },
      { type: "note", text: "Only https:// links are accepted, without a username or password in them. Where the MOTD sits on the page depends on your theme." },
    ],
  },

  {
    section: "Selling",
    slug: "add-products",
    title: "Add products",
    summary: "Create the items players can buy.",
    blocks: [
      { type: "p", text: `In a shop, open Products and click Add a product. A product needs a name, a price and, usually, the commands that deliver it. Free shows up to ${FREE_LIMITS.activeProductsPerShop} products in a store and Pro up to ${PRO_LIMITS.activeProductsPerShop}; Network has no plan limit. Hidden products do not count.` },
      {
        type: "table",
        columns: ["Field", "What it does", "Limits"],
        rows: [
          ["Name", "What the player sees, e.g. \"VIP rank\".", `Required, up to ${PRODUCT_LIMITS.name} characters.`],
          ["Description", "Shown under the name on your store. Line breaks are kept.", `Optional, up to ${PRODUCT_LIMITS.description} characters.`],
          ["Product image", "Shown next to the product on your store page.", "Optional. PNG, JPG, WEBP or GIF, up to 2 MB."],
          ["Server mode", "Shown once the shop has server modes. Orders go to the server of this mode. The default is No specific mode, shows in All.", "See [Server modes and networks](#server-modes)."],
          ["Commands", "Console commands that deliver the purchase. See [Commands and variables](#commands).", `Up to ${PRODUCT_LIMITS.commands} commands, ${PRODUCT_LIMITS.action} characters in total.`],
          ["Price", "The price of one unit in your shop's currency. Use a dot for cents, e.g. 9.99; JPY takes whole yen. The form warns when one unit is below the smallest paid order.", "From the smallest unit up to about 100,000 US dollars in your currency, see [Currencies and languages](#currencies-languages)."],
          ["Original price", "Shown crossed out next to the price, for a sale.", "Optional, must be higher than the price."],
          ["Limit per order", "The most units of this product one order can hold. Use 1 for ranks a player only needs once.", `Optional, 1 to ${PRODUCT_LIMITS.maxPerOrder}. Empty allows up to 64.`],
          ["Show in store", "Off hides the product: players cannot see or buy it, but its vouchers still work.", "On by default."],
        ],
      },
      { type: "p", text: "A product without commands can be sold, but delivering it does nothing on the server - use that only for something you hand out yourself." },
      { type: "heading", text: "Managing products" },
      {
        type: "list",
        items: [
          "The Products page shows every product with its price, sale price, first command and badges for Hidden and Max (the limit per order). Search finds products by name or command.",
          "Edit opens the form. Duplicate, at the top of the form, opens a copy with every field filled in and \" (copy)\" added to the name; it is created only when you save it.",
          "Price changes reach the store at once. A player who already has the item in the cart is charged the new price on Stripe's page.",
          "Hiding or deleting a product takes it off sale right away. A player with it in the cart is told \"No longer available and removed from your cart\" and can check out the rest.",
          "Deleting a product also deletes its vouchers. Orders already placed are kept, and undelivered ones are still delivered with the commands they were bought with.",
        ],
      },
    ],
  },
  IMPORT_DOC,
  {
    section: "Selling",
    slug: "commands",
    title: "Commands and variables",
    summary: "What runs on your server when an order is delivered.",
    blocks: [
      { type: "p", text: `A product holds up to ${PRODUCT_LIMITS.commands} console commands. They run top to bottom in your server console, once for every unit bought: a cart with 3 crate keys runs the key command 3 times. Leave out the leading slash - the editor flags it and offers to remove it.` },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variables" },
      { type: "p", text: "Type { in a command, or open Variables, to insert one. Under each command the editor shows how it will run with example values." },
      {
        type: "table",
        columns: ["Variable", "Becomes", "Example"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, variable.description, variable.example]),
      },
      { type: "p", text: "{player} is filled in by the plugin on your server; {{player}} and %player% work too. The others are filled in by quickshop when the order is placed, so they work with every plugin version. {price} has two decimals (none for JPY). Anything else in braces is sent exactly as written, and the editor warns you about it." },
      { type: "heading", text: "Presets" },
      { type: "p", text: "Presets insert a ready command with the part you usually change already selected, so typing replaces it. They need the plugin named next to them on your server." },
      {
        type: "table",
        columns: ["Preset", "Plugin", "Command"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Editor keys" },
      {
        type: "list",
        items: [
          "Enter adds a new command below, splitting the line at the cursor. Backspace in an empty command removes it.",
          "Alt+Up and Alt+Down move a command; the arrow buttons do the same.",
          "Pasting several lines creates one command per line.",
          "Ctrl+Enter or Cmd+Enter saves the product.",
          "Tabs and other control characters are refused.",
        ],
      },
      { type: "note", text: "Commands are copied into each order when it is placed. Editing a product later does not change orders that are already waiting for delivery." },
    ],
  },
  {
    section: "Selling",
    slug: "promo-codes",
    title: "Promo codes",
    summary: "Give discounts with codes.",
    blocks: [
      { type: "p", text: "Open Promo codes in the shop. Fill in Code, Discount % and, if you want, Max uses, then create it. It works in your store right away." },
      {
        type: "table",
        columns: ["Field", "Rules"],
        rows: [
          ["Code", `Up to ${MAX_CODE_LENGTH} characters, no spaces, unique within the shop. Saved in capitals; players can type it in any case.`],
          ["Discount %", "A whole number from 1 to 100."],
          ["Max uses", `Empty means unlimited, otherwise 1 to ${MAX_USES}. A use is counted when a checkout with the code starts, and given back if that checkout expires unpaid.`],
        ],
      },
      { type: "p", text: "Each code shows Active or Used up and a usage bar. Edit changes the discount and max uses; delete stops the code at once. A code can have an end date; without one, delete it when the promotion ends." },
      { type: "heading", text: "At checkout" },
      {
        type: "list",
        items: [
          "Players type the code into Promo code (optional) in the cart. The discount shows on Stripe's payment page.",
          "A percentage comes off every product in the cart, rounded per unit. On Pro and Network a code can also take a fixed amount off or cover only some products or categories.",
          "A 100% code makes the order free: it skips Stripe, has no minimum and goes straight to delivery.",
          "Otherwise the total after the discount must still reach the smallest paid order for your currency.",
        ],
      },
      { type: "heading", text: "Codes with max uses" },
      { type: "p", text: "When a player starts a checkout with a code, one use is held for them for about 30 minutes, so a code is never used more often than its limit. An abandoned checkout hands the use back when Stripe expires it. With a limited code, one buyer, counted by their network address, can start one checkout with it per half hour (two for codes with 20 or more uses), paid or not; another attempt sees \"You already have a checkout open with this code.\" Checkouts with a limited code only offer payment methods that confirm at once, not bank transfers or vouchers that take days." },
      { type: "note", text: "So a 1-use code can read as used up for up to half an hour while someone sits on Stripe's page without paying." },
    ],
  },
  {
    section: "Selling",
    slug: "vouchers",
    title: "Vouchers",
    summary: "One time codes that grant a product for free.",
    blocks: [
      { type: "p", text: "A voucher is a single-use code that gives one unit of a product for free. Use them for giveaways, events and support." },
      {
        type: "steps",
        items: [
          "Open Vouchers in the shop. The shop needs at least one product.",
          "Pick a Product and How many, up to 50 at a time, and click Generate.",
          "Copy a code, or copy all the new codes at once, and hand them out. Codes look like VCH-1A2B3C4D5E6F.",
        ],
      },
      { type: "p", text: "Players redeem them on your store page: Redeem a voucher, then the code and their in-game username. No payment is needed. quickshop records a free order and the plugin delivers it like any other, running the product's commands once." },
      {
        type: "list",
        items: [
          "Each code works once. The list shows Ready, or Redeemed and by whom; filter by All, Not redeemed or Redeemed.",
          "Vouchers work for hidden products too, so reward-only items can stay out of the store.",
          "Deleting a voucher stops it at once. Deleting its product deletes the product's vouchers.",
          "The shop must be open (it needs a theme) for vouchers to be redeemed.",
        ],
      },
    ],
  },
  {
    section: "Selling",
    slug: "storefront",
    title: "Your store page",
    summary: "What players see and do on your store.",
    blocks: [
      { type: "p", text: `Your store lives at /shop/<your shop ID>${DOMAINS ? ", and it can also open on your own domain (see [Custom domain](#custom-domain))" : ""}. Its layout comes from your theme. The sections are the tagline, the server address with the player count, your MOTD, the products (with server mode navigation when you use modes) and top buyers.` },
      { type: "heading", text: "Buying" },
      {
        type: "steps",
        items: [
          "The player adds products to the cart. The + button stops at a product's Limit per order.",
          "In the cart they enter their in-game username and, if they have one, a promo code, then click Checkout.",
          "They pay on Stripe's checkout page, in your store's language and currency, with the [payment methods](#payment-methods) Stripe offers them.",
          "Back on your store they see \"Checkout complete. Your items will be delivered in-game after payment is confirmed.\" The order is recorded when Stripe confirms the payment, even if they close the tab, and quickshop emails the buyer a receipt with a link to Stripe's receipt (and the invoice, when Invoices for buyers is on).",
          "The plugin delivers it on your server, usually within seconds. See [How delivery works](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Usernames must be 3 to 16 letters, digits or underscores - Java Edition names. The store checks this before checkout or redeeming, in the store's language; Bedrock names with spaces or a leading dot are refused.",
          "While the cart total is below the smallest paid order for your currency, the checkout window says so.",
          "One order can hold up to 20 different products and 64 of each.",
          "The cart is saved in the player's browser, so reloading the page keeps it.",
          "When you use server modes, one cart can hold products of modes with different server addresses. The order is then split into one part per server, and each server's plugin delivers only its own part, so set serverInternalIp on every backend.",
          "Payments that take days to confirm, such as bank debits, are delivered when Stripe confirms them.",
        ],
      },
      { type: "heading", text: "Top buyers" },
      { type: "p", text: "Top buyers shows the five players who spent the most in your store, with their skins and totals in your shop's currency. Refunded orders, and orders paid in a currency the shop no longer uses, do not count. Whether the section shows depends on your theme." },
      { type: "heading", text: "Small print" },
      { type: "p", text: "Every store footer says \"quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.\" and links to the Terms, Privacy and Cookies pages. Next to the checkout button players are told they are buying from you, the shop owner, and that quickshop runs the checkout." },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Selling",
    slug: "themes",
    title: "Themes",
    summary: "Change how your storefront looks.",
    blocks: [
      { type: "p", text: "Open Themes in the dashboard menu to browse the theme store. Search by name, author, description or tag, filter by All, Free, Premium, In use or a tag, and sort by Recommended, Name A to Z or Newest version." },
      { type: "p", text: "Open a theme to see its screenshots, a live preview and Compare side by side. Under Install on a shop, pick the shop and, if the theme has them, a color palette, then confirm. Your store switches right away; products, orders and settings stay the same." },
      {
        type: "list",
        items: [
          "Installing the first theme is what opens a new shop to players.",
          "Only the shop owner can install a theme or change the palette. Team members can preview but not install.",
          `A palette is an alternative color set for the same layout. A theme has its default palette and up to ${MAX_PALETTES} more. Switch palettes any time in the shop's Settings.`,
          "A Retired theme keeps working where it is installed, but once you switch away you cannot switch back.",
        ],
      },
      { type: "heading", text: "Premium themes" },
      { type: "p", text: "Themes marked Premium in the theme store, today Forge, Nebula, Obsidian, Prism and Realm, come with the Pro and Network plans on the shop owner's account, paid or granted." },
      {
        type: "list",
        items: [
          "Free accounts can open them, see the live preview and compare them, but can't install them.",
          "No plan can use a premium theme as the starting point of Design your own, and a draft started from one can't be submitted.",
          "Look works on top of premium themes like on any other theme.",
          "When the owner's paid plan ends, their shops keep the premium theme but show the default look until the owner is on Pro or Network again.",
          "The same happens when a granted Pro or Network ends.",
        ],
      },
      { type: "note", text: "A shop whose theme is deleted by its author also stays open with the default look. Install another theme whenever you like." },
    ],
  },
  {
    section: "Selling",
    slug: "look",
    title: "Look",
    summary: "Make the store yours on top of any theme.",
    blocks: [
      { type: "p", text: "Open Look in the shop menu, or Customize look in the shop's Settings. Look changes this one store on top of its theme, without building a theme of your own, and works with every theme, premium ones included, on every plan. Only the shop owner can change it; team members see it read only." },
      {
        type: "list",
        items: [
          "Colors: the theme's palettes, plus your own accent and highlight colors. The accent shows how readable it is against the page.",
          "Typography: body and heading fonts.",
          "Header: header style, sticky header and hero style.",
          "Products: layout, number of columns, card style, product card and price badge.",
          "Navigation and buttons: category navigation, button style and button shape.",
          "Sections: the order of the store's sections.",
          "Footer and motion: footer style and entrance animations.",
        ],
      },
      { type: "p", text: "The preview beside the settings is your real store with your products, on desktop or phone. Changes show there at once and reach players only when you click Save (Ctrl+S). Theme default next to a setting puts back the theme's own value; Reset all clears every change. Leaving with unsaved changes asks first." },
      { type: "note", text: "Your look is kept when you switch palettes and when the theme gets an update. It applies to whichever theme the shop uses, so after changing theme, check Look again." },
    ],
  },
  {
    section: "Selling",
    slug: "theme-editor",
    title: "Design your own theme",
    summary: "Build a theme and submit it to the theme store.",
    blocks: [
      { type: "p", text: "Click Design your own in the theme store. Drafts are private to you and never change a live shop; you can keep up to 20. Start from Blank or from a free theme. Premium themes can't be a starting point on any plan, and a draft started from one can't be submitted." },
      { type: "p", text: "The editor groups every option: Details (name, slug, description, version, tags), Colors, Palettes, Typography, Layout (header, hero, product layout and columns, section order), Components (buttons, inputs, cards, corners, motion), Responsive and Custom CSS. The preview beside it uses sample products at desktop, tablet and mobile widths. Changes save on their own, Ctrl+S / Cmd+S saves at once, and Reset to base starts over from the theme you began with." },
      { type: "heading", text: "Custom CSS rules" },
      {
        type: "list",
        items: [
          "Every selector starts with .qs-store and uses the store's own classes. No ids, no * and no !important.",
          "Not allowed: url(), @import, @font-face, position fixed or sticky, quoted content and anything else that loads files.",
          "@media is the only at-rule, with up to 4 queries in one rule. At-rules cannot be nested.",
          "Up to 64 KB of CSS. Errors are listed under the editor with what to change.",
        ],
      },
      { type: "heading", text: "Putting it in the store" },
      { type: "p", text: "A draft cannot be installed on a shop directly. Connect GitHub, then Submit for review: quickshop opens a pull request to the public quickshop-themes repository under your GitHub name. The theme then moves through Submitted, In review, Approved and Published; a rejection comes with a note and unlocks the draft for changes. Once published, it is a free theme in the store that anyone, you included, can install. Refresh status on My submissions checks the pull request; closing it on GitHub withdraws the submission." },
      { type: "p", text: "To take a theme down, delete it from your drafts or use Request deletion on My submissions. A published theme is hidden from the store at once and removed after an admin confirms; shops using it switch to the default look." },
    ],
  },

  {
    section: "The plugin",
    slug: "platforms",
    title: "Supported platforms",
    summary: "Which servers, proxies and versions the plugin runs on.",
    blocks: [
      { type: "p", text: "One plugin jar covers every supported platform. It is built for Java 8, so it loads on old and new servers alike; only the Velocity part needs Java 17. Only Minecraft Java Edition is supported." },
      {
        type: "table",
        columns: ["Platform", "Versions", "Where it goes"],
        rows: [
          ["Spigot and Paper, and their forks", "Minecraft 1.8.8 and newer", "Every server that delivers orders."],
          ["Folia", "1.20.1 and newer", "Every server that delivers orders. The plugin finds Folia on its own and uses its schedulers."],
          ["Velocity", "Built for the Velocity 3.4 API, Java 17", "Optional, on the proxy, for products whose commands are proxy commands. Backends still need the plugin."],
          ["BungeeCord and Waterfall", "No proxy plugin", "Not on the proxy. Install it on every backend server instead."],
        ],
      },
      { type: "p", text: "The store accepts Java Edition usernames only: 3 to 16 letters, digits or underscores. Names with spaces or a leading dot, as Bedrock players often have, are refused." },
      { type: "heading", text: "BungeeCord and Waterfall networks" },
      {
        type: "steps",
        items: [
          "Leave the proxy as it is. There is no BungeeCord or Waterfall version of the plugin.",
          "Put the same jar into the plugins folder of every backend server that should deliver orders, with the same shopId and an API key on each.",
          "In the shop, add a server mode for each backend with its internal address, and set serverInternalIp on each backend to that address.",
          "Give every product a mode, so each order runs on the backend it belongs to. See [Server modes and networks](#server-modes).",
        ],
      },
      { type: "note", text: "Commands always run on a backend's console. A reward meant for every server of the network needs a command that works from a backend, for example a LuckPerms command when LuckPerms shares its data between your backends." },
      { type: "heading", text: "Velocity networks" },
      { type: "p", text: "Install the plugin on every backend as above. You can also put the same jar on the Velocity proxy for products whose commands are proxy commands, and give the proxy a mode of its own. See [Install the plugin](#install-plugin)." },
    ],
  },
  {
    section: "The plugin",
    slug: "install-plugin",
    title: "Install the plugin",
    summary: "Connect your server to quickshop.",
    blocks: [
      { type: "p", text: "The plugin runs on your server, polls quickshop for paid orders and runs their commands. One jar works on Spigot, Paper and their forks from Minecraft 1.8.8, on Folia from 1.20.1, and on a Velocity proxy (built for the Velocity 3.4 API, Java 17). On BungeeCord and Waterfall, install it on the backend servers, not on the proxy (see [Supported platforms](#platforms)). Get it with Download on the shop page, or from the plugin's GitHub releases." },
      {
        type: "steps",
        items: [
          "Drop the jar into your server's plugins folder and start the server once, so it writes plugins/quickshop/config.yml.",
          "Create an API key: Create a key for this shop on the shop's Settings page (it works only for that shop), or New credential on your Account page (it works for every shop you own or help run). Copy it right away - it is shown once.",
          "Copy the shop ID with Copy ID on the same Settings page.",
          "Paste them into config.yml as shopId and apiKey.",
          "Run /quickshop reload, or restart the server.",
          "Run /quickshop test. \"Connected to the API successfully.\" means you are done.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<the key you copied>'" },
      { type: "p", text: "/quickshop test needs the quickshop.test permission, which operators have by default, and also works from the console. \"Couldn't connect. Check your shopId and apiKey.\" means quickshop refused the pair: the key is wrong or deleted, the shop ID is mistyped, or the key belongs to another shop. It also shows when quickshop answers with an error, so if both are right, try again a little later. More than 20 tests a minute for one shop show \"quickshop is rate limiting this shop right now.\" with how long to wait." },
      { type: "p", text: "Settings and the Account page show when the plugin last reached quickshop: Plugin connected, last seen ..., Last contact ... (more than a day ago, so the server is probably off) or No plugin has connected yet. A key that still reads Never used has never reached quickshop." },
      { type: "note", text: "Keep your API key secret. quickshop stores only a fingerprint of it, so the full key is shown once. If you lose it, delete it on your Account page and create a new one." },
      { type: "heading", text: "On a Velocity proxy" },
      { type: "p", text: "The same jar also runs on the proxy, for products whose commands are proxy commands, such as lpv user {player} parent add vip for LuckPerms on Velocity. Backend servers still deliver their own orders with the jar in their own plugins folder." },
      {
        type: "steps",
        items: [
          "Drop the jar into the proxy's plugins folder and start the proxy once, so it writes plugins/quickshop/config.yml.",
          "Fill in shopId and apiKey the same way. The proxy can use the same key as the backends.",
          "Run /quickshopv reload, then /quickshopv test.",
        ],
      },
      { type: "p", text: "The proxy runs each command on its own console. When backends deliver too, give the proxy a server mode of its own, see [Server modes and networks](#server-modes)." },
      { type: "note", text: "On Folia there is nothing extra to set up: the plugin finds Folia and uses its region schedulers. Folia runs every console command on its global region, so a product command that changes a player has to support Folia itself." },
    ],
  },
  {
    section: "The plugin",
    slug: "plugin-config",
    title: "Plugin configuration",
    summary: "Every config.yml option and command.",
    blocks: [
      { type: "p", text: "The config lives in plugins/quickshop/config.yml. Missing or mistyped keys go back to their defaults on start and on /quickshop reload, which also applies a new poll interval straight away. On Velocity the plugin never rewrites config.yml, so your comments stay: a missing or mistyped key is logged on start and on /quickshopv reload, and its default is used." },
      {
        type: "table",
        columns: ["Key", "What it does", "Default"],
        rows: [
          ["shopId", "The shop this server delivers for. Copy it from the shop's Settings.", "empty"],
          ["apiKey", "An API key for that shop. Nothing is polled while either is empty.", "empty"],
          ["serverInternalIp", "Networks only: the internal address of this server's mode, exactly as set on it, such as 10.0.0.5:25565, or proxy on a Velocity proxy that delivers. Leave blank on a single server.", "empty"],
          ["checkIntervalSeconds", "How often to ask for new orders, in seconds.", "5, minimum 3"],
          ["deliverToOfflinePlayers", "true delivers even when the buyer is offline; false keeps the order waiting until they are online: on Spigot, Paper and Folia on this server, on Velocity on any server of the network. See [How delivery works](#delivery).", "true"],
          ["broadcastBoughtMessage", "true announces the sale to everyone, on Velocity to every player on the network; false tells only the buyer, and no one if they are offline.", "true"],
          ["boughtMessage", "The lines sent on a sale. %player% is the buyer and %item% the product. An empty list sends nothing.", "a 4 line message"],
          ["debug", "Extra detail in the server log.", "false"],
          ["update-check.enabled", "Look for a newer plugin release on GitHub. Results go to the console only.", "true"],
          ["update-check.interval-hours", "Hours between checks; 0 checks only at startup.", "24, kept between 1 and 720"],
          ["update-check.download", "Also download and verify the newer jar into plugins/quickshop/updates/. You swap it in by hand.", "false"],
        ],
      },
      { type: "heading", text: "Commands" },
      {
        type: "table",
        columns: ["Command", "What it does", "Permission"],
        rows: [
          ["/quickshop help", "Lists the commands. /qs is a short alias of /quickshop.", "none"],
          ["/quickshop test", "Checks that shopId and apiKey are a valid pair.", "quickshop.test (operators)"],
          ["/quickshop reload", "Reads config.yml again.", "quickshop.reload (operators)"],
          ["/quickshopv help, test, reload", "The same commands on a Velocity proxy, so they never hide /quickshop of the backends. /qsv is a short alias.", "the same permissions"],
        ],
      },
      { type: "p", text: "quickshop.admin grants both permissions. Velocity has no operators, so grant them there with a permissions plugin such as LuckPerms; the proxy console can always run the commands. The plugin always talks to https://quickshop.kotelek.dev; there is no address to configure. An old apiBaseUrl key is ignored, and Spigot, Paper and Folia also remove it from the config." },
      { type: "heading", text: "Updates" },
      { type: "p", text: "With update-check.enabled on, the plugin asks GitHub for the latest release of the quickshop plugin, skipping pre-releases, and only writes to the console when a newer one exists. Nothing changes on its own." },
      { type: "p", text: "With update-check.download: true it also downloads the new jar into plugins/quickshop/updates/ and checks it: its SHA-256 against the digest GitHub publishes for the release (skipped when the release has none), its size and that it is a real plugin jar. It never replaces the running jar. To update, stop the server, swap the jar in the plugins folder and start the server again." },
    ],
  },
  {
    section: "The plugin",
    slug: "delivery",
    title: "How delivery works",
    summary: "What happens after a purchase.",
    blocks: [
      { type: "p", text: "When Stripe confirms a payment, quickshop records the order with its commands. Every few seconds (checkIntervalSeconds) the plugin asks for undelivered orders, claims each one (quickshop marks it delivered at that moment, so no other server can take it), then runs its commands in the console. A paid order usually reaches the game within seconds." },
      {
        type: "list",
        items: [
          "Server offline when someone buys: the order waits on quickshop and is delivered the next time the plugin polls.",
          "Buyer offline: delivered anyway by default. See When the buyer is offline below.",
          "Every command of every product runs once per unit bought, in order, at most 50 commands per server tick. A failing command is logged and the rest still run.",
          "After a sale the plugin sends boughtMessage to everyone, or only to the buyer.",
          "On a Velocity proxy the orders run one after another on the proxy console, and a command still running after 30 seconds is logged before the next one starts.",
          "An order whose username is not a valid Minecraft name is never run and stays undelivered; it is logged once.",
          "Refunded orders are never delivered. An order with an open dispute is held until Stripe closes the dispute.",
        ],
      },
      { type: "heading", text: "When the buyer is offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, the default, runs the commands even when the buyer is not online. A command that needs the player in game, such as give, fails while they are offline, so use commands that work for offline players, such as LuckPerms ones.",
          "With false, the plugin checks before it claims: an order whose buyer is offline stays Waiting on quickshop and is checked again on later polls, then delivered once the buyer is online when the plugin reaches it.",
          "On Spigot, Paper and Folia, online means on this server, so on a network the buyer has to be on the backend that delivers the order. On a Velocity proxy it means on any server of the network.",
          "The setting is per server, in its config.yml, and covers every order that server delivers. It cannot be set per product.",
          "If the buyer leaves between the claim and the commands, the order waits in the plugin's delivery journal, while the dashboard already shows Delivered, and runs when they are back. When 256 such orders fill the journal, the oldest are delivered anyway, with a warning in the console.",
        ],
      },
      { type: "heading", text: "Claimed once" },
      { type: "p", text: "Each claim carries a claim token that the plugin saves in plugins/quickshop/delivery-journal.json before it asks. If the answer to the claim gets lost on the way, the plugin claims again with the same token. If the server crashes mid-order, it carries on after the last command it recorded, and a command that was running at the moment of the crash is not run again: the server log names it, so you can check it and run it yourself. An order whose journal is lost after the claim stays marked delivered without running, so keep plugins/quickshop on a disk that survives restarts. Another server, or a claim without the token, is told the order was already delivered. Do not edit the journal while the server is running." },
      { type: "note", text: "The plugin reads orders in pages of up to 50 and at most 512 KiB. An order too large for one page is listed without its commands and never claimed: run its commands yourself, then use Mark as delivered on the order. The orders behind it are delivered as usual." },
      { type: "p", text: "An order's page in the dashboard shows Delivered with the time, or Not delivered, plus the server it is routed to and the exact commands it carries." },
    ],
  },
  {
    section: "The plugin",
    slug: "server-modes",
    title: "Server modes and networks",
    summary: "Route orders across a BungeeCord, Waterfall or Velocity network.",
    blocks: [
      { type: "p", text: "Running a proxy network with several backend servers - SkyBlock, BedWars and so on - behind BungeeCord, Waterfall or Velocity? Open Server modes in the shop and add a mode for each: a logo, a Mode name and the Internal address of that backend server." },
      {
        type: "steps",
        items: [
          "Add one mode per backend server, each with its internal address, for example 10.0.0.5:25565.",
          "Install the plugin on every backend server, with the same shopId.",
          "In each server's config, set serverInternalIp to that server's address. It must match the mode exactly - same text, same case, same port.",
          "Give every product a Server mode.",
        ],
      },
      { type: "p", text: "Each order is routed to the address of its products' mode, and a backend runs only the orders routed to it. On your store, players pick a mode and see its products; modes without products are not listed. One cart can hold products of several modes; the order is then split into one part per server." },
      { type: "p", text: "If a mode changes while a buyer is paying, the paid order can end up with products for several servers. quickshop then splits it: every server gets only its own products' commands, as a delivery of its own, and the order shows Delivered once every part is. Its page lists the parts under Deliveries. This works with every plugin version." },
      { type: "heading", text: "Delivering on a Velocity proxy" },
      { type: "p", text: "On Velocity the plugin can also run on the proxy itself, for products whose commands are proxy commands, such as lpv user {player} parent add vip. Add a mode for the proxy with an internal address such as proxy, set serverInternalIp: 'proxy' in the proxy's config.yml and give every product a mode. Without that, the proxy can claim an order meant for a backend, and a command such as give does not exist on the proxy console." },
      { type: "p", text: "The proxy runs only the orders of its own mode and orders without a mode, and counts a buyer as online while they are on any server of the network. Backends keep their own modes as above." },
      { type: "heading", text: "Rules worth knowing" },
      {
        type: "list",
        items: [
          "A product without a mode (No specific mode, shows in All) has no address. Its orders go to whichever backend claims them first. On a network, give every product a mode unless any server may deliver it.",
          "A backend with serverInternalIp left blank runs every order, including those routed to other servers. On a network, set it on every backend.",
          "A mode without an internal address works like no mode: any server delivers its orders. Use that to group products on the store without routing.",
          "Changing a mode's address moves its waiting orders to the new address, and the dashboard says how many. Orders a plugin already claimed stay where they ran. Set serverInternalIp on the server to the new address too. If another mode still uses the old address, only orders made up of this mode's products move.",
          "Deleting a mode moves its products to All, without a mode.",
          "Up to 30 modes per shop, names up to 40 characters, addresses up to 100.",
        ],
      },
      { type: "note", text: "A single server needs none of this - leave Server modes empty and serverInternalIp blank, and every order is delivered on that one server." },
    ],
  },
  {
    section: "The plugin",
    slug: "player-count",
    title: "Live player count",
    summary: "Show how many players are online.",
    blocks: [
      { type: "p", text: "In a shop's Settings, set the Network address - the public address players join (your proxy on a network, for example play.yourserver.net). Your store page then shows how many players are online and a Copy IP button. Leave it blank to hide both." },
      { type: "p", text: "The count comes from a public Minecraft server status service, is cached for about a minute and refreshes on its own while the page is open. When your server cannot be reached, the count is hidden and only the address shows." },
      { type: "note", text: "This is the public address, not the internal address of a server mode." },
    ],
  },
  {
    section: "The plugin",
    slug: "api-keys",
    title: "API keys",
    summary: "What a key can do, and the API behind the plugin.",
    blocks: [
      {
        type: "table",
        columns: ["Key", "Where", "Works for"],
        rows: [
          ["Shop key", "Shop Settings, Create a key for this shop", "Only that shop."],
          ["Account key", "Account, Credentials, New credential", "Every shop you own or help run, now and later."],
        ],
      },
      {
        type: "list",
        items: [
          "You can keep up to 10 keys and create up to 10 an hour. A key is 64 characters; quickshop keeps only its fingerprint and first 8 characters, so it is shown in full once.",
          "Your Account page lists every key with its scope (All your shops, or Only and the shop name) and when it was last used. Delete one there and it stops working at once.",
          "A key can only list undelivered orders, claim them, report a failed command and test the connection. It cannot change products, refund or see payouts.",
          "Access is checked on every request: a key stops working for a shop you leave. Keys are deleted with your account, and shop keys with their shop.",
        ],
      },
      { type: "heading", text: "For your own tooling" },
      { type: "p", text: "The plugin uses four endpoints, and you can call them too. Send the key in an x-api-key header." },
      {
        type: "table",
        columns: ["Endpoint", "What it does"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Checks the key and shop ID. Answers the shop name."],
          ["GET /api/plugin/orders/undelivered?shop_id=...", "Undelivered, unrefunded, undisputed orders, oldest first: id, product, nickname, server and actions (the commands). Optional limit (1 to 50), ip (only orders for that address or for none, plus this server's part of orders that span several servers) and cursor (next_cursor of the previous page)."],
          ["POST /api/plugin/orders/complete", "Claims an order: JSON { shop_id, order_id, claim_token }. Answers claimed: true, 409 already_delivered, refunded, disputed or oversized, 404 Order not found, or 503 The order is busy, try again."],
        ],
      },
      { type: "p", text: "An order whose products span several servers is listed as one entry per server, with the ID <order id>~<part>; claim each like any order. Claiming the order's own ID is refused with 409." },
      { type: "p", text: "Errors: 400 for a missing or malformed shop_id, order_id or claim_token, 401 Missing API key or Invalid API key, 404 No shop with that id for this key, and 429 with a Retry-After header (seconds) when a shop asks too often: 20 tests, 180 order lists and 300 claims a minute, shared by every server of the shop. Last used and last seen only change for requests that pass both the key check and the limit." },
      { type: "heading", text: "Reports from newer plugins" },
      { type: "p", text: "Newer plugin releases can tell quickshop a little more. All of it is optional: plugins older than 1.10.0 send none of it and work unchanged. The order poll may add these parameters, which quickshop stores at most once a minute per server and shows on the shop's Servers page. A value it cannot read is dropped and the poll still answers as usual." },
      {
        type: "table",
        columns: ["Parameter", "Value"],
        rows: [
          ["players", "Players online, a whole number up to 100000."],
          ["max_players", "Player slots, a whole number up to 100000. When players is higher, players is dropped."],
          ["platform", "The server software, for example Paper 1.21.4: up to 40 letters, digits, spaces and . _ ( ) + / -"],
          ["version", "The plugin version: up to 32 letters, digits and . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail reports that running an order failed: JSON { shop_id, order_id, claim_token, error }, where order_id may be a <order id>~<part> entry. With the claim token of a claimed order or part, the order goes back to not delivered with the error and is not run again until the seller retries it or marks it delivered. Without a token, an order that is not claimed yet stays pending, so the plugin tries it again on a later poll. The seller sees the error on the order's page as LAST ERROR and in its history. The same error reported again is recorded once. It answers recorded: true or false, 409 already_delivered, refunded or disputed, or 404 Order not found, and allows 120 reports a minute per shop." },
    ],
  },

  {
    section: "Orders and money",
    slug: "orders",
    title: "Orders",
    summary: "Follow every sale from payment to delivery.",
    blocks: [
      { type: "p", text: "Open Orders in a shop to see its orders, newest first, or the dashboard's Last orders for all your shops. 100 load at a time; Load older orders, at the end of the list, fetches the next 100. Search by product, player or order ID, and filter by state, within the loaded orders. The tiles count the orders in the list, and Kept revenue in this list adds up those not refunded, per currency." },
      {
        type: "table",
        columns: ["State", "Meaning"],
        rows: [
          ["Waiting", "Paid, waiting for the plugin to deliver."],
          ["Delivered", "A plugin claimed the order and runs its commands in game."],
          ["Failed", "A command failed on the server. Fix the cause, then use Retry delivery or mark the order delivered."],
          ["Held", "Held while the payment is disputed. The plugin will not deliver it until Stripe closes the dispute."],
          ["Refunded", "Money returned to the buyer. Not counted in totals and never delivered."],
        ],
      },
      { type: "p", text: "An order's page shows the in-game name, the buyer's email from Stripe, the total, when it was ordered and delivered, the server it is routed to, the order ID and the delivery commands. Free orders from a 100% code or a voucher have a total of 0 and no email." },
      { type: "heading", text: "Mark as delivered" },
      { type: "p", text: "The shop owner can settle a waiting order by hand: when you handed the items out yourself, or the plugin cannot deliver it (too large for the plugin, or an order across several servers from before orders were split). Mark as delivered asks you to confirm, then records the order as Delivered by hand, with when and by whom. The plugin never runs it afterwards, not even if it already had the order in its queue, and it no longer blocks deleting the shop. It cannot be undone, and refunded orders and orders with an open dispute cannot be marked." },
      { type: "note", text: "A Waiting order that does not move is covered in [Troubleshooting](#troubleshooting)." },
    ],
  },
  {
    section: "Orders and money",
    slug: "refunds-disputes",
    title: "Refunds and disputes",
    summary: "Give money back and handle chargebacks.",
    blocks: [
      { type: "p", text: "On an order's page, Refund order returns the full amount to the buyer from your Stripe account, and quickshop returns its platform fee on that amount to you. It cannot be undone. An undelivered order is then never delivered; items already delivered in game are not taken back, so remove them yourself if you need to." },
      {
        type: "list",
        items: [
          "A full refund made in the Stripe Dashboard marks the order refunded here too, but it does not return the platform fee; refund from quickshop to get the fee back. A partial refund made in Stripe leaves the order as it is.",
          "After a full refund the buyer gets an email that the money is on its way back. When the payment has an invoice, every refund gets a credit note, also partial ones and ones made in the Stripe Dashboard, and the email links it.",
          "Free orders have no payment, so there is nothing to refund.",
          "If Stripe refuses, nothing is returned and the message says why, for example that the payment is disputed or your Stripe balance is too low.",
          "Team members can refund orders of the shops they help run.",
        ],
      },
      { type: "heading", text: "Disputes" },
      { type: "p", text: "When a buyer disputes a payment with their bank, the order shows Disputed and, if it was not delivered yet, is held, so nothing is handed out while the money is in question. Respond in your Stripe Dashboard before Stripe's deadline. Won, or closed as an inquiry, and a held order is released and delivered; lost, and the order counts as refunded. A delivered order stays delivered either way." },
      { type: "note", text: "You are the seller of record for everything sold through your shop, so refunds and chargebacks are yours to handle, in your own Stripe account." },
    ],
  },
  {
    section: "Orders and money",
    slug: "fees-and-payouts",
    title: "Fees and payouts",
    summary: "What you pay and how you get paid.",
    blocks: [
      { type: "p", text: `Opening a shop is free. quickshop takes a platform fee from each sale that depends on the shop owner's plan: ${FEE} on Free, ${PRO_FEE} on Pro and ${PLANS.NETWORK.feePercent === 0 ? "none" : NETWORK_FEE} on Network. Stripe charges its own processing fee on top, taken from your Stripe balance. The Wallet page shows the platform fee that applies to you, including a custom rate if one was agreed with you.` },
      { type: "p", text: "Stripe takes the platform fee at the moment of the sale, so there is nothing to pay later. Refunding an order from quickshop returns the platform fee to you. Free orders carry no fees. Each month you get one document listing the platform fees you paid; see [Invoices and receipts](#invoices)." },
      { type: "p", text: "Stripe pays your balance out to your bank automatically on its normal schedule. There are no payout requests and no waiting on quickshop. Wallet shows what you earned per currency, after refunds, and your last 30 days." },
      { type: "note", text: "You are the seller of record for everything sold through your shop, so taxes, refunds and chargebacks are handled on your side and in your Stripe dashboard." },
    ],
  },
  {
    section: "Orders and money",
    slug: "invoices",
    title: "Invoices and receipts",
    summary: "Which documents you and your buyers get.",
    blocks: [
      { type: "p", text: "Three kinds of payments get documents: what players pay your shops, where you are the seller, and what you pay for your plan and the platform fees taken from your sales, where quickshop is." },
      { type: "heading", text: "Receipts for buyers" },
      {
        type: "list",
        items: [
          "Every paid order gets a receipt email from quickshop at the address the buyer gave Stripe: the items, the total, the order ID and a link to Stripe's receipt, which shows your business name and the public details from your Stripe account.",
          "Stripe can send its own receipt too. In your Stripe Dashboard, turn on Successful payments and Refunds under Settings, Customer emails, and set your branding and public business details; that is what buyers see.",
          "Free orders have no payment, so they have no receipt.",
        ],
      },
      { type: "heading", text: "Invoices for buyers" },
      { type: "p", text: "Off by default. Turn on Invoices for buyers on the Wallet page and Stripe issues a paid invoice from your own Stripe account for every payment." },
      {
        type: "list",
        items: [
          "Checkout then asks for a billing address and offers I'm purchasing as a business, with the business name and VAT ID, which the invoice carries.",
          "The invoice follows your Stripe invoice settings: numbering and prefix, footer, branding and your own tax ID. Set them in your Stripe Dashboard under Settings, Billing, Invoices before you turn this on.",
          "The receipt email links the invoice PDF. Stripe emails the invoice as well when Successful payments is on.",
          "Stripe charges a fee for each invoice it makes this way, taken from your Stripe balance.",
          "The setting belongs to your Stripe account, so it covers your quickpay sales too, and applies to checkouts started a minute after you change it.",
          "With it off, a buyer who needs an invoice asks you, and you issue it from your accounting tool or your Stripe Dashboard. The order shows their email.",
        ],
      },
      { type: "heading", text: "Refunds and credit notes" },
      { type: "p", text: "A full refund emails the buyer that the money is on its way back, with Stripe's receipt. When the payment has an invoice, quickshop gives every refund a credit note on your Stripe account, also refunds made in the Stripe Dashboard, and the refund email links it. Partial refunds get a credit note for the refunded amount, without an email. A credit note that fails is logged and can be issued from the invoice in your Stripe Dashboard." },
      { type: "heading", text: "Invoices for your plan" },
      {
        type: "list",
        items: [
          "Every Pro or Network payment gets an invoice in the currency you chose at checkout: PLN, EUR or USD. Account, Invoices lists them with a PDF and a link to Stripe's invoice page, plus a credit note for anything refunded, also partly.",
          "Switching between Pro and Network is prorated by Stripe, and the invoice shows it.",
          "The checkout asks for your name and billing address. Company name and tax ID are optional: as a private person you leave them empty, and your documents show your name and address only. Billing details opens Stripe's billing page, where you change them for later documents.",
        ],
      },
      { type: "heading", text: "Platform fee documents" },
      {
        type: "list",
        items: [
          "On the 2nd of each month, every seller who paid platform fees the month before gets a document listing them per app, quickshop and quickpay, and per currency.",
          "The fees were already taken from each sale, so the document is issued as paid. There is nothing to pay.",
          "A Stripe document holds one currency, so if you sold in more than one currency you get one document for each.",
          "They show under Invoices on the Account page, below your plan invoices, with a PDF.",
        ],
      },
      { type: "p", text: "Plan invoices, platform fee documents and their credit notes carry the issuer's name and address and a note that the issuer is exempt from VAT under art. 113 ust. 1 of the Polish VAT Act, so they show no VAT and none is charged." },
      { type: "note", text: "You are the seller of record for your shops, so VAT and other taxes on your sales are yours, and quickshop does not add tax to your checkouts. The platform fee shows on each payment in your Stripe Dashboard as an application fee." },
    ],
  },
  {
    section: "Orders and money",
    slug: "analytics",
    title: "Sales and analytics",
    summary: "Read your sales charts.",
    blocks: [
      { type: "p", text: "A shop's page charts its sales over the last 7, 30, 90 or 365 days, with revenue, orders (free ones included) and how both changed compared with the same number of days before. Refunded orders are left out everywhere." },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Sales charts", `${ANALYTICS_DAYS.BASIC} days`, `${ANALYTICS_DAYS.PRO} days`, `${ANALYTICS_DAYS.NETWORK} days`],
          ["Ranges", "7d and 30d", "7d, 30d and 90d", "7d, 30d, 90d and 365d"],
          ["Compared with the period before", "7d", "7d and 30d", "7d, 30d and 90d"],
        ],
      },
      { type: "p", text: "The tiles under the chart - last 24 hours, 7 days, 30 days and total earned - are not limited by plan. The dashboard home adds up the shops you own, not ones shared with you: your shops, products sold (orders that were not refunded), earned, and your last 30 days." },
    ],
  },
  ...SELLER_GUIDE_DOCS,

  {
    section: "Account",
    slug: "plans",
    title: "Plans: Free, Pro and Network",
    summary: "Start free and upgrade when you grow.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Price per month", "Free, forever", planPrices("PRO"), planPrices("NETWORK")],
          ["Platform fee per sale", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Stripe processing fees", "Paid to Stripe", "Paid to Stripe", "Paid to Stripe"],
          ["Shops you own", ...planCount("shops", "Unlimited")],
          ["Servers per shop", ...planCount("serversPerShop", "Unlimited")],
          ["Visible products per shop", ...planCount("activeProductsPerShop", "Unlimited")],
          ["Team members per shop", ...planSeats("Owner only", "{n}, with roles")],
          ["Sales charts", `${ANALYTICS_DAYS.BASIC} days`, `${ANALYTICS_DAYS.PRO} days`, `${ANALYTICS_DAYS.NETWORK} days`],
          ["Products, checkout, plugin delivery, vouchers and discount codes", "Yes", "Yes", "Yes"],
          ["Variants, bundles and stock", ...planHas("advancedProducts", "Yes", "No")],
          ["Scheduled sales and publishing", ...planHas("scheduledPromotions", "Yes", "No")],
          ["Advanced discount codes", ...planHas("advancedCoupons", "Yes", "No")],
          ["Premium themes", ...planHas("premiumThemes", "Yes", "No")],
          ...(DOMAINS ? [["Custom domain", DOMAINS_ON_BASIC ? "Yes" : "No", "Yes", "Yes"]] : []),
          ["Store widgets and advanced appearance", ...planHas("advancedAppearance", "Yes", "No")],
          ["Hide \"Powered by quickshop\"", ...planHas("branding", "Yes", "No")],
          ["Advanced reports, CSV exports and store backup", ...planHas("exports", "Yes", "No")],
          ["Custom CSS", ...planHas("customCss", "Yes", "No")],
          ["Team roles", ...planHas("advancedRoles", "Yes", "No")],
          ["Read-only REST API", ...planHas("apiAccess", "Yes", "No")],
          ["Overview of all shops and servers", ...planHas("networkManagement", "Yes", "No")],
          ["Priority support", ...planHas("prioritySupport", "Yes", "No")],
        ],
      },
      { type: "p", text: "Unlimited means no plan limit, under fair use. Visible products are the ones not hidden, a server is one internal address on your server modes, and team members include pending invitations. Stripe's processing fees are not part of any plan: Stripe takes them from your own Stripe balance." },
      { type: "heading", text: "What each plan includes" },
      { type: "p", text: `Free opens ${FREE_LIMITS.shops} shop with ${FREE_LIMITS.serversPerShop} server and up to ${FREE_LIMITS.activeProductsPerShop} visible products. You sell ranks, kits and keys that the plugin delivers, give discount codes with a percent off, a usage limit and an end date, use the standard themes, an announcement bar and a community widget, and see ${ANALYTICS_DAYS.BASIC} days of sales charts. Every plan has the Servers page and a delivery timeline on each order, from payment to the server that ran it. Only you manage the shop.` },
      { type: "p", text: `Pro is for growing servers: up to ${PRO_LIMITS.shops} shops, ${PRO_LIMITS.serversPerShop} servers and ${PRO_LIMITS.activeProductsPerShop} visible products per shop, ${PRO_LIMITS.teamMembers} team members per shop, ${ANALYTICS_DAYS.PRO} days of sales charts and a ${PRO_FEE} platform fee. It adds:` },
      {
        type: "list",
        items: [
          "Variants and bundles: sell VIP for 30, 90 and 365 days as options of one product, bundle products together and stop selling at the stock you set.",
          "Scheduled sales and publishing: a sale or a new product starts and ends at the times you choose.",
          "Advanced discount codes: a fixed amount off, a start date, a minimum cart, codes for some products or categories only, and a limit per player.",
          DOMAINS
            ? "Premium themes, a custom domain, store widgets for a sales goal and recent purchases, and advanced appearance settings."
            : "Premium themes, store widgets for a sales goal and recent purchases, and advanced appearance settings.",
          "Advanced reports, CSV exports of your orders and sales, and a backup of the whole shop.",
          "Branding controls, such as hiding \"Powered by quickshop\" on your store.",
        ],
      },
      { type: "p", text: `Network is for networks with many servers and staff: no platform fee (${NETWORK_FEE}), no plan limit on shops, servers or products, ${NETWORK_LIMITS.teamMembers} team members per shop and ${ANALYTICS_DAYS.NETWORK} days of sales charts. It includes everything in Pro and adds:` },
      {
        type: "list",
        items: [
          "Team roles, so support staff can handle orders and deliveries without touching products or payouts.",
          "A read-only REST API for your own tools and dashboards.",
          "Custom CSS on top of any theme.",
          "One overview of all your shops and servers.",
          "Priority support.",
        ],
      },
      { type: "p", text: "An admin can also grant Pro or Network to an account, with or without an end date. The Account page then shows the plan as granted and until when; you get the higher of the plan you pay for and the grant, and when the grant ends the plan you pay for applies again." },
      { type: "p", text: "You pay a paid plan in PLN, EUR or USD. The checkout suggests the currency from your browser's language and you can switch it; the subscription and its invoices stay in that currency. Stripe's processing fees apply on every plan, and a custom platform fee agreed with you replaces the plan's rate." },
      { type: "p", text: "Checkout, payouts, the plugin, server modes, vouchers, MOTD and the Look page work the same on every plan. No plan deletes orders; chart history only limits what the charts show." },
      { type: "heading", text: "Changing plan" },
      { type: "p", text: "Open Account, then See plans or Manage plan. From Free, choosing Pro or Network opens a Stripe checkout, which asks for your billing address; company name and tax ID are optional. Your plan switches once the payment is confirmed and renews every month until you cancel." },
      { type: "p", text: "On a paid plan, Switch to Pro or Switch to Network opens a Stripe page that shows the prorated amount for the rest of the billing period before you confirm. The subscription keeps its currency; to pay in another one, cancel and start a new plan once the old one has ended." },
      { type: "p", text: "Switch to Free opens Stripe's billing page, where you cancel. Your plan stays active until the end of the period you paid for, and your Account page says until when." },
      { type: "p", text: "Each payment gets an invoice, listed under Invoices on the Account page with its PDF. See [Invoices and receipts](#invoices)." },
      { type: "p", text: `Moving to a smaller plan deletes nothing. Shops, servers, products and team members above the new limits keep working; you only cannot add more while you are over a limit. Back on Free, the ${FEE} platform fee applies to new sales, the longer sales charts lock${DOMAINS && !DOMAINS_ON_BASIC ? ", custom domains stop opening the store but stay saved" : ""}, shops using a premium theme switch to the default look and custom CSS stops applying. Scheduled sales you already set keep running.` },
      { type: "note", text: "quickshop and quickpay share one account, so one plan covers both." },
    ],
  },
  API_REFERENCE_DOC,
  {
    section: "Account",
    slug: "account",
    title: "Your account",
    summary: "Sign in, credentials, data export and deletion.",
    blocks: [
      { type: "p", text: "You sign in with Discord; there is no password. The Account page holds your plan, your plan invoices, platform fee documents and credit notes under Invoices, your API keys under Credentials, Request your data and Delete account." },
      { type: "heading", text: "Invoices" },
      { type: "p", text: "Invoices lists your latest documents, up to 24 invoices and 24 credit notes: plan invoices with their number, date, total and status (Paid, Due, Void or Unpaid), the monthly documents under Platform fees, and credit notes below them, each with a PDF. Billing details opens Stripe's billing page to change the name, address, tax ID or email on later documents; company name and tax ID are optional. It shows once you have a billing profile, after your first plan checkout or platform fee document." },
      { type: "heading", text: "Request your data" },
      { type: "p", text: "Email me my data sends a file with everything stored about your account on quickshop and quickpay - shops, products, orders, servers, websites, sales and purchases - to your Discord email. You can ask twice an hour." },
      { type: "heading", text: "Delete account" },
      { type: "p", text: "quickshop and quickpay share one account, so deleting closes both and cannot be undone. The next page lists anything that must be settled first and asks you to type a phrase to confirm." },
      {
        type: "list",
        items: [
          "Delete your shops first. That permanently deletes their orders, so request your data before.",
          "Cancel your Pro or Network plan and wait for the subscription to end.",
          "quickpay items such as Discord server payouts, website subscriptions, open disputes and pending payout requests are settled on quickpay.",
        ],
      },
      { type: "p", text: "Deleted at once: your Discord sign-in, every session, plugin API keys, your memberships in other people's shops, invitations sent to you, and your name, email, avatar and Discord username. Kept without your name or email: quickpay sales records that accounting and chargeback rules require. Your Stripe account itself is not deleted - manage it at Stripe. Signing in again later creates a new, empty account." },
    ],
  },
  {
    section: "Account",
    slug: "legal",
    title: "Terms, privacy and cookies",
    summary: "The documents and choices that apply to you and your buyers.",
    blocks: [
      { type: "p", text: "The Terms of service, Seller terms, Data processing agreement, Privacy policy and Cookie policy are published in English and Polish. Creating a shop, connecting Stripe and buying a plan ask you to accept the current versions when they have changed." },
      { type: "p", text: "You are the seller of record: your buyers buy from you, and quickshop runs the checkout on your Stripe account. Your store tells buyers this next to the checkout button." },
      { type: "p", text: "quickshop uses essential cookies to keep you signed in. Visit counting with Vercel Analytics loads only after you click Accept analytics; Reject analytics keeps it off. Change your choice any time with Cookie settings on the Cookie policy page." },
      { type: "note", text: "quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft. Make sure what you sell follows the Minecraft EULA and Mojang's commercial usage guidelines." },
    ],
  },

  {
    section: "Help",
    slug: "troubleshooting",
    title: "Troubleshooting",
    summary: "Common problems and what to do about them.",
    blocks: [
      { type: "heading", text: "An order stays Waiting" },
      {
        type: "list",
        items: [
          "Is the server online, and do the shop's Settings show Plugin connected? If not, check shopId and apiKey and run /quickshop test, or /quickshopv test on Velocity.",
          "Open the shop's Servers page: it lists every server whose plugin polls, when each last checked in and the orders waiting for it. The order's own page shows its delivery history (sent, delivered, retried or marked by hand), the last error a newer plugin reported and, when it applies, Retry delivery.",
          "On a network: does the order's SERVER match a backend's serverInternalIp exactly, with the same case and port? A backend only receives orders for its own address, so a mismatch leaves the order Waiting without a line in the log. Changing a mode's address moves its waiting orders, so set serverInternalIp to the new address too.",
          "Is deliverToOfflinePlayers false and the buyer offline? It is delivered when they join.",
          "Is it Held? A disputed payment waits for Stripe.",
          "Look in the server log. The plugin logs once when it skips an order with an invalid username or one too large for the API (run its commands yourself, then Mark as delivered). Orders held for offline buyers are logged only with debug: true.",
          "Does the order page say Deliver by hand? It spans several servers and was recorded before orders were split. Run its commands on the right servers, then Mark as delivered.",
        ],
      },
      { type: "heading", text: "Messages players see" },
      { type: "p", text: "Players see these messages in your store's language. They are quoted here in English." },
      {
        type: "table",
        columns: ["Message", "Why", "Fix"],
        rows: [
          ["This shop is not open yet", "The shop has no theme yet.", "Install a theme on it."],
          ["This shop cannot take payments yet", "Stripe is not connected or not ready.", "Finish Stripe on the Wallet page."],
          ["Minimum order value is ...", "The total after promo codes is below Stripe's minimum for the currency.", "Add items. Free items work through a 100% code or a voucher."],
          ["This order is below the smallest payment this shop can accept", "Converted to your payout currency, the total is below that currency's minimum.", "Add items, or price the shop in your payout currency."],
          ["This shop is closed", "A voucher of a shop whose owner deleted, or is deleting, the account.", "Nothing to do; the shop no longer hands out items."],
          ["No longer available and removed from your cart", "A product was hidden or deleted after the page loaded.", "Nothing; the rest can still be bought."],
          ["Enter your in-game username: 3 to 16 letters, digits or underscores", "The username is not a Java Edition name.", "Use the exact Minecraft username."],
          ["That code is not valid / That code has been used up", "A wrong code, or no uses left.", "Check it on the Promo codes page."],
          ["You already have a checkout open with this code", "A use is held for an unfinished checkout.", "Finish it, or wait about 30 minutes."],
          ["That voucher code is not valid / This voucher has already been redeemed", "A wrong code, or used before.", "Check it on the Vouchers page."],
          ["Could not start checkout", "Stripe refused the payment.", "Try again, or check your Stripe account."],
          ["Too many requests", "Too many attempts within a minute.", "Wait a minute."],
        ],
      },
      { type: "heading", text: "Messages you see" },
      {
        type: "table",
        columns: ["Message", "Fix"],
        rows: [
          ["Couldn't connect. Check your shopId and apiKey. (in game)", "Copy both again from Settings. A deleted key, or a shop key used for another shop, fails too. If both are right, quickshop answered with an error: try again a little later."],
          ["quickshop is rate limiting this shop right now. Try again in ... (in game)", "More than 20 tests a minute for this shop. Wait as long as it says."],
          ["No plugin has connected yet", "No plugin has reached quickshop for this shop yet. Check the config, reload, then test."],
          ["... includes up to ... stores. ... raises the limit.", "Your plan's shop limit. Your shops keep working; delete one you no longer need, or move to a bigger plan in Account."],
          ["Today's exchange rate could not be loaded", "Saving a new currency needs the rate. Try again in a few minutes."],
          ["... have an open Stripe dispute / are not delivered yet / are still open", "The shop cannot be deleted yet. See [Shop settings](#shop-settings)."],
          ["This theme comes with the Pro and Network plans", "Premium themes need Pro or Network on the shop owner's account."],
          ["Only the shop owner can change the theme", "Ask the owner to install it."],
          ["You can keep at most 10 credentials", "Delete a key you no longer use on the Account page."],
        ],
      },
      { type: "p", text: "Something not loading at all? The status page shows whether quickshop, its API and custom domains are up: https://status.kotelek.dev" },
      { type: "p", text: "Still stuck? Ask on the quickshop Discord: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
