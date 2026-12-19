import { ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { applyAppearance, sanitizeAppearance } from "@/lib/shop-appearance";
import { storefrontLook } from "@/lib/storefront-look";
import { applyPalette } from "@/lib/theme-schema";
import { lookContext, paletteId } from "../shared";

export const dynamic = "force-dynamic";

// Renders unsaved look settings for the preview frame. Nothing is stored.
export async function POST(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);
  const context = await lookContext(params, { owner: true });
  if (context.error) return context.error;

  const limit = await rateLimit(`shop-look:preview:${context.user.id}`, 240, 60);
  if (!limit.ok) return tooMany(limit.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }
  const result = sanitizeAppearance(body?.appearance ?? null);
  if (!result.ok) {
    return Response.json({ error: true, message: "Some look settings are not supported", errors: result.errors }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  const theme = applyAppearance(applyPalette(context.base, paletteId(context.base, body?.palette)), result.appearance);
  return ok({ look: storefrontLook(theme) }, { headers: { "Cache-Control": "no-store" } });
}
