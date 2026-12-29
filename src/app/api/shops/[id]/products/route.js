import { requireUser, ok, fail } from "@/lib/api";
import { PLAN_FIELDS, planLimit, planOf } from "@/lib/plans";
import { activeProductCount, featureCheck, planDenied } from "@/lib/entitlements";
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
import { BundleError, catalogShop, checkBundle, checkProductExtras, guardBundle, paidDenial, withVisibleRoom } from "@/lib/product-save";
import { shopForCapability } from "@/lib/shop-roles";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { forgetStoreSeo } from "@/lib/store-seo-server";

const PRODUCT_FIELDS = {
  id: true,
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
};

function productJson(product, currency) {
  return {
    ...product,
    price: Number(product.price),
    compareAtPrice: product.compareAtPrice == null ? null : Number(product.compareAtPrice),
    config: product.config ?? null,
    stock: product.stock ?? null,
    ...(currency ? { currency } : {}),
  };
}

/** A product for a role that cannot edit the catalog: everything but the console commands it runs. */
function withoutCommands(product) {
  const variants = product.config?.variants;
  const config = Array.isArray(variants)
    ? { ...product.config, variants: variants.map((variant) => ({ ...variant, commands: undefined })) }
    : product.config;
  return { ...product, action: null, config };
}

const SHOP_FIELDS = { id: true, name: true, currency: true, owner: { select: { ...PLAN_FIELDS } } };

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  // Every team member can see the catalog; changing it takes the catalog capability (canEdit).
  const access = await shopForCapability(id, user.id, "catalog", SHOP_FIELDS);
  if (!access.shop) return fail("Unknown shop", 404);
  const { shop } = access;

  const [products, visible] = await Promise.all([
    prisma.product.findMany({ where: { shopId: id }, orderBy: { createdAt: "asc" }, select: PRODUCT_FIELDS }),
    activeProductCount(id),
  ]);
  const plan = planOf(shop.owner);

  return ok({
    products: products.map((product) => productJson(access.denied ? withoutCommands(product) : product, shop.currency)),
    canEdit: !access.denied,
    plan: {
      id: plan,
      features: {
        advancedProducts: !featureCheck(shop.owner, "advancedProducts"),
        scheduledPromotions: !featureCheck(shop.owner, "scheduledPromotions"),
      },
      visibleProducts: { used: visible, max: planLimit(plan, "activeProductsPerShop") },
    },
  });
}

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await catalogShop(id, user.id, SHOP_FIELDS);
  if (!access.shop) return fail(access.message, access.status);
  const { shop } = access;

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const limit = await rateLimit(`product-write:${user.id}`, 120, 600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const name = checkProductName(body?.name);
  if (name.error) return fail(name.error);
  const price = checkProductPrice(body?.price, shop?.currency);
  if (price.error) return fail(price.error);
  const icon = checkProductIcon(body?.icon);
  if (icon.error) return fail(icon.error);
  const action = checkProductAction(body?.action);
  if (action.error) return fail(action.error);
  const description = checkProductDescription(body?.description);
  if (description.error) return fail(description.error);
  const compareAtPrice = checkCompareAtPrice(body?.compareAtPrice, price.value, shop?.currency);
  if (compareAtPrice.error) return fail(compareAtPrice.error);
  const hidden = body?.hidden === undefined ? { value: false } : checkProductHidden(body.hidden);
  if (hidden.error) return fail(hidden.error);
  const maxPerOrder = checkMaxPerOrder(body?.maxPerOrder);
  if (maxPerOrder.error) return fail(maxPerOrder.error);
  const extras = checkProductExtras(body, { currency: shop.currency, price: price.value, maxPerOrder: maxPerOrder.value });
  if (extras.error) return fail(extras.error);

  const denial = paidDenial(shop.owner, {}, extras);
  if (denial) return planDenied(denial);
  const bundleError = await checkBundle(id, null, extras.config);
  if (bundleError) return fail(bundleError);

  let categoryId = null;
  if (typeof body?.categoryId === "string" && body.categoryId) {
    const cat = await prisma.category.findFirst({
      where: { id: body.categoryId, shopId: id },
      select: { id: true },
    });
    if (cat) categoryId = cat.id;
  }

  let saved;
  try {
    saved = await withVisibleRoom(id, shop.owner, hidden.value ? 0 : 1, async (tx) => {
      if (extras.config) await guardBundle(tx, id, null, extras.config);
      return tx.product.create({
        data: {
          shopId: id,
          name: name.value,
          icon: icon.value,
          action: action.value,
          price: price.value,
          categoryId,
          description: description.value,
          compareAtPrice: compareAtPrice.value,
          hidden: hidden.value,
          maxPerOrder: maxPerOrder.value,
          ...(extras.config ? { config: extras.config } : {}),
          ...(extras.stock != null ? { stock: extras.stock } : {}),
        },
        select: PRODUCT_FIELDS,
      });
    });
  } catch (error) {
    if (error instanceof BundleError) return fail(error.bundleMessage);
    throw error;
  }
  if (saved.denial) return planDenied(saved.denial);

  forgetStoreSeo(id);
  return ok({ product: productJson(saved.value) }, { status: 201 });
}
