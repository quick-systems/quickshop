import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requireUser, ok, fail } from "@/lib/api";
import { parseCodeFields } from "@/lib/promo-code-form";
import { PROMO_CODE_SELECT, promoCodeView, ruleIdsBelong } from "@/lib/promo-codes";
import { RULE_MESSAGES, advancedRuleChanges } from "@/lib/promo-rules";
import { featureCheck, planDenied, shopOwner } from "@/lib/entitlements";
import { ROLE_DENIED, shopForCapability } from "@/lib/shop-roles";
import { priceRange } from "@/lib/currencies";

/** The code and its store when the caller may change the catalog there; an error response otherwise. */
async function editableCode(id, userId) {
  const code = await prisma.promoCode.findUnique({ where: { id }, select: { ...PROMO_CODE_SELECT, shopId: true } });
  if (!code) return { error: fail("Unknown code", 404) };
  const { shop, denied } = await shopForCapability(code.shopId, userId, "catalog", { id: true, currency: true });
  if (!shop) return { error: fail("Unknown code", 404) };
  if (denied) return { error: fail(ROLE_DENIED, 403) };
  return { code, shop };
}

export async function PATCH(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const found = await editableCode(id, user.id);
  if (found.error) return found.error;
  const { code: current, shop } = found;

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const parsed = parseCodeFields(body, { prices: priceRange(shop.currency), current });
  if (parsed.error) return fail(parsed.error);
  if (!parsed.changed) return fail("Nothing to update");
  const { discountPercent, usageLimit, expiresAt, rules } = parsed.value;

  // Rules added or changed need the plan; removing them, or saving them unchanged, never does, so a store that
  // lost the plan keeps its codes working and can still clean them up.
  if (advancedRuleChanges(current.rules, rules).length) {
    const denial = featureCheck(await shopOwner(shop.id), "advancedCoupons");
    if (denial) return planDenied(denial);
  }
  if (!(await ruleIdsBelong(shop.id, rules, current.rules))) return fail(RULE_MESSAGES.ids);

  // Only what the save changes is written, so two people editing different fields do not undo each other.
  const data = {};
  if (discountPercent !== current.discountPercent) data.discountPercent = discountPercent;
  if (body.usageLimit !== undefined) data.usageLimit = usageLimit;
  if (body.expiresAt !== undefined) data.expiresAt = expiresAt;
  if (JSON.stringify(rules) !== JSON.stringify(current.rules ?? null)) data.rules = rules ?? Prisma.DbNull;

  const code = await prisma.promoCode.update({
    where: { id },
    data,
    select: PROMO_CODE_SELECT,
  });

  return ok({ code: promoCodeView(code) });
}

export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const found = await editableCode(id, user.id);
  if (found.error) return found.error;

  await prisma.promoCode.delete({ where: { id } });
  return ok({ deleted: true });
}
