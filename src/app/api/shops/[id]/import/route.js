import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { catalogShop } from "@/lib/product-save";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { forgetStoreSeo } from "@/lib/store-seo-server";
import { MAX_IMPORT_PACKAGES } from "@/lib/catalog-import-sources";
import {
  ImportError,
  checkImportRequest,
  copyCatalogImage,
  copyImages,
  discardImages,
  fetchCatalog,
  planImport,
  writeImport,
} from "@/lib/catalog-import";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const REF = /^[cp][A-Za-z0-9_-]{1,64}$/;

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
  const refs = Array.isArray(body?.packages) ? [...new Set(body.packages.filter((ref) => typeof ref === "string" && REF.test(ref)))] : [];
  if (!refs.length) return fail("Choose at least one package to import");
  if (refs.length > MAX_IMPORT_PACKAGES) return fail(`Import up to ${MAX_IMPORT_PACKAGES} packages at a time`);
  const withCategories = body?.categories !== false;

  const perShop = await rateLimit(`catalog-import:${shop.id}`, 6, 600, { failClosed: true });
  if (!perShop.ok) return tooMany(perShop.retryAfter);
  const perUser = await rateLimit(`catalog-import-user:${user.id}`, 10, 3600, { failClosed: true });
  if (!perUser.ok) return tooMany(perUser.retryAfter);

  let catalog;
  try {
    catalog = await fetchCatalog(input.source, input.key);
  } catch (e) {
    if (e instanceof ImportError) return fail(e.message, e.status);
    console.error(`catalog import from ${input.source} failed`);
    return fail("The import could not start. Try again in a minute.", 502);
  }

  const plan = planImport(catalog, { shopCurrency: shop.currency });
  const wanted = new Set(refs);
  const chosen = plan.packages.filter((item) => wanted.has(item.ref) && !item.blocked);
  const images = await copyImages(chosen, (url) => copyCatalogImage(url, { source: input.source, shopId: shop.id, userId: user.id }));

  try {
    const result = await writeImport(prisma, { shopId: shop.id, plan, refs, withCategories, images });
    forgetStoreSeo(shop.id);
    return ok({ result }, { status: 201 });
  } catch (e) {
    await discardImages(images, shop.id);
    console.error(`saving a catalog import for shop ${shop.id} failed:`, e?.code ?? e?.message ?? e);
    return fail("The products could not be saved. Nothing was imported. Try again.", 500);
  }
}
