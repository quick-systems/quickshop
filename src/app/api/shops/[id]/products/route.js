import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, ok, fail } from "@/lib/api";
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
};

function productJson(product, currency) {
  return {
    ...product,
    price: Number(product.price),
    compareAtPrice: product.compareAtPrice == null ? null : Number(product.compareAtPrice),
    ...(currency ? { currency } : {}),
  };
}

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const shop = await requireShop(id, user.id);
  if (!shop) return fail("Unknown shop", 404);

  const products = await prisma.product.findMany({
    where: { shopId: id },
    orderBy: { createdAt: "asc" },
    select: PRODUCT_FIELDS,
  });

  return ok({ products: products.map((product) => productJson(product, shop.currency)) });
}

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const shop = await requireShop(id, user.id);
  if (!shop) return fail("Unknown shop", 404);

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

  let categoryId = null;
  if (typeof body?.categoryId === "string" && body.categoryId) {
    const cat = await prisma.category.findFirst({
      where: { id: body.categoryId, shopId: id },
      select: { id: true },
    });
    if (cat) categoryId = cat.id;
  }

  const product = await prisma.product.create({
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
    },
    select: PRODUCT_FIELDS,
  });

  forgetStoreSeo(id);
  return ok({ product: productJson(product) }, { status: 201 });
}
