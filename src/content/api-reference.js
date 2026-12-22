// The Network REST API reference, in the same block format as the pages in src/content/docs.js, which lists it
// right after the Plans page. The numbers come from src/lib/api-limits.js and src/lib/order-cursor.js, so the page
// never drifts from what the API does. Every docs-<lang>.js file has its own translation with the same blocks.
import { API_REQUESTS_PER_MINUTE, MAX_API_KEYS } from "@/lib/api-limits";
import { ORDER_PAGE_DEFAULT, ORDER_PAGE_MAX } from "@/lib/order-cursor";
import { planCatalog } from "@/lib/plans";

const PLANS = planCatalog();
const NETWORK_DAYS = PLANS.NETWORK.analyticsDays;

export const API_REFERENCE_DOC = {
  section: "Account",
  slug: "api",
  title: "REST API",
  summary: "Read your orders, products and sales from your own tools.",
  blocks: [
    { type: "p", text: "The Network plan includes a read-only REST API for the stores you own. Use it to feed a Discord bot, a spreadsheet or your own dashboard. It never changes anything in your stores." },
    { type: "heading", text: "API keys" },
    { type: "p", text: `Open Account in the dashboard and find Network API. Pick All your stores or one store, then click New API key. The key starts with qsa_ and is shown in full once, so copy it straight away. You can keep up to ${MAX_API_KEYS} API keys, see when each was last used, and revoke any of them.` },
    { type: "note", text: "API keys and plugin keys are separate. A plugin key never works on the REST API and an API key never works in the plugin. Treat API keys like passwords." },
    { type: "p", text: "Only the owner of a store can create a key for it. Stores you only help run as a team member are not part of the API. The key checks your plan on every request: if your plan no longer includes API access, requests are refused with 403 and code plan_feature until you are back on Network. Revoking a key works on any plan." },
    { type: "heading", text: "Making requests" },
    { type: "p", text: "Send the key in the Authorization header as a Bearer token. Every answer is JSON." },
    { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
    {
      type: "table",
      columns: ["Endpoint", "What it returns"],
      rows: [
        ["GET /api/v1/shops", "The stores the key can read, oldest first: id, name, currency, created_at."],
        ["GET /api/v1/shops/{id}/orders", `Orders, newest first. limit (1 to ${ORDER_PAGE_MAX}, default ${ORDER_PAGE_DEFAULT}), cursor (the next_cursor of the previous page) and since (an ISO 8601 date or unix seconds; orders created at or after it).`],
        ["GET /api/v1/shops/{id}/products", `Every product, hidden ones included, in a stable order. limit (1 to ${ORDER_PAGE_MAX}, default ${ORDER_PAGE_DEFAULT}) and cursor.`],
        ["GET /api/v1/shops/{id}/sales", `Revenue and order count per UTC day for the last days days, today included, refunded orders left out. days from 1 to ${NETWORK_DAYS}, default 30.`],
      ],
    },
    { type: "p", text: "Orders and products come in pages as { \"data\": [...], \"next_cursor\": \"...\" }. Send next_cursor back as cursor for the next page; when it is null there are no more. Shops come as { \"data\": [...] } and sales as one { \"data\": {...} } object. Times are unix seconds, sales days are YYYY-MM-DD dates, and amounts are plain numbers." },
    {
      type: "list",
      items: [
        "An order has id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed and created_at. Buyer email addresses are never part of the API.",
        "A product has id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at and updated_at.",
        "Sales has currency, days, revenue, orders and series, with one { day, revenue, orders } entry per day.",
      ],
    },
    { type: "heading", text: "Errors and limits" },
    { type: "p", text: "An error is JSON with error: true and a message, and most errors also carry a code." },
    {
      type: "table",
      columns: ["Status", "Meaning"],
      rows: [
        ["400", "A parameter is not valid (code bad_request), for example a cursor, since or days value. The message says which."],
        ["401", "The key is missing, wrong, revoked, or not an API key (code unauthorized)."],
        ["403", "Your plan does not include API access (code plan_feature)."],
        ["404", "No store with that id for this key (code not_found): it is not yours, or the key is for another store."],
        ["429", `Too many requests. Each key may make ${API_REQUESTS_PER_MINUTE} requests a minute; wait for the Retry-After seconds.`],
      ],
    },
  ],
};
