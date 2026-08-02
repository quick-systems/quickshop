import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, ok, fail } from "@/lib/api";

/** Lists a shop's server-mode categories. */
export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  if (!(await requireShop(id, user.id))) return fail("Unknown shop", 404);

  const categories = await prisma.category.findMany({
    where: { shopId: id },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, icon: true, internalIp: true, position: true, _count: { select: { products: true } } },
  });

  return ok({
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      internalIp: c.internalIp,
      position: c.position,
      products: c._count.products,
    })),
  });
}

/** Creates a server-mode category. Body: { name, icon?, internalIp? }. */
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
  if (!name || name.length > 40) return fail("Give the mode a name (max 40 chars)");

  const internalIp = typeof body?.internalIp === "string" ? body.internalIp.trim() : "";
  if (internalIp.length > 100) return fail("Internal address is too long");

  const count = await prisma.category.count({ where: { shopId: id } });
  if (count >= 30) return fail("You have reached the mode limit");

  const created = await prisma.category.create({
    data: {
      shopId: id,
      name,
      icon: typeof body?.icon === "string" ? body.icon.trim() || null : null,
      internalIp: internalIp || null,
      position: count,
    },
    select: { id: true, name: true, icon: true, internalIp: true, position: true },
  });

  return ok({ category: { ...created, products: 0 } }, { status: 201 });
}
