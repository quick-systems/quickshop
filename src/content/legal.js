
export const terms = [
  { tag: "heading", text: "1. Definitions" },
  { tag: "item", text: "Service Provider - xKotelek, operator of quickshop and quickpay." },
  { tag: "item", text: "Service - the quickshop website, dashboard and API available at quickshop.kotelek.dev." },
  { tag: "item", text: "User - any person who signs in to the Service and creates or manages a shop." },
  { tag: "item", text: "Player - any person who buys an item from a shop created by a User." },
  { tag: "item", text: "Stripe - Stripe, Inc. and its European entities, which process all payments made through the Service." },

  { tag: "heading", text: "2. What the Service does" },
  { tag: "item", text: "The Service Provider gives the User tools to create an item shop for a game server, list items for sale, take payments for them and have those items delivered automatically by the server plugin." },
  { tag: "item", text: "The Service is provided as-is. The Service Provider is not liable for interruptions caused by force majeure, unlawful acts of third parties, failures of Discord, Stripe or the User's own infrastructure, provided the Service Provider acted in accordance with the law." },
  { tag: "item", text: "The Service Provider may change or discontinue features, and will give reasonable notice before removing functionality that Users depend on." },

  { tag: "heading", text: "3. Payments and fees" },
  { tag: "item", text: "Payments are created directly on the User's own connected Stripe account. The Service Provider never holds the User's money." },
  { tag: "item", text: "Stripe's processing fees are charged to the User's Stripe account under the User's agreement with Stripe." },
  { tag: "item", text: "The Service Provider takes a percentage of each sale as an application fee. The current percentage is shown on the pricing section of the website and in the dashboard before a sale is made." },
  { tag: "item", text: "The User is the seller of record for everything sold through their shop. Refunds, chargebacks, tax obligations and consumer-law duties toward Players rest with the User." },

  { tag: "heading", text: "4. Using the Service" },
  { tag: "item", text: "To use the Service the User needs a Discord account, a Stripe account able to accept payments in their country, and a game server they control." },
  { tag: "item", text: "The User is responsible for keeping their API credentials secret. Credentials can be revoked and regenerated at any time in the dashboard." },
  { tag: "item", text: "It is prohibited to use the Service to break Polish or European law, to violate the Discord Terms of Service or Community Guidelines, to violate Stripe's restricted business rules, or to sell anything the User has no right to sell." },
  { tag: "item", text: "The Service Provider may suspend access for a User who breaks these rules, and will say why when doing so." },

  { tag: "heading", text: "5. Accounts and termination" },
  { tag: "item", text: "The User may delete their account from the dashboard once they own no shop, receive no Discord server payouts, have no active Pro subscription and have no open dispute or pending payout. Deletion erases their sign-in links, sessions, credentials, shop memberships and profile data from the Service. A shop can be deleted once none of its orders has an open dispute and every paid order is delivered or refunded; deleting a shop permanently deletes its orders, products, promo codes and uploaded images." },
  { tag: "item", text: "quickshop and quickpay are one account. Deleting it from either dashboard closes both. quickpay sales, refunds, disputes and payout records are kept without the User's name or email, linked to an anonymous account number, for as long as accounting, tax and chargeback rules require. quickshop orders are deleted together with their shop, so the User should request the account data export, which includes the orders, before deleting a shop; Stripe keeps its own record of every payment." },
  { tag: "item", text: "Deleting a quickshop account does not close the User's Stripe account, and does not erase records Stripe is required to keep." },

  { tag: "heading", text: "6. Governing law" },
  { tag: "item", text: "These terms are governed by Polish law. Nothing here limits rights that consumers have under mandatory provisions of law." },
];

export const privacy = [
  { tag: "heading", text: "1. Who processes your data" },
  { tag: "item", text: "The controller is xKotelek, operator of quickshop. Contact: business@kotelek.dev." },
  { tag: "item", text: "RODO/GDPR - Regulation (EU) 2016/679 on the protection of natural persons with regard to the processing of personal data." },

  { tag: "heading", text: "2. What is collected when you sign in" },
  { tag: "item", text: "Signing in with Discord provides your Discord user id, username, avatar and email address. These are stored so your shops can be linked to an account and so we can contact you about it." },
  { tag: "item", text: "A session record is stored in our database so you stay signed in. Signing out deletes it immediately." },
  { tag: "item", text: "This processing is necessary to provide the service you asked for, under Art. 6(1)(b) RODO/GDPR." },

  { tag: "heading", text: "3. What is collected when you sell" },
  { tag: "item", text: "Shops, products, prices and API credentials that you create are stored so the Service can function." },
  { tag: "item", text: "For each order we store what was bought, the price, the in-game nickname it was delivered to, the email Stripe collected from the buyer, and whether delivery has happened." },
  { tag: "item", text: "Card details are never sent to or stored by quickshop. Payments happen on Stripe's systems, and Stripe acts as an independent controller for them under its own privacy policy." },

  { tag: "heading", text: "4. What is shared" },
  { tag: "item", text: "Payment data is shared with Stripe in order to take payments and pay you out." },
  { tag: "item", text: "Order details are made available to the game server that the shop belongs to, so that purchases can be delivered." },
  { tag: "item", text: "Your data is not sold, and is not shared for advertising." },

  { tag: "heading", text: "5. How long it is kept" },
  { tag: "item", text: "Account and shop data is kept while your account exists. Deleting your account erases your sign-in links, sessions, credentials, shop memberships and profile data. Shops must be deleted before the account." },
  { tag: "item", text: "quickshop and quickpay share one account, so deleting it from either dashboard closes both. quickpay financial records (sales, refunds, disputes, payouts) are kept without your name or email, linked to an anonymous account number. quickshop orders are deleted together with their shop, which has to be deleted before the account; Stripe keeps its own record of every payment." },
  { tag: "item", text: "Records that Stripe or tax law require to be retained are kept for the period those rules require, even after account deletion." },

  { tag: "heading", text: "6. Your rights" },
  { tag: "item", text: "You may request access to your data, correction, deletion, restriction of processing, or portability, and you may object to processing based on legitimate interests." },
  { tag: "item", text: "You can delete your account yourself from the dashboard, which is the fastest route for erasure." },
  { tag: "item", text: "You have the right to lodge a complaint with the President of the Personal Data Protection Office (UODO) in Poland." },
];
