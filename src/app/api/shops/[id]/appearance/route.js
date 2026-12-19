import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { APPEARANCE_FIELDS, appearanceDefaults, sanitizeAppearance, storedAppearance } from "@/lib/shop-appearance";
import { paletteSummary } from "@/lib/theme-schema";
import { lookContext, paletteId } from "./shared";

export const dynamic = "force-dynamic";

function describe(context) {
  const { shop, row, base, applied, reason, user } = context;
  return {
    appearance: storedAppearance(shop.appearance) ?? {},
    palette: shop.themePalette ?? "default",
    palettes: paletteSummary(base),
    defaults: appearanceDefaults(base),
    fields: APPEARANCE_FIELDS.map((field) => field.key),
    theme: row ? { id: row.id, name: applied ? base.meta?.name || row.id : row.id, applied, reason } : null,
    canEdit: shop.ownerId === user.id,
  };
}

export async function GET(request, { params }) {
  const context = await lookContext(params);
  if (context.error) return context.error;
  return ok(describe(context), { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);
  const context = await lookContext(params, { owner: true });
  if (context.error) return context.error;

  const limit = await rateLimit(`shop-look:${context.user.id}`, 60, 60);
  if (!limit.ok) return tooMany(limit.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }
  if (body?.appearance === undefined) return fail("Nothing to update");
  const result = sanitizeAppearance(body.appearance);
  if (!result.ok) {
    return Response.json({ error: true, message: "Some look settings are not supported", errors: result.errors }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const data = { appearance: result.appearance ?? Prisma.DbNull };
  if (body.palette !== undefined) {
    if (body.palette !== null && typeof body.palette !== "string") return fail("Unknown palette");
    const palette = paletteId(context.base, body.palette);
    if (body.palette && body.palette !== "default" && !palette) return fail("Unknown palette", 404);
    if (palette && !context.applied) return fail("This theme is not active on your plan", 403);
    data.themePalette = palette;
  }

  const shop = await prisma.shop.update({ where: { id: context.shop.id }, data, select: { themePalette: true, appearance: true } });
  return ok({ appearance: storedAppearance(shop.appearance) ?? {}, palette: shop.themePalette ?? "default" }, { headers: { "Cache-Control": "no-store" } });
}
