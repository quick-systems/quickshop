import { unstable_cache } from "next/cache";

import { USD_RATES, VOLUME_CURRENCY, usage } from "@/content/stats";
import { prisma } from "@/lib/prisma";

const SYMBOLS = { USD: "$", EUR: "€", GBP: "£" };

const PAID = { paymentIntentId: { not: null }, price: { gt: 0 } };

async function liveCounts() {
  const [stores, buyers, volume] = await Promise.all([
    prisma.shop.count({ where: { owner: { deletedAt: null } } }),
    prisma.$queryRaw`SELECT COUNT(DISTINCT lower("customerEmail"))::int AS n FROM quicksystems.orders WHERE "paymentIntentId" IS NOT NULL AND price > 0 AND "customerEmail" IS NOT NULL`,
    prisma.order.groupBy({ by: ["currency"], where: { ...PAID, refundedAt: null }, _sum: { price: true } }),
  ]);
  const total = volume.reduce((sum, row) => sum + Number(row._sum.price ?? 0) * (USD_RATES[row.currency] ?? 0), 0);
  return { stores, buyers: Number(buyers?.[0]?.n ?? 0), volume: Math.floor(total) };
}

const cachedCounts = unstable_cache(
  async () => {
    try {
      return await liveCounts();
    } catch (error) {
      console.error("homepage stats could not be read:", error?.code ?? error?.message ?? error);
      return null;
    }
  },
  ["homepage-stats-v2"],
  { revalidate: 3600 },
);

export function formatCount(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  if (n >= 1000000) return { value: Math.floor(n / 100000) / 10, decimals: 1, suffix: "M+" };
  if (n >= 10000) return { value: Math.floor(n / 1000), decimals: 0, suffix: "k+" };
  return { value: n, decimals: 0, suffix: "+" };
}

export function formatVolume(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  if (n >= 1000000) return { value: Math.floor(n / 100000) / 10, decimals: 1, suffix: "M+" };
  if (n < 1000) return { value: n, decimals: 0, suffix: "+" };
  return { value: Math.floor(n / 1000), decimals: 0, suffix: "k+" };
}

export function usageStats(counts) {
  const live = counts ?? {};
  const items = [];
  for (const key of ["stores", "buyers", "volume"]) {
    const entry = usage[key];
    if (!entry || typeof entry.offset !== "number") continue;
    const total = entry.offset + (Number(live[key]) || 0);
    const shown = key === "volume" ? formatVolume(total) : formatCount(total);
    items.push({ key, label: entry.label, prefix: key === "volume" ? SYMBOLS[VOLUME_CURRENCY] ?? "" : "", ...shown });
  }
  return items;
}

export async function homepageUsage() {
  let counts = null;
  try {
    counts = await cachedCounts();
  } catch {
    counts = null;
  }
  return usageStats(counts);
}
