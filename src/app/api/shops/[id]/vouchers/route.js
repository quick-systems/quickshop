import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { ROLE_DENIED, shopForCapability } from "@/lib/shop-roles";

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await shopForCapability(id, user.id, "catalog", { id: true });
  if (!access.shop) return fail("Unknown shop", 404);
  if (access.denied) return fail(ROLE_DENIED, 403);

  const vouchers = await prisma.voucher.findMany({
    where: { shopId: id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      code: true,
      name: true,
      redeemedAt: true,
      redeemedByNick: true,
      product: { select: { id: true, name: true } },
    },
  });

  return ok({
    vouchers: vouchers.map((v) => ({
      id: v.id,
      code: v.code,
      name: v.name,
      product: v.product?.name ?? "deleted product",
      redeemed: Boolean(v.redeemedAt),
      redeemed_by: v.redeemedByNick,
    })),
  });
}

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await shopForCapability(id, user.id, "catalog", { id: true });
  if (!access.shop) return fail("Unknown shop", 404);
  if (access.denied) return fail(ROLE_DENIED, 403);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const productId = typeof body?.productId === "string" ? body.productId : "";
  if (!productId) return fail("Pick a product");

  const product = await prisma.product.findFirst({
    where: { id: productId, shopId: id },
    select: { id: true },
  });
  if (!product) return fail("Unknown product", 404);

  let quantity = Math.round(Number(body?.quantity) || 1);
  if (!Number.isFinite(quantity) || quantity < 1) quantity = 1;
  if (quantity > 50) quantity = 50;

  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 60) || null : null;

  const rows = Array.from({ length: quantity }, () => ({
    shopId: id,
    productId,
    name,
    code: `VCH-${randomBytes(6).toString("hex").toUpperCase()}`,
  }));

  await prisma.voucher.createMany({ data: rows });

  return ok({ created: quantity, codes: rows.map((r) => r.code) }, { status: 201 });
}
