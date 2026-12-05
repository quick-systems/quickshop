export function earnedByCurrency(stats) {
  const rows = Array.isArray(stats?.earned_by_currency) ? stats.earned_by_currency : [];
  return rows
    .filter((row) => row && typeof row.currency === "string" && Number.isFinite(Number(row.amount)) && Number(row.amount) > 0)
    .map((row) => ({ currency: row.currency, amount: Number(row.amount) }));
}

export function stripeState(status, { failed = false } = {}) {
  if (failed) return "error";
  if (!status) return "loading";
  if (status.configured === false) return "unconfigured";
  if (!status.connected) return "disconnected";
  if (status.ready) return "ready";
  if (status.pendingReview) return "review";
  return "incomplete";
}

const STATES = {
  loading: { title: "Checking your account", badge: null, tone: "muted" },
  error: { title: "Status unavailable", badge: "Unknown", tone: "danger" },
  unconfigured: { title: "Payments are off", badge: "Not available", tone: "muted" },
  disconnected: { title: "Not connected", badge: "Action needed", tone: "warning" },
  incomplete: { title: "Setup unfinished", badge: "Action needed", tone: "warning" },
  review: { title: "In review", badge: "Reviewing", tone: "info" },
  ready: { title: "Connected", badge: "Ready to sell", tone: "success" },
};

export function stripeStateView(state) {
  return STATES[state] ?? STATES.loading;
}

export function stripeChecklist(status) {
  if (!status?.connected) return [];
  return [
    { key: "details", label: "Business details sent", done: Boolean(status.detailsSubmitted) },
    { key: "charges", label: "Card payments enabled", done: Boolean(status.chargesEnabled) },
    { key: "payouts", label: "Payouts to your bank enabled", done: Boolean(status.payoutsEnabled) },
  ];
}

export async function readStripeStatus(response) {
  if (!response?.ok) return { failed: true, status: null };
  try {
    const data = await response.json();
    if (!data || typeof data !== "object" || data.error) return { failed: true, status: null };
    return { failed: false, status: data };
  } catch {
    return { failed: true, status: null };
  }
}
