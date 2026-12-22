import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { planDenied } from "@/lib/entitlements";
import { PLAN_FIELDS } from "@/lib/plans";
import { BundleError, catalogShop, guardBundleParts, withVisibleRoom } from "@/lib/product-save";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { releaseShopUpload } from "@/lib/uploads";
import { forgetStoreSeo } from "@/lib/store-seo-server";

const ACTIONS = new Set(["show", "hide", "delete", "category"]);
const MAX_IDS = 500;

/**
 * One change for several products of a store: show, hide, delete, or move to a server mode (categoryId, or null
 * for none). Showing goes through the visible-product limit as a whole: all of them fit, or none is shown.
 */
export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await catalogShop(id, user.id, { id: true, owner: { select: { ...PLAN_FIELDS } } });
  if (!access.shop) return fail(access.message, access.status);
  const { shop } = access;

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }
  const action = typeof body?.action === "string" ? body.action : "";
  if (!ACTIONS.has(action)) return fail("Choose what to do with the products");
  const ids = Array.isArray(body?.ids) ? [...new Set(body.ids.filter((value) => typeof value === "string" && value.length <= 64))] : [];
  if (!ids.length) return fail("Select at least one product");
  if (ids.length > MAX_IDS) return fail("Select fewer products at a time");

  const limit = await rateLimit(`product-write:${user.id}`, 120, 600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const products = await prisma.product.findMany({ where: { id: { in: ids }, shopId: id }, select: { id: true, hidden: true, icon: true } });
  if (!products.length) return fail("Unknown product", 404);
  const found = products.map((product) => product.id);

  if (action === "delete") {
    try {
      await prisma.$transaction(async (tx) => {
        await guardBundleParts(tx, id, found);
        await tx.product.deleteMany({ where: { id: { in: found }, shopId: id } });
      });
    } catch (error) {
      if (error instanceof BundleError) return Response.json({ error: true, message: error.bundleMessage, product: error.vars?.product, bundle: error.vars?.bundle }, { status: 409 });
      throw error;
    }
    for (const product of products) {
      if (product.icon) await releaseShopUpload(product.icon, id);
    }
    forgetStoreSeo(id);
    return ok({ action, count: found.length, ids: found });
  }

  if (action === "category") {
    let categoryId = null;
    if (body?.categoryId) {
      if (typeof body.categoryId !== "string") return fail("Unknown category", 404);
      const category = await prisma.category.findFirst({ where: { id: body.categoryId, shopId: id }, select: { id: true } });
      if (!category) return fail("Unknown category", 404);
      categoryId = category.id;
    }
    const updated = await prisma.product.updateMany({ where: { id: { in: found }, shopId: id }, data: { categoryId } });
    forgetStoreSeo(id);
    return ok({ action, count: updated.count, ids: found, categoryId });
  }

  const hidden = action === "hide";
  const adding = hidden ? 0 : (tx) => tx.product.count({ where: { id: { in: found }, shopId: id, hidden: true } });
  const saved = await withVisibleRoom(id, shop.owner, adding, (tx) =>
    tx.product.updateMany({ where: { id: { in: found }, shopId: id }, data: { hidden } })
  );
  if (saved.denial) return planDenied(saved.denial);
  forgetStoreSeo(id);
  return ok({ action, count: saved.value.count, ids: found });
}
