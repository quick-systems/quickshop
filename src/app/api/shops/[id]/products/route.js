import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, ok, fail } from "@/lib/api";
import { checkProductAction, checkProductIcon, checkProductName, checkProductPrice } from "@/lib/product-input";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const shop = await requireShop(id, user.id);
  if (!shop) return fail("Unknown shop", 404);

  const products = await prisma.product.findMany({
    where: { shopId: id },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, icon: true, action: true, price: true, categoryId: true },
  });

  return ok({
    products: products.map((product) => ({
      ...product,
      price: Number(product.price),
      currency: shop.currency,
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

  const limit = await rateLimit(`product-write:${user.id}`, 120, 600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const name = checkProductName(body?.name);
  if (name.error) return fail(name.error);
  const price = checkProductPrice(body?.price);
  if (price.error) return fail(price.error);
  const icon = checkProductIcon(body?.icon);
  if (icon.error) return fail(icon.error);
  const action = checkProductAction(body?.action);
  if (action.error) return fail(action.error);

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
    },
    select: { id: true, name: true, icon: true, action: true, price: true, categoryId: true },
  });

  return ok({ product: { ...product, price: Number(product.price) } }, { status: 201 });
}
