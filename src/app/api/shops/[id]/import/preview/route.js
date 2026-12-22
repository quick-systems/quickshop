import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { catalogShop } from "@/lib/product-save";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { ImportError, checkImportRequest, fetchCatalog, planImport } from "@/lib/catalog-import";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  // Imports add products, so they take the catalog capability like any product change.
  const access = await catalogShop(id, user.id, { id: true, currency: true });
  if (!access.shop) return fail(access.message, access.status);
  const { shop } = access;

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }
  const input = checkImportRequest(body);
  if (input.error) return fail(input.error);

  const limit = await rateLimit(`catalog-preview:${user.id}`, 20, 600, { failClosed: true });
  if (!limit.ok) return tooMany(limit.retryAfter);

  let catalog;
  try {
    catalog = await fetchCatalog(input.source, input.key);
  } catch (e) {
    if (e instanceof ImportError) return fail(e.message, e.status);
    console.error(`catalog preview from ${input.source} failed`);
    return fail("The import could not start. Try again in a minute.", 502);
  }

  const [products, categories] = await Promise.all([
    prisma.product.findMany({ where: { shopId: shop.id }, select: { name: true } }),
    prisma.category.findMany({ where: { shopId: shop.id }, select: { id: true, name: true } }),
  ]);
  const plan = planImport(catalog, {
    shopCurrency: shop.currency,
    existingProducts: products.map((product) => product.name),
    existingCategories: categories,
  });
  return ok({ preview: plan });
}
