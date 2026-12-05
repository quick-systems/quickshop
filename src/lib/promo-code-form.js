export const MAX_CODE_LENGTH = 32;
export const MAX_USAGE_LIMIT = 1_000_000;

export function parseNewCode(body) {
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!code) return { error: "Give the code a name" };
  if (code.length > MAX_CODE_LENGTH) return { error: `Codes can be up to ${MAX_CODE_LENGTH} characters` };
  if (/\s/.test(code)) return { error: "Codes cannot contain spaces" };

  const discount = Number(body?.discount);
  if (!Number.isInteger(discount) || discount < 1 || discount > 100) {
    return { error: "Discount must be between 1 and 100" };
  }

  let usageLimit = null;
  if (body?.usageLimit !== undefined && body?.usageLimit !== null && body?.usageLimit !== "") {
    const limit = Number(body.usageLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_USAGE_LIMIT) {
      return { error: "Usage limit must be a positive number" };
    }
    usageLimit = limit;
  }

  return { code, discount, usageLimit };
}

export function promoStatus(code, now = Date.now()) {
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
