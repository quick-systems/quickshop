import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopScopedWhere } from "@/lib/shop-access";

/** Edits a promo code's discount and usage limit. */
export async function PATCH(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const existing = await prisma.promoCode.findFirst({
    where: { id, ...shopScopedWhere(user.id) },
    select: { id: true },
  });
  if (!existing) return fail("Unknown code", 404);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const data = {};

  if (body?.discount !== undefined) {
    const discount = Number(body.discount);
    if (!Number.isInteger(discount) || discount < 1 || discount > 100) {
      return fail("Discount must be between 1 and 100");
    }
    data.discountPercent = discount;
  }

  if (body?.usageLimit !== undefined) {
    if (body.usageLimit === null || body.usageLimit === "") {
      data.usageLimit = null;
    } else {
      const limit = Number(body.usageLimit);
      if (!Number.isInteger(limit) || limit < 1) return fail("Usage limit must be a positive number");
      data.usageLimit = limit;
    }
  }

  if (Object.keys(data).length === 0) return fail("Nothing to update");

  const code = await prisma.promoCode.update({
    where: { id },
    data,
    select: { id: true, code: true, discountPercent: true, usageLimit: true, usedCount: true },
  });

  return ok({
    code: {
      id: code.id,
      value: code.code,
      discount: code.discountPercent,
      usage_limit: code.usageLimit,
      used_count: code.usedCount,
    },
  });
}

/** Deletes a promo code, once the caller is confirmed to own its shop. */
export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const code = await prisma.promoCode.findFirst({
    where: { id, ...shopScopedWhere(user.id) },
    select: { id: true },
  });
  if (!code) return fail("Unknown code", 404);

  await prisma.promoCode.delete({ where: { id } });
  return ok({ deleted: true });
}
