import { msg } from "@/lib/msg";

export function periodChange(current, previous) {
  if (previous === null || previous === undefined) return null;
  const now = Number(current);
  const before = Number(previous);
  if (!Number.isFinite(now) || !Number.isFinite(before)) return null;
  if (before === 0 && now === 0) return { direction: "flat", percent: 0, label: msg("No change") };
  if (before === 0) return { direction: "up", percent: null, label: msg("New sales") };
  const percent = Math.round(((now - before) / before) * 100);
  if (percent === 0) return { direction: "flat", percent: 0, label: msg("No change") };
  return { direction: percent > 0 ? "up" : "down", percent, label: `${percent > 0 ? "+" : ""}${percent}%` };
}

export function rangeOptions(ranges, maxDays) {
  return (Array.isArray(ranges) ? ranges : []).map((days) => ({
    days,
    locked: Number.isFinite(Number(maxDays)) ? days > Number(maxDays) : false,
  }));
}

export function salesSummary(sales) {
  const series = Array.isArray(sales?.series) ? sales.series : [];
  const revenue = Number(sales?.totalRevenue ?? series.reduce((sum, point) => sum + (Number(point.total) || 0), 0));
  const orders = Number(sales?.totalOrders ?? series.reduce((sum, point) => sum + (Number(point.count) || 0), 0));
  return {
    revenue,
    orders,
    average: orders > 0 ? revenue / orders : 0,
    revenueChange: periodChange(revenue, sales?.previousRevenue ?? null),
    ordersChange: periodChange(orders, sales?.previousOrders ?? null),
    empty: orders === 0,
  };
}
