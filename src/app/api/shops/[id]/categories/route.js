import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, ok, fail } from "@/lib/api";
import { forgetStoreSeo } from "@/lib/store-seo-server";
import { planDenied } from "@/lib/entitlements";
import { serverDenial, serverLock } from "@/lib/server-limit";
import { ROLE_DENIED, shopForCapability } from "@/lib/shop-roles";

const MAX_MODES = 30;

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  // Reading the modes stays open to the whole team: product and order pages show mode names. Changes need catalog.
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

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 40) return fail("Give the mode a name (max 40 chars)");

  const internalIp = typeof body?.internalIp === "string" ? body.internalIp.trim() : "";
  if (internalIp.length > 100) return fail("Internal address is too long");

  const icon = typeof body?.icon === "string" ? body.icon.trim() || null : null;
  const created = await prisma.$transaction(async (tx) => {
    if (internalIp) {
      await serverLock(tx, id);
      const denial = await serverDenial(tx, id, internalIp);
      if (denial) return { denial };
    }
    const count = await tx.category.count({ where: { shopId: id } });
    if (count >= MAX_MODES) return { full: true };
    return tx.category.create({
      data: { shopId: id, name, icon, internalIp: internalIp || null, position: count },
      select: { id: true, name: true, icon: true, internalIp: true, position: true },
    });
  });
  if (created.denial) return planDenied(created.denial);
  if (created.full) return fail("You have reached the mode limit");

  forgetStoreSeo(id);
  return ok({ category: { ...created, products: 0 } }, { status: 201 });
}
