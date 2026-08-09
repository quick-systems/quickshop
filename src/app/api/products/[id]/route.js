import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopScopedWhere } from "@/lib/shop-access";

/** Loads a product only when the caller manages the shop it belongs to. */
async function ownedProduct(id, userId) {
  return prisma.product.findFirst({
    where: { id, ...shopScopedWhere(userId) },
    select: {
      id: true,
      shopId: true,
      name: true,
      icon: true,
      action: true,
      price: true,
      categoryId: true,
      shop: { select: { currency: true } },
    },
  });
}

/** Replaces products/get.php. */
export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const product = await ownedProduct(id, user.id);
  if (!product) return fail("Unknown product", 404);

  return ok({
    product: {
      id: product.id,
      name: product.name,
      icon: product.icon,
      action: product.action,
      price: Number(product.price),
      categoryId: product.categoryId,
      currency: product.shop.currency,
    },
  });
}

/** Replaces products/update.php. */
export async function PATCH(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const owned = await ownedProduct(id, user.id);
  if (!owned) return fail("Unknown product", 404);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const data = {};
  if (typeof body?.name === "string") {
    const name = body.name.trim();
    if (!name) return fail("Give the product a name");
    data.name = name;
  }
  if (body?.icon !== undefined) data.icon = body.icon?.trim() || null;
  if (body?.action !== undefined) data.action = body.action?.trim() || null;
  if (body?.categoryId !== undefined) {
    if (!body.categoryId) {
      data.categoryId = null;
    } else {
      const cat = await prisma.category.findFirst({
        where: { id: body.categoryId, shopId: owned.shopId },
        select: { id: true },
      });
      data.categoryId = cat ? cat.id : null;
    }
  }
  if (body?.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price <= 0) return fail("Enter a price above zero");
    data.price = price;
  }

  if (Object.keys(data).length === 0) return fail("Nothing to update");

  const product = await prisma.product.update({
    where: { id },
    data,
    select: { id: true, name: true, icon: true, action: true, price: true },
  });

  return ok({ product: { ...product, price: Number(product.price) } });
}

/** Replaces products/delete.php. */
export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  if (!(await ownedProduct(id, user.id))) return fail("Unknown product", 404);

  await prisma.product.delete({ where: { id } });
  return ok({ deleted: true });
}
