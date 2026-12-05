const PAGE = 100;
const MAX_LIST_PAGES = 10;
const MAX_SEARCH_PAGES = 3;
const LOOKUPS_AT_ONCE = 10;
const RECENT_CHECKOUT_SECONDS = 2 * 60 * 60;
const PENDING_INTENTS = 'status:"processing" OR status:"requires_action"';

async function listAll(fetchPage) {
  const items = [];
  let after;
  for (let page = 0; page < MAX_LIST_PAGES; page++) {
    const result = await fetchPage(after);
    const data = result?.data ?? [];
    items.push(...data);
    if (!result?.has_more || !data.length) return items;
    after = data[data.length - 1].id;
  }
  throw new Error("too many checkout sessions to check");
}

async function searchAll(fetchPage) {
  const items = [];
  let next;
  for (let page = 0; page < MAX_SEARCH_PAGES; page++) {
    const result = await fetchPage(next);
    items.push(...(result?.data ?? []));
    if (!result?.has_more || !result.next_page) return items;
    next = result.next_page;
  }
  throw new Error("too many pending payments to check");
}

export async function pendingCheckouts(stripe, stripeAccount, shopId, now = Date.now()) {
  const options = { stripeAccount };
  const forShop = (session) => typeof session?.id === "string" && session.metadata?.shop_id === shopId;
  const waiting = (session) => forShop(session) && session.status === "complete" && session.payment_status === "unpaid";
  const pending = new Set();

  const open = await listAll((starting_after) =>
    stripe.checkout.sessions.list({ status: "open", limit: PAGE, starting_after }, options)
  );
  for (const session of open) if (forShop(session)) pending.add(session.id);

  const since = Math.floor(now / 1000) - RECENT_CHECKOUT_SECONDS;
  const recent = await listAll((starting_after) =>
    stripe.checkout.sessions.list({ status: "complete", created: { gte: since }, limit: PAGE, starting_after }, options)
  );
  for (const session of recent) if (waiting(session)) pending.add(session.id);

  const intents = await searchAll((page) =>
    stripe.paymentIntents.search({ query: PENDING_INTENTS, limit: PAGE, page }, options)
  );
  const ids = [...new Set(intents.map((intent) => intent?.id).filter((id) => typeof id === "string"))];
  for (let start = 0; start < ids.length; start += LOOKUPS_AT_ONCE) {
    const found = await Promise.all(
      ids.slice(start, start + LOOKUPS_AT_ONCE).map((id) =>
        stripe.checkout.sessions.list({ payment_intent: id, limit: 1 }, options)
      )
    );
    for (const result of found) {
      const session = result?.data?.[0];
      if (waiting(session)) pending.add(session.id);
    }
  }
  return pending.size;
}
