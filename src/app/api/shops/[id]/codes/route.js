import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, ok, fail } from "@/lib/api";
import { parseNewCode } from "@/lib/promo-code-form";

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  if (!(await requireShop(id, user.id))) return fail("Unknown shop", 404);

  const codes = await prisma.promoCode.findMany({
    where: { shopId: id },
    orderBy: { createdAt: "asc" },
    select: { id: true, code: true, discountPercent: true, usageLimit: true, usedCount: true, expiresAt: true },
  });

  return ok({
    codes: codes.map((code) => ({
      id: code.id,
      value: code.code,
      discount: code.discountPercent,
      usage_limit: code.usageLimit,
      used_count: code.usedCount,
      expires_at: code.expiresAt,
    })),
  });
}

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  if (!(await requireShop(id, user.id))) return fail("Unknown shop", 404);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const parsed = parseNewCode(body);
  if (parsed.error) return fail(parsed.error);
  const { code, discount, usageLimit } = parsed;

  const existing = await prisma.promoCode.findFirst({ where: { shopId: id, code }, select: { id: true } });
  if (existing) return fail("That code already exists in this shop", 409);

  const created = await prisma.promoCode.create({
    data: {
      shopId: id,
      code,
      discountPercent: discount,
      usageLimit,
    },
    select: { id: true, code: true, discountPercent: true, usageLimit: true, usedCount: true, expiresAt: true },
  });

  return ok({ code: created }, { status: 201 });
}
