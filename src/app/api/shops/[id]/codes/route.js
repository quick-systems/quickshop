import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { parseCodeFields, parseCodeName } from "@/lib/promo-code-form";
import { PROMO_CODE_SELECT, codeUsage, promoCodeView, ruleIdsBelong } from "@/lib/promo-codes";
import { RULE_MESSAGES, advancedRuleChanges } from "@/lib/promo-rules";
import { featureCheck, planDenied, shopOwner } from "@/lib/entitlements";
import { ROLE_DENIED, roleCan, shopForCapability, shopRole } from "@/lib/shop-roles";
import { priceRange } from "@/lib/currencies";

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  // Anyone on the team may look at the codes; changing them takes the catalog capability.
  const role = await shopRole(id, user.id);
  if (!role) return fail("Unknown shop", 404);

  const [shop, codes, products, categories] = await Promise.all([
    prisma.shop.findUnique({ where: { id }, select: { currency: true } }),
    prisma.promoCode.findMany({ where: { shopId: id }, orderBy: { createdAt: "asc" }, select: PROMO_CODE_SELECT }),
    // For the product and category pickers of the rules.
    prisma.product.findMany({ where: { shopId: id }, orderBy: { name: "asc" }, select: { id: true, name: true, categoryId: true } }),
    prisma.category.findMany({ where: { shopId: id }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true, name: true } }),
  ]);
  if (!shop) return fail("Unknown shop", 404);
  const usage = await codeUsage(id, codes.map((code) => code.id));

  return ok({
    codes: codes.map((code) => promoCodeView(code, usage.get(code.id))),
    currency: shop.currency,
    can_edit: roleCan(role, "catalog"),
    products: products.map((product) => ({ id: product.id, name: product.name, category_id: product.categoryId })),
    categories,
  });
}

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const { shop, denied } = await shopForCapability(id, user.id, "catalog", { id: true, currency: true });
  if (!shop) return fail("Unknown shop", 404);
  if (denied) return fail(ROLE_DENIED, 403);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const named = parseCodeName(body?.code);
  if (named.error) return fail(named.error);
  const { code } = named;

  const parsed = parseCodeFields(body, { prices: priceRange(shop.currency) });
  if (parsed.error) return fail(parsed.error);
  const { discountPercent, usageLimit, expiresAt, rules } = parsed.value;

  if (advancedRuleChanges(null, rules).length) {
    const denial = featureCheck(await shopOwner(id), "advancedCoupons");
    if (denial) return planDenied(denial);
  }
  if (!(await ruleIdsBelong(id, rules))) return fail(RULE_MESSAGES.ids);

  const existing = await prisma.promoCode.findFirst({ where: { shopId: id, code }, select: { id: true } });
  if (existing) return fail("That code already exists in this shop", 409);

  let created;
  try {
    created = await prisma.promoCode.create({
      data: { shopId: id, code, discountPercent, usageLimit, expiresAt, ...(rules ? { rules } : {}) },
      select: PROMO_CODE_SELECT,
    });
  } catch (e) {
    // Two saves of the same name at once: the unique (shopId, code) index stops the second.
    if (e?.code === "P2002") return fail("That code already exists in this shop", 409);
    throw e;
  }

  return ok({ code: promoCodeView(created) }, { status: 201 });
}
