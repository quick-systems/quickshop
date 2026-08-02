import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, ok, fail } from "@/lib/api";

/** Replaces products/get_all.php. */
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

/** Replaces products/add.php. */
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

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name) return fail("Give the product a name");

  const price = Number(body?.price);
  if (!Number.isFinite(price) || price <= 0) return fail("Enter a price above zero");

  // Category must belong to this shop, if given.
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
      name,
      icon: body?.icon?.trim() || null,
      action: body?.action?.trim() || null,
      price,
      categoryId,
    },
    select: { id: true, name: true, icon: true, action: true, price: true, categoryId: true },
  });

  return ok({ product: { ...product, price: Number(product.price) } }, { status: 201 });
}
