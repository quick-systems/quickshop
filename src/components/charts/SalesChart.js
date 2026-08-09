"use client";

import { useMemo, useRef, useState } from "react";

import { CURRENCIES, formatMoney } from "@/lib/currencies";

/**
 * Sales over time: revenue as a line, orders as bars behind it.
 *
 * Two series rather than one, because revenue alone cannot tell a good day from
 * a busy one - three hundred from one whale and three hundred from thirty
 * players are the same bar and very different shops. The bars carry their own
 * scale, labelled on the right, so the two are never read as the same quantity.
 *
 * Hand-rolled SVG rather than a chart library: this needs a crosshair, a
 * floating tooltip and an average line, and all three are less code here than
 * the wiring to make a library render them the way the dashboard looks.
 */

const W = 720;
const H = 240;
const PAD = { top: 18, right: 44, bottom: 26, left: 56 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

export default function SalesChart({ series = [], currency = "PLN" }) {
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null);

  const model = useMemo(() => build(series), [series]);
  if (!model) return null;

  const { points, revenueMax, ordersMax, totals, hasSales, hasRevenue } = model;

  const symbol = CURRENCIES.find((c) => c.code === currency)?.symbol ?? currency;

  /** Nearest day to the pointer, in plot coordinates. */
  const onMove = (event) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || points.length === 0) return;

    const ratio = (event.clientX - rect.left) / rect.width;
    const x = ratio * W - PAD.left;
    const step = points.length > 1 ? PLOT_W / (points.length - 1) : PLOT_W;
    const index = Math.max(0, Math.min(points.length - 1, Math.round(x / step)));
    setHover(index);
  };

  const active = hover != null ? points[hover] : null;

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center gap-4">
        <Legend swatch={<span className="h-0.5 w-4 rounded bg-purple-500" />} label="Revenue" />
        <Legend swatch={<span className="h-3 w-2 rounded-sm bg-white/15" />} label="Orders" />
        {hasRevenue && (
          <span className="ml-auto font-mono text-[10px] text-white/25">
            avg {formatMoney(totals.average, currency)} / day
          </span>
        )}
      </div>

      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full touch-none select-none"
          style={{ height: "auto" }}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          onTouchStart={(e) => onMove(e.touches[0])}
          onTouchMove={(e) => onMove(e.touches[0])}
          onTouchEnd={() => setHover(null)}
        >
          <defs>
            <linearGradient id="salesArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#a855f7" stopOpacity="0.35" />
              <stop offset="1" stopColor="#a855f7" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="salesLine" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#8b5cf6" />
              <stop offset="1" stopColor="#c084fc" />
            </linearGradient>
          </defs>

          {/* Horizontal grid, four steps, labelled in the shop's currency. */}
          {ticks(revenueMax).map((value) => {
            const y = PAD.top + PLOT_H - (value / revenueMax) * PLOT_H;
            return (
              <g key={value}>
                <line
                  x1={PAD.left}
                  x2={W - PAD.right}
                  y1={y}
                  y2={y}
                  stroke="#ffffff"
                  strokeOpacity={value === 0 ? 0.12 : 0.05}
                />
                <text x={PAD.left - 10} y={y + 3.5} textAnchor="end" fontSize="10" fill="#6b6b73" fontFamily="monospace">
                  {compact(value, symbol)}
                </text>
              </g>
            );
          })}

          {/* Orders, on their own scale so a busy day is visible even when it
              earned little. Labelled right so the two axes cannot be confused. */}
          {ordersMax > 0 && (
            <>
              <text x={W - PAD.right + 8} y={PAD.top + 4} fontSize="10" fill="#4b4b53" fontFamily="monospace">
                {ordersMax}
              </text>
              <text x={W - PAD.right + 8} y={PAD.top + PLOT_H + 3} fontSize="10" fill="#4b4b53" fontFamily="monospace">
                0
              </text>
            </>
          )}

          {points.map((p, i) => {
            if (!p.count) return null;
            const barW = Math.max(2, Math.min(14, (PLOT_W / points.length) * 0.55));
            const h = (p.count / ordersMax) * PLOT_H;
            return (
              <rect
                key={`bar-${p.day}`}
                x={p.x - barW / 2}
                y={PAD.top + PLOT_H - h}
                width={barW}
                height={h}
                rx={2}
                fill="#ffffff"
                fillOpacity={hover === i ? 0.22 : 0.1}
              />
            );
          })}

          {hasRevenue && (
            <>
              <path d={areaPath(points)} fill="url(#salesArea)" />
              <path
                d={linePath(points)}
                fill="none"
                stroke="url(#salesLine)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Average, so a day reads as above or below the run rate rather
                  than just as a height. */}
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={PAD.top + PLOT_H - (totals.average / revenueMax) * PLOT_H}
                y2={PAD.top + PLOT_H - (totals.average / revenueMax) * PLOT_H}
                stroke="#a855f7"
                strokeOpacity="0.35"
                strokeDasharray="4 5"
              />
            </>
          )}

          {/* Date ticks, thinned so they never collide on a 90 day range. */}
          {points.map((p, i) => {
            const every = Math.ceil(points.length / 6);
            if (i % every !== 0 && i !== points.length - 1) return null;
            return (
              <text
                key={`tick-${p.day}`}
                x={p.x}
                y={H - 8}
                textAnchor={i === points.length - 1 ? "end" : "middle"}
                fontSize="10"
                fill="#5a5a60"
                fontFamily="monospace"
              >
                {p.day.slice(5).replace("-", ".")}
              </text>
            );
          })}

          {active && (
            <g>
              <line
                x1={active.x}
                x2={active.x}
                y1={PAD.top}
                y2={PAD.top + PLOT_H}
                stroke="#a855f7"
                strokeOpacity="0.5"
              />
              <circle cx={active.x} cy={active.y} r="5" fill="#0d0d0f" stroke="#c084fc" strokeWidth="2.5" />
            </g>
          )}
        </svg>

        {/* HTML rather than SVG text: it wraps, it inherits the dashboard's
            type, and it can sit above the chart without clipping. */}
        {active && (
          <div
            className="pointer-events-none absolute top-0 z-10 w-40 -translate-x-1/2 rounded-xl border border-white/10 bg-[#141418] p-3 shadow-xl"
            style={{ left: `${clampPercent(active.x)}%` }}
          >
            <p className="font-mono text-[10px] tracking-widest text-white/30">
              {formatDay(active.day)}
            </p>
            <p className="mt-1 text-base font-black text-white">
              {formatMoney(active.total, currency)}
            </p>
            <p className="mt-0.5 text-xs font-medium text-white/40">
              {active.count} order{active.count === 1 ? "" : "s"}
            </p>
          </div>
        )}
      </div>

      {!hasSales && (
        <p className="mt-2 text-center text-xs font-medium text-white/30">
          No sales in this period yet.
        </p>
      )}

      {hasSales && (
        <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/5 sm:grid-cols-4">
          <Stat label="TOTAL" value={formatMoney(totals.revenue, currency)} />
          <Stat label="PER DAY" value={formatMoney(totals.average, currency)} />
          <Stat
            label="BEST DAY"
            value={formatMoney(totals.best.total, currency)}
            hint={formatDay(totals.best.day)}
          />
          <Stat
            label="ORDERS"
            value={String(totals.orders)}
            hint={totals.orders ? `${formatMoney(totals.revenue / totals.orders, currency)} average` : undefined}
          />
        </div>
      )}
    </div>
  );
}

function Legend({ swatch, label }) {
  return (
    <span className="flex items-center gap-2 font-mono text-[10px] tracking-widest text-white/30">
      {swatch}
      {label.toUpperCase()}
    </span>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="bg-[#0d0d0f] p-4">
      <p className="font-mono text-[10px] tracking-[0.2em] text-white/25">{label}</p>
      <p className="mt-1.5 truncate text-lg font-black text-white">{value}</p>
      {hint && <p className="mt-0.5 truncate font-mono text-[10px] text-white/25">{hint}</p>}
    </div>
  );
}

/** Everything the render needs, derived once per series. */
function build(series) {
  if (!series || series.length === 0) return null;

  const revenue = series.reduce((sum, p) => sum + (p.total || 0), 0);
  const orders = series.reduce((sum, p) => sum + (p.count || 0), 0);
  const peak = Math.max(...series.map((p) => p.total || 0));
  const ordersMax = Math.max(...series.map((p) => p.count || 0));

  // A flat zero series still needs a scale, or every point lands on the axis
  // and the grid labels read 0/0/0/0.
  const revenueMax = niceCeil(peak) || 1;
  const step = series.length > 1 ? PLOT_W / (series.length - 1) : 0;

  const points = series.map((p, i) => ({
    ...p,
    total: p.total || 0,
    count: p.count || 0,
    x: PAD.left + (series.length > 1 ? i * step : PLOT_W / 2),
    y: PAD.top + PLOT_H - ((p.total || 0) / revenueMax) * PLOT_H,
  }));

  const best = points.reduce((a, b) => (b.total > a.total ? b : a), points[0]);

  return {
    points,
    revenueMax,
    ordersMax,
    // Orders count as activity even when they earned nothing: a shop giving
    // items away through 100% off codes did not have a dead month.
    hasSales: revenue > 0 || orders > 0,
    hasRevenue: revenue > 0,
    totals: { revenue, orders, average: revenue / series.length, best },
  };
}

/** Smooth line through the points, tension low enough not to invent peaks. */
function linePath(points) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;

    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function areaPath(points) {
  if (points.length === 0) return "";
  const base = PAD.top + PLOT_H;
  return `${linePath(points)} L ${points[points.length - 1].x} ${base} L ${points[0].x} ${base} Z`;
}

/** Round a maximum up to something a human would label an axis with. */
function niceCeil(value) {
  if (!value || value <= 0) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const scaled = value / magnitude;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return step * magnitude;
}

function ticks(max) {
  return [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f * 100) / 100);
}

/** Axis labels stay short: 1.2k beats 1200.00 at 10px. */
function compact(value, symbol) {
  if (value >= 1000) return `${symbol}${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`;
  // Rounding to whole units turns a 0-to-1 axis into 0, 0, 1, 1, 1, so small
  // scales keep a decimal - trimmed, so 1 does not print as 1.0.
  if (value < 10 && value > 0) return `${symbol}${Number(value.toFixed(1))}`;
  return `${symbol}${Math.round(value)}`;
}

function formatDay(day) {
  const [, month, date] = day.split("-");
  return `${date}.${month}`;
}

/** Keeps the tooltip inside the card at either end of the range. */
function clampPercent(x) {
  return Math.max(12, Math.min(88, (x / W) * 100));
}
