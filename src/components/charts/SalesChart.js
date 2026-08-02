"use client";

import { formatMoney } from "@/lib/currencies";

/**
 * Lightweight sales-over-time bar chart - pure SVG, no chart library. Each bar
 * is one day; hover shows the exact figure. `series` is [{ day, total, count }].
 */
export default function SalesChart({ series = [], currency = "PLN" }) {
  if (series.length === 0) return null;

  const max = Math.max(1, ...series.map((p) => p.total));
  const W = 640;
  const H = 150;
  const pad = 8;
  const n = series.length;
  const bw = (W - pad * 2) / n;
  const hasSales = series.some((p) => p.total > 0);

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-40 w-full">
        <defs>
          <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a855f7" />
            <stop offset="1" stopColor="#611aa8" />
          </linearGradient>
        </defs>
        {series.map((p, i) => {
          const h = p.total > 0 ? Math.max(2, (p.total / max) * (H - pad * 2)) : 0;
          const x = pad + i * bw;
          const y = H - pad - h;
          return (
            <rect
              key={p.day}
              x={x + bw * 0.16}
              y={y}
              width={bw * 0.68}
              height={h}
              rx={1.5}
              fill="url(#salesGrad)"
            >
              <title>{`${p.day}: ${formatMoney(p.total, currency)} · ${p.count} order${p.count === 1 ? "" : "s"}`}</title>
            </rect>
          );
        })}
      </svg>
      {!hasSales && (
        <p className="mt-2 text-center text-xs font-medium text-white/30">No sales in this period yet.</p>
      )}
      <div className="mt-2 flex justify-between font-mono text-[10px] text-white/30">
        <span>{series[0]?.day.slice(5)}</span>
        <span>{series[series.length - 1]?.day.slice(5)}</span>
      </div>
    </div>
  );
}
