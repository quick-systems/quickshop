import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopScopedWhere } from "@/lib/shop-access";
import { releaseShopUpload } from "@/lib/uploads";

export async function PATCH(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const category = await prisma.category.findFirst({
    where: { id, ...shopScopedWhere(user.id) },
    select: { id: true, shopId: true, icon: true },
  });
  if (!category) return fail("Unknown category", 404);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const data = {};
  if (typeof body?.name === "string") {
    const name = body.name.trim();
    if (!name || name.length > 40) return fail("Give the mode a name (max 40 chars)");
    data.name = name;
  }
  if ("icon" in (body || {})) {
    data.icon = typeof body.icon === "string" ? body.icon.trim() || null : null;
  }
  if ("internalIp" in (body || {})) {
    const ip = typeof body.internalIp === "string" ? body.internalIp.trim() : "";
    if (ip.length > 100) return fail("Internal address is too long");
    data.internalIp = ip || null;
  }

  if (Object.keys(data).length === 0) return fail("Nothing to update");

  const updated = await prisma.category.update({
    where: { id },
    data,
    select: { id: true, name: true, icon: true, internalIp: true, position: true, _count: { select: { products: true } } },
  });
  if (category.icon && category.icon !== updated.icon) await releaseShopUpload(category.icon, category.shopId);

  return ok({ category: { id: updated.id, name: updated.name, icon: updated.icon, internalIp: updated.internalIp, position: updated.position, products: updated._count.products } });
}

export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const category = await prisma.category.findFirst({
    where: { id, ...shopScopedWhere(user.id) },
    select: { id: true, shopId: true, icon: true },
  });
  if (!category) return fail("Unknown category", 404);

  await prisma.category.delete({ where: { id } });
  if (category.icon) await releaseShopUpload(category.icon, category.shopId);
  return ok({ deleted: true });
}
