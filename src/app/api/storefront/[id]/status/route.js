import { prisma } from "@/lib/prisma";
import { fetchPlayerCount } from "@/lib/mcstatus";
import { rateLimit, tooMany, getClientKey } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  const { id } = await params;

  const rl = await rateLimit(`status:${getClientKey(request)}`, 40, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);

  const shop = await prisma.shop.findUnique({
    where: { id },
    select: { networkIp: true, onboardingCompleted: true },
  });

  if (!shop || !shop.onboardingCompleted || !shop.networkIp) {
    return Response.json({ online: null, address: null });
  }

  const players = await fetchPlayerCount(shop.networkIp);
  return Response.json({
    online: players?.online ?? null,
    max: players?.max ?? null,
    address: shop.networkIp,
  });
}
