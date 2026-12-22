import { prisma } from "@/lib/prisma";
import { PLAN_FIELDS, planOf } from "@/lib/plans";
import { requireUser, ok, fail } from "@/lib/api";
import { MOTD_LIMITS, MOTD_TONES, readMotd, validateMotd } from "@/lib/motd";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { STOREFRONT_CSS } from "@/lib/storefront-css";
import { resolveStoreTheme } from "@/lib/storefront-theme";
import { appearanceCss, applyAppearance } from "@/lib/shop-appearance";
import { storeRootProps, themeCss } from "@/lib/theme-css";
import { ROLE_DENIED, shopCapabilityWhere, shopForCapability } from "@/lib/shop-roles";

export const dynamic = "force-dynamic";

const FIELDS = ["enabled", "title", "body", "notice", "highlight", "links"];
const WRITES_PER_WINDOW = 30;
const WRITE_WINDOW_SECONDS = 600;
const TOO_LARGE = `The MOTD is larger than ${MOTD_LIMITS.bytes / 1024} KB`;

async function readLimited(request, max) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let size = 0;
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    out += decoder.decode(value, { stream: true });
  }
  return out + decoder.decode();
}

async function themePreview(shop) {
  const row = shop.theme
    ? await prisma.theme.findUnique({ where: { id: shop.theme }, select: { data: true, proOnly: true } })
    : null;
  const { theme: base } = resolveStoreTheme(row, planOf(shop.owner), shop.themePalette);
  // Same look as the live store: palette and the shop's own settings included.
  const theme = applyAppearance(base, shop.appearance);
  return { css: `${STOREFRONT_CSS}${themeCss(theme)}\n${appearanceCss(theme)}`.trimEnd(), root: storeRootProps(theme) };
}

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const { shop, denied } = await shopForCapability(id, user.id, "storefront", {
    id: true,
    motd: true,
    theme: true,
    themePalette: true,
    appearance: true,
    owner: { select: { ...PLAN_FIELDS } },
  });
  if (!shop) return fail("Unknown shop", 404);
  if (denied) return fail(ROLE_DENIED, 403);

  return ok({
    motd: readMotd(shop.motd),
    limits: MOTD_LIMITS,
    tones: MOTD_TONES,
    preview: await themePreview(shop),
  });
}

export async function PATCH(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);

  const { user, error } = await requireUser();
  if (error) return error;

  const limit = await rateLimit(`shop-motd:${user.id}`, WRITES_PER_WINDOW, WRITE_WINDOW_SECONDS);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const { id } = await params;
  const { shop, denied } = await shopForCapability(id, user.id, "storefront", { id: true, motd: true });
  if (!shop) return fail("Unknown shop", 404);
  if (denied) return fail(ROLE_DENIED, 403);

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MOTD_LIMITS.bytes) return fail(TOO_LARGE, 413);

  let raw;
  try {
    raw = await readLimited(request, MOTD_LIMITS.bytes);
  } catch {
    return fail("Body must be JSON");
  }
  if (raw === null) return fail(TOO_LARGE, 413);

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("Body must be JSON");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Body must be a JSON object");

  const patch = {};
  for (const key of FIELDS) {
    if (body[key] !== undefined) patch[key] = body[key];
  }
  if (Object.keys(patch).length === 0) return fail("Nothing to update");

  const result = validateMotd({ ...(readMotd(shop.motd) ?? {}), ...patch });
  if (!result.ok) return fail(result.error);

  const saved = await prisma.shop.updateMany({
    where: { id: shop.id, ...shopCapabilityWhere(user.id, "storefront") },
    data: { motd: result.motd },
  });
  if (saved.count !== 1) return fail("Unknown shop", 404);

  return ok({ motd: result.motd });
}
