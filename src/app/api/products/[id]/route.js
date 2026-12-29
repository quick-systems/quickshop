import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { planDenied } from "@/lib/entitlements";
import { PLAN_FIELDS } from "@/lib/plans";
import {
  checkCompareAtPrice,
  checkMaxPerOrder,
  checkProductAction,
  checkProductDescription,
  checkProductHidden,
  checkProductIcon,
  checkProductName,
  checkProductPrice,
} from "@/lib/product-input";
import { CONFIG_MESSAGES, minPerOrder } from "@/lib/product-config";
import { BundleError, catalogShop, checkBundle, checkProductExtras, guardBundle, guardBundleParts, paidDenial, withVisibleRoom } from "@/lib/product-save";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { shopScopedWhere } from "@/lib/shop-access";
import { ROLE_DENIED, shopForCapability } from "@/lib/shop-roles";
import { releaseShopUpload } from "@/lib/uploads";
import { forgetStoreSeo } from "@/lib/store-seo-server";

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
      description: true,
      compareAtPrice: true,
      hidden: true,
      maxPerOrder: true,
      config: true,
      stock: true,
      shop: { select: { currency: true, name: true, owner: { select: { ...PLAN_FIELDS } } } },
    },
  });
}

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const product = await ownedProduct(id, user.id);
  if (!product) return fail("Unknown product", 404);
  // The product form reads this, console commands included, so it takes the capability that saving does.
  const access = await shopForCapability(product.shopId, user.id, "catalog", { id: true });
  if (!access.shop) return fail("Unknown product", 404);
  if (access.denied) return fail(ROLE_DENIED, 403);

  return ok({
    product: {
      id: product.id,
      name: product.name,
      icon: product.icon,
      action: product.action,
      price: Number(product.price),
      categoryId: product.categoryId,
      description: product.description,
      compareAtPrice: product.compareAtPrice == null ? null : Number(product.compareAtPrice),
      hidden: product.hidden,
      maxPerOrder: product.maxPerOrder,
      config: product.config ?? null,
      stock: product.stock ?? null,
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
  const access = await catalogShop(owned.shopId, user.id, { id: true });
  if (!access.shop) return fail(access.status === 403 ? access.message : "Unknown product", access.status);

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
    const price = checkProductPrice(body.price, owned.shop?.currency);
    if (price.error) return fail(price.error);
    data.price = price.value;
  }
  if (body?.description !== undefined) {
    const description = checkProductDescription(body.description);
    if (description.error) return fail(description.error);
    data.description = description.value;
  }
  const price = data.price ?? Number(owned.price);
  if (body?.compareAtPrice !== undefined) {
    const compareAtPrice = checkCompareAtPrice(body.compareAtPrice, price, owned.shop?.currency);
    if (compareAtPrice.error) return fail(compareAtPrice.error);
    data.compareAtPrice = compareAtPrice.value;
  } else if (data.price !== undefined && owned.compareAtPrice != null && Number(owned.compareAtPrice) <= data.price) {
    // A price raised to or past the old "was" price ends the sale instead of showing a fake one.
    data.compareAtPrice = null;
  }
  if (body?.hidden !== undefined) {
    const hidden = checkProductHidden(body.hidden);
    if (hidden.error) return fail(hidden.error);
    data.hidden = hidden.value;
  }
  if (body?.maxPerOrder !== undefined) {
    const maxPerOrder = checkMaxPerOrder(body.maxPerOrder);
    if (maxPerOrder.error) return fail(maxPerOrder.error);
    data.maxPerOrder = maxPerOrder.value;
  }

  const before = { config: owned.config ?? null, stock: owned.stock ?? null };
  const maxPerOrder = data.maxPerOrder !== undefined ? data.maxPerOrder : owned.maxPerOrder;
  const extras = checkProductExtras(body, { currency: owned.shop?.currency, price, maxPerOrder, productId: id, before });
  if (extras.error) return fail(extras.error);
  if (body?.config === undefined && maxPerOrder != null && minPerOrder(owned) > maxPerOrder) return fail(CONFIG_MESSAGES.minAboveMax);
  const denial = paidDenial(owned.shop?.owner, before, extras);
  if (denial) return planDenied(denial);
  if (body?.config !== undefined) {
    const bundleError = await checkBundle(owned.shopId, id, extras.config);
    if (bundleError) return fail(bundleError);
    data.config = extras.config ?? Prisma.DbNull;
  }
  // Stock is only written when the editor sends it, so a save never puts back units that sold meanwhile.
  if (body?.stock !== undefined) data.stock = extras.stock;

  if (Object.keys(data).length === 0) return fail("Nothing to update");

  const showing = owned.hidden && data.hidden === false ? 1 : 0;
  let saved;
  try {
    saved = await withVisibleRoom(owned.shopId, owned.shop?.owner, showing, async (tx) => {
      if (body?.config !== undefined && extras.config) await guardBundle(tx, owned.shopId, id, extras.config);
      return tx.product.update({
        where: { id },
        data,
        select: { id: true, name: true, icon: true, action: true, price: true, description: true, compareAtPrice: true, hidden: true, maxPerOrder: true, config: true, stock: true },
      });
    });
  } catch (error) {
    if (error instanceof BundleError) return fail(error.bundleMessage);
    throw error;
  }
  if (saved.denial) return planDenied(saved.denial);
  const product = saved.value;
  if (owned.icon && owned.icon !== product.icon) await releaseShopUpload(owned.icon, owned.shopId);
  forgetStoreSeo(owned.shopId);

  return ok({ product: { ...product, price: Number(product.price), compareAtPrice: product.compareAtPrice == null ? null : Number(product.compareAtPrice) } });
}

export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const product = await ownedProduct(id, user.id);
  if (!product) return fail("Unknown product", 404);
  const access = await catalogShop(product.shopId, user.id, { id: true });
  if (!access.shop) return fail(access.status === 403 ? access.message : "Unknown product", access.status);

  try {
    await prisma.$transaction(async (tx) => {
      await guardBundleParts(tx, product.shopId, [id]);
      await tx.product.delete({ where: { id } });
    });
  } catch (error) {
    if (error instanceof BundleError) return Response.json({ error: true, message: error.bundleMessage, product: error.vars?.product, bundle: error.vars?.bundle }, { status: 409 });
    throw error;
  }
  if (product.icon) await releaseShopUpload(product.icon, product.shopId);
  forgetStoreSeo(product.shopId);
  return ok({ deleted: true });
}
