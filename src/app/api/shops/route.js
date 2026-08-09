import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { isCurrency } from "@/lib/currencies";
import { shopAccessWhere } from "@/lib/shop-access";

const MAX_SHOPS_BASIC = 10;

/** Replaces shops/get_all.php. Lists shops owned plus shops joined as a member. */
export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const shops = await prisma.shop.findMany({
    where: shopAccessWhere(user.id),
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      logo: true,
      theme: true,
      currency: true,
      game: true,
      ownerId: true,
    },
  });

  return ok({
    // `owned` distinguishes the two without leaking the owner's id to a member:
    // the dashboard counts owned shops against the plan limit and labels the
    // rest as shared, and nothing else needs to know whose they are.
    shops: shops.map(({ ownerId, ...shop }) => ({ ...shop, owned: ownerId === user.id })),
  });
}

/** Replaces shops/add.php. */
export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name) return fail("Give the shop a name");

  // The plan limit is enforced here rather than in the UI, where it could be
  // bypassed by calling the API directly.
  if (user.accountType !== "PRO") {
    const owned = await prisma.shop.count({ where: { ownerId: user.id } });
    if (owned >= MAX_SHOPS_BASIC) {
      return fail(`Free accounts can have up to ${MAX_SHOPS_BASIC} shops`, 403);
    }
  }

  const currency = isCurrency(body?.currency) ? String(body.currency).toUpperCase() : "PLN";

  const shop = await prisma.shop.create({
    data: { ownerId: user.id, name, currency, game: "MINECRAFT" },
    select: { id: true, name: true, currency: true },
  });

  return ok({ shop, shop_id: shop.id }, { status: 201 });
}
