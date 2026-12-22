import { msg } from "@/lib/msg";
import { RULE_KEYS, parsePromoRules, promoRules } from "@/lib/promo-rules";

export const MAX_CODE_LENGTH = 32;
export const MAX_USAGE_LIMIT = 1_000_000;

/** The code's name as buyers type it: trimmed, upper case, no spaces. */
export function parseCodeName(value) {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!code) return { error: msg("Give the code a name") };
  if (code.length > MAX_CODE_LENGTH) return { error: `Codes can be up to ${MAX_CODE_LENGTH} characters` };
  if (/\s/.test(code)) return { error: msg("Codes cannot contain spaces") };
  return { code };
}

export function parseNewCode(body) {
  const name = parseCodeName(body?.code);
  if (name.error) return name;
  const { code } = name;

  const discount = Number(body?.discount);
  if (!Number.isInteger(discount) || discount < 1 || discount > 100) {
    return { error: msg("Discount must be between 1 and 100") };
  }

  const limit = parseUsageLimit(body?.usageLimit);
  if (limit.error) return limit;

  return { code, discount, usageLimit: limit.usageLimit };
}

export const USAGE_LIMIT_MESSAGE = `Max uses must be a whole number from 1 to ${MAX_USAGE_LIMIT.toLocaleString("en-US")}, or empty for no limit`;

export function parseUsageLimit(value) {
  if (value === undefined || value === null || value === "") return { usageLimit: null };
  const limit = Number(value);
  if (typeof value === "boolean" || !Number.isInteger(limit) || limit < 1 || limit > MAX_USAGE_LIMIT) {
    return { error: USAGE_LIMIT_MESSAGE };
  }
  return { usageLimit: limit };
}

export function promoStatus(code, now = Date.now()) {
  const starts = code?.rules?.startsAt ? new Date(code.rules.startsAt).getTime() : null;
  if (starts !== null && Number.isFinite(starts) && starts > now) return "scheduled";
  const expires = code?.expires_at ? new Date(code.expires_at).getTime() : null;
  if (expires !== null && Number.isFinite(expires) && expires <= now) return "expired";
  const limit = Number(code?.usage_limit);
  if (Number.isFinite(limit) && limit > 0 && Number(code?.used_count ?? 0) >= limit) return "used_up";
  return "active";
}

export function usagePercent(code) {
  const limit = Number(code?.usage_limit);
  if (!Number.isFinite(limit) || limit <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((Number(code?.used_count ?? 0) / limit) * 100)));
}

export const CODE_MESSAGES = {
  kind: msg("Pick a percent or a fixed amount"),
  discount: msg("Discount must be between 1 and 100"),
  amountOff: msg("Enter a valid amount off"),
  date: msg("Enter a valid date"),
  dates: msg("The code has to end after it starts"),
};

const DISCOUNT_FIELDS = ["discount", "discountPercent", "kind", "amountOff"];

function cleanExpiry(value) {
  if (value === undefined || value === null || value === "") return { value: null };
  if (typeof value !== "string" && typeof value !== "number") return { error: CODE_MESSAGES.date };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { error: CODE_MESSAGES.date };
  return { value: date };
}

/**
 * Checks a create or edit of a code's discount and rules. current is the stored row ({ discountPercent,
 * usageLimit, expiresAt, rules }) when editing, null when creating. Fields left out of body keep their stored
 * value; a rule sent as null or "" is removed. kind is "percent" (discount or discountPercent) or "amount"
 * (amountOff, stored in rules with discountPercent 0). prices = priceRange(store currency).
 *
 * Returns { value: { discountPercent, usageLimit, expiresAt, rules }, changed } or { error }, where changed says
 * whether anything was sent at all.
 */
export function parseCodeFields(body, { prices, current = null } = {}) {
  const has = (key) => body?.[key] !== undefined;
  const stored = promoRules(current);
  const storedKind = stored?.amountOff != null ? "amount" : "percent";
  const sentAmount = has("amountOff") && body.amountOff !== null && body.amountOff !== "";
  const sentPercent = has("discount") || has("discountPercent");

  let kind = storedKind;
  if (has("kind")) {
    if (body.kind !== "percent" && body.kind !== "amount") return { error: CODE_MESSAGES.kind };
    kind = body.kind;
  } else if (sentAmount) kind = "amount";
  else if (sentPercent) kind = "percent";

  let discountPercent = current?.discountPercent ?? null;
  if (kind === "percent") {
    const raw = has("discountPercent") ? body.discountPercent : has("discount") ? body.discount : storedKind === "percent" ? discountPercent : null;
    const discount = Number(raw);
    if (raw === null || raw === "" || typeof raw === "boolean" || !Number.isInteger(discount) || discount < 1 || discount > 100) {
      return { error: CODE_MESSAGES.discount };
    }
    discountPercent = discount;
  } else {
    discountPercent = 0;
  }

  let usageLimit = current?.usageLimit ?? null;
  if (has("usageLimit")) {
    const limit = parseUsageLimit(body.usageLimit);
    if (limit.error) return limit;
    usageLimit = limit.usageLimit;
  }

  let expiresAt = current?.expiresAt ? new Date(current.expiresAt) : null;
  if (has("expiresAt")) {
    const expiry = cleanExpiry(body.expiresAt);
    if (expiry.error) return expiry;
    expiresAt = expiry.value;
  }

  const draft = { ...(stored ?? {}) };
  for (const key of RULE_KEYS) if (key !== "amountOff" && has(key)) draft[key] = body[key];
  if (kind === "amount") {
    draft.amountOff = has("amountOff") ? body.amountOff : stored?.amountOff;
    if (draft.amountOff === undefined || draft.amountOff === null || draft.amountOff === "") return { error: CODE_MESSAGES.amountOff };
  } else {
    delete draft.amountOff;
  }
  const rules = parsePromoRules(draft, { prices });
  if (rules.error) return rules;

  if (rules.value?.startsAt && expiresAt && expiresAt.getTime() <= new Date(rules.value.startsAt).getTime()) {
    return { error: CODE_MESSAGES.dates };
  }

  const changed = [...DISCOUNT_FIELDS, "usageLimit", "expiresAt", ...RULE_KEYS].some(has);
  return { value: { discountPercent, usageLimit, expiresAt, rules: rules.value }, changed };
}
