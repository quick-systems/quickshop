import { MAX_IMPORT_PACKAGES } from "@/lib/catalog-import-sources";
import { PRODUCT_LIMITS } from "@/lib/product-input";

export const IMPORT_DOC = {
  section: "Selling",
  slug: "import",
  title: "Import from Tebex or CraftingStore",
  summary: "Bring your categories and packages over in a few minutes.",
  blocks: [
    { type: "p", text: "Moving from Tebex or CraftingStore? Open Products in a shop and click Import. quickshop reads your catalog with your key, shows you what it found and copies the packages you pick into the shop as hidden products." },
    {
      type: "steps",
      items: [
        "Choose Tebex or CraftingStore and paste your key. For Tebex, that is the Public token in the creator panel under Developers, API keys. For CraftingStore, it is the token of one of your servers, under Servers in its dashboard.",
        "Click Load packages. The list shows each package's name, price, description and image, grouped by category, with anything quickshop cannot copy.",
        "Tick the packages you want and click Import. Packages with the same name as a product already in the shop start unticked.",
        "The next page lists what each product still needs. Open each one, add its commands, check the price and switch on Show in store.",
      ],
    },
    { type: "heading", text: "What is copied" },
    {
      type: "table",
      columns: ["From your old store", "In quickshop"],
      rows: [
        ["Package name", `Product name, up to ${PRODUCT_LIMITS.name} characters.`],
        ["Price", "The same number. It is not converted when your old store used another currency, so check it."],
        ["Description", `Plain text without formatting, up to ${PRODUCT_LIMITS.description} characters.`],
        ["Image", "Copied to quickshop when Tebex or CraftingStore host it themselves and it is a PNG, JPG, WEBP or GIF up to 2 MB."],
        ["Category", "A server mode with the same name and no internal address, so any server delivers it. A subcategory becomes Parent / Child, and a mode with the same name is reused. Switch this off to import without modes."],
        ["Quantity switched off (Tebex)", "Limit per order of 1."],
      ],
    },
    { type: "heading", text: "What you finish by hand" },
    {
      type: "list",
      items: [
        "Commands. Neither Tebex nor CraftingStore shares package commands with other apps, so every product arrives without them. See Commands and variables; the buyer's name is {player}.",
        "Subscriptions. quickshop sells one-time purchases, so subscription-only Tebex packages are not imported; packages sold both ways come in as one-time purchases.",
        "Free packages and prices outside your shop's range are not imported. Give free items away with a voucher or a 100% promo code.",
        "Options, variables, per player limits, sales and discounts are not copied.",
        "Images hosted anywhere else are not copied. Upload them in the product form.",
        "Packages of Tebex dynamic categories, which Tebex does not list to other apps.",
      ],
    },
    { type: "note", text: `Your key is used only for that import. quickshop does not store or log it and changes nothing in your old store. Imported products stay hidden until you switch on Show in store, so players never see one without its commands. Up to ${MAX_IMPORT_PACKAGES} packages per import.` },
  ],
};

export const SELLER_GUIDE_DOCS = [
  {
    section: "Orders and money",
    slug: "payment-methods",
    title: "Payment methods",
    summary: "Which ways to pay your buyers see, and how to add more.",
    blocks: [
      { type: "p", text: "Checkout runs on your own Stripe account, and Stripe picks the payment methods to show each buyer: the ones switched on in your account that fit the buyer's country, your shop's currency and the amount. Cards, Apple Pay and Google Pay work almost everywhere. Local methods such as BLIK, Przelewy24, iDEAL, Bancontact and EPS appear when they fit." },
      { type: "p", text: "The Wallet page lists the methods active on your account and the ones switched on but still waiting for Stripe. Turn on more in Stripe opens your Stripe Dashboard at Settings, Payment methods. Some methods need extra details from you before Stripe activates them." },
      {
        type: "table",
        columns: ["Method", "Shop currency", "Good to know"],
        rows: [
          ["Cards, Apple Pay, Google Pay, Link", "Any", "Apple Pay and Google Pay show on devices and browsers where the buyer has them set up."],
          ["BLIK", "PLN", "Buyers in Poland confirm with a code from their banking app."],
          ["Przelewy24", "PLN or EUR", "Online bank payments in Poland."],
          ["iDEAL", "EUR", "Online bank payments in the Netherlands."],
          ["Bancontact", "EUR", "Cards and app payments in Belgium."],
          ["EPS", "EUR", "Online bank payments in Austria."],
          ["SEPA Direct Debit and other bank debits", "Depends on the method", "The payment takes days to clear. The order is recorded and delivered only once it has. Checkout hides these methods when a promo code with a usage limit is used."],
        ],
      },
      { type: "heading", text: "Not available" },
      {
        type: "list",
        items: [
          "PayPal. Through Stripe, PayPal is only for marketplaces that take payments themselves. Stripe does not offer it to platforms like quickshop, where every seller takes payments directly on their own account.",
          "paysafecard. Stripe does not process paysafecard. It would need a separate paysafecard contract and a payment flow outside Stripe, which quickshop does not have.",
        ],
      },
      { type: "heading", text: "Refunds" },
      { type: "p", text: "A refund goes back to the method the buyer paid with. For methods other than cards, Stripe needs enough available balance on your account, otherwise the refund fails instead of waiting. BLIK, Przelewy24, iDEAL, Bancontact and EPS confirm the payment right away, so delivery is as quick as with a card." },
    ],
  },
  {
    section: "Seller guide",
    slug: "healthy-stripe-account",
    title: "Keep your Stripe account healthy",
    summary: "Small settings that keep payouts flowing and disputes low.",
    blocks: [
      { type: "p", text: "Stripe watches accounts that sell digital items closely. Most trouble starts with a buyer who does not recognise a payment or cannot reach you. These take a few minutes in your Stripe Dashboard and prevent most of it." },
      {
        type: "list",
        items: [
          "Statement descriptor. Under Settings, Business details, set it to a name your players know, like your server's name. It is what buyers see on their bank statement, and a name nobody recognises is a common reason for disputes.",
          "Support email and website. Add a support email, a phone number if you have one and your store's link to your public details. Stripe shows them on receipts. Mojang's guidelines also ask that buyers can contact you some other way than a chat or forum link.",
          "Clear products. Say exactly what a package gives, on which server and for how long. \"VIP for 30 days on Survival: /hat and a gold name\" beats \"VIP\".",
          "A refund policy. Put it on your store and in your server rules, and stick to it. See Minors and refunds.",
          "Delivery records. Every order keeps the player's name, the buyer's email, when it was delivered and the commands that ran. Keep your server logs too. That is your evidence when a payment is disputed.",
          "Answer Stripe. When Stripe asks for documents or details, reply quickly. The Wallet page shows when Stripe is waiting for something.",
          "Keep disputes rare. Card networks put businesses with many disputes into monitoring programs. Refund an honest mistake before the buyer goes to their bank.",
        ],
      },
      { type: "note", text: "Your Stripe account is yours and Stripe's terms apply to it directly. quickshop cannot lift a restriction Stripe puts on it." },
    ],
  },
  {
    section: "Seller guide",
    slug: "disputes",
    title: "Disputes and chargebacks",
    summary: "What happens when a buyer goes to their bank, and how to answer.",
    blocks: [
      { type: "p", text: "A dispute, or chargeback, starts when a buyer asks their bank to reverse a card payment. Stripe takes the disputed amount, plus any dispute fee, from your balance at once and lets you know. You then accept it or send evidence before the deadline, usually 7 to 21 days depending on the card network. The buyer's bank decides." },
      { type: "p", text: "Buyers can usually dispute up to about 120 days after paying. quickshop marks the order Disputed and, if it was not delivered yet, holds it until Stripe closes the dispute." },
      { type: "heading", text: "Answer a dispute" },
      {
        type: "steps",
        items: [
          "Open the dispute in your Stripe Dashboard and note its reason and deadline.",
          "Open the order in quickshop. Note the player name, the buyer's email, when it was ordered and delivered, and the commands that ran.",
          "Add proof that the player got it: server logs with the commands, the player joining after the purchase and using what they bought.",
          "Add your refund policy and any messages you exchanged with the buyer.",
          "Write a short, factual summary and send it. Stripe accepts one response only, so include everything at once.",
        ],
      },
      {
        type: "table",
        columns: ["Reason", "What helps"],
        rows: [
          ["Fraudulent", "Proof the card owner's player bought it: the same player joined before and after, used the items, or bought before without trouble. If the payment was confirmed with 3D Secure, Stripe adds that for you."],
          ["Product not received", "The delivery time and commands from the order page, plus server logs showing the items arriving."],
          ["Product unacceptable", "The product description as it was when they bought, and what the player received."],
          ["Unrecognized", "Your statement descriptor, the receipt email and the order details. Often the buyer simply did not recognise the name."],
          ["Duplicate", "Proof that each payment was a separate order, or refund the duplicate."],
          ["Credit not processed", "Your refund policy and why this order did not qualify, or proof of the refund."],
        ],
      },
      { type: "heading", text: "Inquiries" },
      { type: "p", text: "Some disputes start as an inquiry, a request for information before a chargeback. Always answer it. An ignored inquiry usually turns into a chargeback you cannot win." },
      { type: "heading", text: "When to accept" },
      { type: "p", text: "If the buyer is right, or the amount is not worth your time, accept it. A lost dispute counts as refunded here, and a held order is then never delivered. A refund made before the buyer disputes avoids the dispute fee altogether." },
    ],
  },
  {
    section: "Seller guide",
    slug: "minors-and-refunds",
    title: "Minors and refunds",
    summary: "Many players are under 18. Plan for it.",
    blocks: [
      { type: "p", text: "Many Minecraft players are children or teenagers, and some pay with a parent's card without asking. When the parent sees the charge, they often call the bank, and you get a fraud dispute that is hard to win. A clear policy and a quick refund cost less than a lost dispute." },
      {
        type: "list",
        items: [
          "Write a refund policy and show it on your store and in your server rules. Say when you refund, for example a payment made without the card owner's permission, an order that was never delivered, or a duplicate.",
          "Say that players under 18 need permission from a parent or guardian before they buy.",
          "When a parent tells you about a purchase they did not allow, refund the order, then remove the items in game. Refunding quickly usually stops a dispute.",
          "Answer refund requests fast, by email. Mojang's guidelines also ask you to give buyers a history of their payments and purchases; the Orders page finds every order of a player by name.",
          "In some places consumers have a legal right to cancel online purchases, with special rules for digital items delivered right away. What applies depends on where you and your buyers are, so check your local consumer rules.",
        ],
      },
      { type: "note", text: "Refund order on an order's page returns the full amount to the buyer, and quickshop returns its platform fee to you. It cannot be undone, and items already delivered stay in game unless you remove them." },
    ],
  },
  {
    section: "Seller guide",
    slug: "fraud",
    title: "Fraud, Radar and 3D Secure",
    summary: "Keep stolen cards away from your store.",
    blocks: [
      { type: "p", text: "Digital items delivered in seconds attract stolen cards. A fraud dispute costs you the payment, the items and a fee, so it pays to stop fraud early." },
      { type: "heading", text: "What Stripe does" },
      {
        type: "list",
        items: [
          "Radar, Stripe's fraud screening, checks card payments and blocks the riskiest ones. Payments in quickshop are made directly on your account, so your own Radar settings and rules apply.",
          "3D Secure asks the buyer to confirm the payment with their bank, usually in their banking app. Checkout uses it when the bank or rules such as Europe's Strong Customer Authentication require it, and when Radar asks for it.",
          "When a payment confirmed with 3D Secure is later disputed as fraud, the loss usually moves to the card's bank. Stripe does not guarantee it for any single payment.",
          "With Radar for Fraud Teams, a paid Stripe add-on, you can write your own rules, for example to ask for 3D Secure above an amount or to block countries you never sell to.",
        ],
      },
      { type: "heading", text: "Signs of a stolen card" },
      {
        type: "list",
        items: [
          "Several orders in a row for one player, each with a different card or email.",
          "A brand new player buying the most expensive packages straight away.",
          "Many small payments, which can be someone testing cards.",
          "An email that has nothing to do with the player, or a throwaway address.",
        ],
      },
      { type: "heading", text: "What to do" },
      {
        type: "list",
        items: [
          "Refund a payment you believe is fraud before it is disputed, and remove the items. A refund costs less than a dispute.",
          "Review the payments Radar flags in your Stripe Dashboard.",
          "Ban players who keep trying. A disputed order that was not delivered yet stays held until Stripe closes the dispute.",
        ],
      },
    ],
  },
  {
    section: "Seller guide",
    slug: "minecraft-rules",
    title: "What Minecraft servers may sell",
    summary: "Mojang's usage guidelines in plain words.",
    blocks: [
      { type: "p", text: "If you sell anything for a Minecraft server, Mojang's Minecraft Usage Guidelines apply to you, and Mojang decides whether a way of making money fits them. This is a short summary. Read the full guidelines at minecraft.net/usage-guidelines, as they change from time to time." },
      { type: "heading", text: "You may sell" },
      {
        type: "list",
        items: [
          "Access to your server, at the same price for everyone, with the same access for everyone who pays.",
          "Cosmetics, such as hats, pets, particles, chat colours or name tags. Not capes, or anything that looks like a Minecraft cape.",
          "Perks that affect gameplay, as long as they do not spoil other players' experience or give a competitive advantage.",
          "In-game currency, if it cannot be cashed out, moved to other servers or exchanged for real money, and does not look like Minecoins.",
          "Donations, as long as the donor gets nothing only they can use. Rewards for the whole server when a donation goal is met are fine.",
        ],
      },
      { type: "heading", text: "You may not" },
      {
        type: "list",
        items: [
          "Sell an advantage over other players, often called pay-to-win: for example stronger weapons, armour or kits for PvP, or progress others cannot reach without paying.",
          "Sell capes, or anything made to look like one.",
          "Sell anything unsuitable for all ages. The guidelines name gambling as unsuitable, so think carefully before selling paid random rewards such as crate keys.",
          "Make access to your server depend on owning some other product or service.",
          "Make your store look official, or connected to Mojang or Microsoft.",
        ],
      },
      { type: "heading", text: "What you must show" },
      {
        type: "list",
        items: [
          "A notice like \"NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT\" on your store, website and listings. Your quickshop store shows it in its footer; add it to your own pages too.",
          "Who runs the server and sells the items, and how to contact you about purchases. A chat or forum link is not enough, so give an email.",
          "All content and prices before a player joins or signs up.",
          "A payment and purchase history for everyone who paid you. The receipt emails and your Orders page cover this.",
          "That you are responsible for your players' data and privacy.",
        ],
      },
    ],
  },
  {
    section: "Seller guide",
    slug: "taxes",
    title: "Taxes and being the merchant",
    summary: "You are the seller. What that means, in general terms.",
    blocks: [
      { type: "p", text: "quickshop gives you the store, the checkout and the delivery, but you are the merchant. Payments are made on your own Stripe account, buyers buy from you, and the taxes on your sales are yours to handle. quickshop does not add tax to your checkouts and does not report or file anything for you." },
      { type: "heading", text: "Selling as a private person" },
      { type: "p", text: "Many server owners start without a company, and Stripe lets you sign up as an individual. In many countries, though, selling regularly to make money counts as a business even when it is small. That can mean registering, keeping records, paying income tax on what you earn, or charging VAT or sales tax. Some countries have amounts below which part of this does not apply, and for digital items the rules can depend on where the buyer lives." },
      {
        type: "list",
        items: [
          "Whether selling regularly makes you a business where you live, and whether you need to register.",
          "How your earnings are taxed and which records you must keep. Stripe's reports and your Orders page help.",
          "Whether you must charge VAT, GST or sales tax, from what amount, and for which buyers.",
          "Whether buyers must get an invoice or receipt in a certain form. Invoices for buyers on the Wallet page has Stripe issue invoices for you.",
          "If you are under 18, talk to a parent or guardian first. Whether you can hold a Stripe account or run a business depends on Stripe's terms and your local law.",
        ],
      },
      { type: "note", text: "This is general information, not legal or tax advice, and the rules differ from country to country. Ask your local tax office or an accountant before you start selling, and keep what they tell you in writing." },
    ],
  },
];
