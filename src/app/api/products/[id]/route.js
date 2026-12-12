import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { checkProductAction, checkProductIcon, checkProductName, checkProductPrice } from "@/lib/product-input";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { shopScopedWhere } from "@/lib/shop-access";
import { releaseShopUpload } from "@/lib/uploads";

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
      shop: { select: { currency: true, name: true } },
    },
  });
}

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
      shopName: product.shop.name,
    },
  });
}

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

  const limit = await rateLimit(`product-write:${user.id}`, 120, 600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const data = {};
  if (body?.name !== undefined) {
    const name = checkProductName(body.name);
    if (name.error) return fail(name.error);
    data.name = name.value;
  }
  if (body?.icon !== undefined) {
    const icon = checkProductIcon(body.icon);
    if (icon.error) return fail(icon.error);
    data.icon = icon.value;
  }
  if (body?.action !== undefined) {
    const action = checkProductAction(body.action);
    if (action.error) return fail(action.error);
    data.action = action.value;
  }
  if (body?.categoryId !== undefined) {
    if (!body.categoryId) {
      data.categoryId = null;
    } else if (typeof body.categoryId !== "string") {
      return fail("Unknown category", 404);
    } else {
      const cat = await prisma.category.findFirst({
        where: { id: body.categoryId, shopId: owned.shopId },
        select: { id: true },
      });
      data.categoryId = cat ? cat.id : null;
    }
  }
  if (body?.price !== undefined) {
    const price = checkProductPrice(body.price);
    if (price.error) return fail(price.error);
    data.price = price.value;
  }

  if (Object.keys(data).length === 0) return fail("Nothing to update");

  const product = await prisma.product.update({
    where: { id },
    data,
    select: { id: true, name: true, icon: true, action: true, price: true },
  });
  if (owned.icon && owned.icon !== product.icon) await releaseShopUpload(owned.icon, owned.shopId);

  return ok({ product: { ...product, price: Number(product.price) } });
}

export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const product = await ownedProduct(id, user.id);
  if (!product) return fail("Unknown product", 404);

  await prisma.product.delete({ where: { id } });
  if (product.icon) await releaseShopUpload(product.icon, product.shopId);
  return ok({ deleted: true });
}
