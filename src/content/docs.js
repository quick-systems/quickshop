export const DOCS = [
  {
    section: "Getting started",
    slug: "introduction",
    title: "Introduction",
    summary: "What quickshop is and how selling works.",
    blocks: [
      { type: "p", text: "quickshop lets you sell items on your game server - ranks, keys, kits, anything - and have them delivered automatically the moment a player pays. Minecraft is supported today, with more games coming." },
      { type: "p", text: "You keep your own money. Payments are created on your own Stripe account, quickshop never holds a balance, and Stripe pays out to your bank on its normal schedule. quickshop takes a small percentage of each sale." },
      { type: "note", text: "You will need a Discord account to sign in, a Stripe account that can accept payments in your country, and a server you control." },
    ],
  },
  {
    section: "Getting started",
    slug: "create-a-shop",
    title: "Create a shop",
    summary: "Open your first shop in a minute.",
    blocks: [
      { type: "p", text: "Sign in with Discord, then open the dashboard and create a shop." },
      {
        type: "steps",
        items: [
          "Open the dashboard and click New shop.",
          "Give the shop a name your players will recognise.",
          "Pick the currency you want to charge in. You can change it later.",
        ],
      },
      { type: "p", text: "You can run more than one shop from the same account - one per server, for example." },
    ],
  },
  {
    section: "Getting started",
    slug: "connect-stripe",
    title: "Connect Stripe",
    summary: "Set up payouts before you sell.",
    blocks: [
      { type: "p", text: "Open Payments in the dashboard and connect a Stripe account. Nothing can be sold until this is done, because payments go straight to your account." },
      { type: "note", text: "quickshop never sees your card details or Stripe API keys. Onboarding happens on Stripe, and you connect your own account." },
      { type: "p", text: "If Stripe shows your account as in review after you finish, that is Stripe checking your details, not something you need to fix. It usually clears within a day." },
    ],
  },
  {
    section: "Selling",
    slug: "add-products",
    title: "Add products",
    summary: "Create the items players can buy.",
    blocks: [
      { type: "p", text: "In a shop, open Products and add an item. Each product has a name, a price, and the commands your server runs to deliver it." },
      {
        type: "steps",
        items: [
          "Name - what the player sees, e.g. \"VIP rank\".",
          "Price - in your shop's currency.",
          "Commands - up to 20 console commands that deliver the purchase. They run top to bottom, once for every unit bought. Presets cover common ones such as LuckPerms ranks, items, crate keys and money.",
        ],
      },
      { type: "p", text: "Commands can use variables. {player} becomes the buyer's nickname on your server. {product}, {price}, {currency}, {shop} and {order_id} are filled in when the order is placed, so they work with every plugin version. Type { in a command, or open Variables, to insert one. Under each command the editor shows how it will run. For example:" },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "note", text: "Leave out the leading slash: the console runs commands without one. {price} is the price of one unit in your store, before promo codes." },
      { type: "p", text: "Optional extras: a description shown under the name, an original price shown crossed out for a sale, a limit per order (1 suits ranks a player only needs once), and Show in store. A hidden product stays in your dashboard but cannot be seen or bought, while vouchers for it still work. Duplicate copies a product with all of this." },
    ],
  },
  {
    section: "Selling",
    slug: "promo-codes",
    title: "Promo codes",
    summary: "Give discounts with codes.",
    blocks: [
      { type: "p", text: "Each shop can have promo codes with a percentage discount. Open Promo codes in the shop, set a code and a discount, and optionally a usage limit." },
      { type: "p", text: "Players enter the code at checkout and the discount is applied before payment." },
    ],
  },
  {
    section: "Selling",
    slug: "themes",
    title: "Themes",
    summary: "Change how your storefront looks.",
    blocks: [
      { type: "p", text: "Open Themes to browse available storefront themes and install one on a shop. Some themes are Pro only." },
      { type: "note", text: "Choosing a theme is the final step of setting up a shop - a shop is not live until it has one." },
    ],
  },
  {
    section: "The plugin",
    slug: "install-plugin",
    title: "Install the plugin",
    summary: "Connect your server to quickshop.",
    blocks: [
      { type: "p", text: "The plugin runs on your server, polls quickshop for paid orders, and runs their commands. Download the latest release, drop it in your plugins folder, and restart the server." },
      {
        type: "steps",
        items: [
          "Create an API credential on the shop's setup page (it works only for that shop) or on your Account page (it works for every shop you manage), and copy it right away.",
          "Copy the shop ID from the shop's page.",
          "Paste both into the plugin config file.",
          "Restart the server.",
          "Run /quickshop test in game to check the connection.",
        ],
      },
      { type: "p", text: "/quickshop test asks quickshop whether your apiKey and shopId are a valid pair and replies in chat. It needs the quickshop.test permission, which operators have by default. If it fails, the three values to check are apiKey, shopId and apiBaseUrl." },
      { type: "p", text: "Your Account page and the shop's setup page also show when each key was last used, so you can confirm the plugin connected without being in game. A key that still reads \"Never used\" has never reached quickshop." },
      { type: "note", text: "Keep your API credential secret. quickshop stores only a fingerprint of it, so the full key is shown once, when you create it. If you lose it, delete it on your Account page and create a new one." },
    ],
  },
  {
    section: "The plugin",
    slug: "delivery",
    title: "How delivery works",
    summary: "What happens after a purchase.",
    blocks: [
      { type: "p", text: "When a player pays, quickshop records the order. The plugin claims undelivered orders for your shop, runs each product's action on the server, and marks the order delivered so it never runs twice." },
      { type: "p", text: "If your server is offline when someone buys, the order waits. It is delivered the next time the plugin polls." },
      { type: "p", text: "Each claim carries a claim token that the plugin saves before it asks. quickshop stores the token with the delivered order, so if the answer gets lost on the way, the plugin asks again with the same token and still runs the order exactly once. Another server, or a claim without the token, is told the order was already delivered." },
      { type: "note", text: "The plugin reads orders in pages of up to 50 and at most 512 KiB. An order too large for one page is listed without its commands and is never claimed by the plugin, so deliver it by hand. The orders behind it are delivered as usual." },
    ],
  },
  {
    section: "The plugin",
    slug: "server-modes",
    title: "Server modes & networks",
    summary: "Route orders across a BungeeCord/Waterfall network.",
    blocks: [
      { type: "p", text: "Running a proxy network (BungeeCord or Waterfall) with several backend servers - SkyBlock, BedWars and so on? Open Modes in the shop and add a mode for each. Give it a name, a logo, and the internal address of that backend server." },
      { type: "p", text: "Assign each product to a mode with its Server mode field. When a player buys, the order is routed to that mode's server, so a SkyBlock rank runs on the SkyBlock server and nowhere else. Shoppers pick a mode on your store page before they browse." },
      {
        type: "steps",
        items: [
          "Open Modes and add one mode per backend server, each with its internal address (for example 10.0.0.5:25565).",
          "Install the plugin on every backend server.",
          "In each server's config, set serverInternalIp to that server's internal address - it must match the mode exactly.",
          "Set each product's Server mode to the mode it belongs to.",
        ],
      },
      { type: "note", text: "A single server needs none of this - leave Modes empty and serverInternalIp blank, and every order is delivered on that one server." },
    ],
  },
  {
    section: "The plugin",
    slug: "player-count",
    title: "Live player count",
    summary: "Show how many players are online.",
    blocks: [
      { type: "p", text: "In a shop's Settings, set the Network address - the public address players join (your proxy, for example play.yourserver.net). Your store page then shows a live player count and a copy-the-address button, refreshed automatically. Leave it blank to hide both." },
    ],
  },
  {
    section: "Your shop",
    slug: "team",
    title: "Invite people to your shop",
    summary: "Let staff manage a shop without sharing your login.",
    blocks: [
      { type: "p", text: "Open a shop and click Team to invite someone to help run it. Invite them by email address, or by their Discord username - the @handle they sign in with, not their display name." },
      {
        type: "steps",
        items: [
          "Open the shop, then Team.",
          "Type their email address or Discord username and click Invite.",
          "They get an email with a link. If we have no address for them, the link is copied to your clipboard so you can send it yourself.",
          "They sign in with Discord and accept. The shop then appears in their dashboard, marked as shared.",
        ],
      },
      { type: "p", text: "Everyone on the team manages the whole shop: products, server modes, promo codes, vouchers, orders and refunds. An API credential they create works for this shop too, so they can run the plugin on their own server." },
      { type: "note", text: "Only you can delete the shop, change who is on the team, or see anything about your account - your plan, your other shops and your Stripe payouts stay yours. Remove someone from the Team page and their access ends immediately." },
    ],
  },
  {
    section: "Money",
    slug: "fees-and-payouts",
    title: "Fees and payouts",
    summary: "What you pay and how you get paid.",
    blocks: [
      { type: "p", text: "Opening a shop is free. quickshop takes a percentage of each sale, shown on the pricing section and in your dashboard. Stripe charges its own processing fee on top, taken from your Stripe balance." },
      { type: "p", text: "Stripe pays your balance out to your bank automatically on its normal schedule. There are no payout requests and no waiting on quickshop." },
      { type: "note", text: "You are the seller of record for everything sold through your shop, so refunds and chargebacks are handled in your Stripe dashboard." },
    ],
  },
];
