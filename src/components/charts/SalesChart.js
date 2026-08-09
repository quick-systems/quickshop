"use client";

import { useMemo, useRef, useState } from "react";

import { CURRENCIES, formatMoney } from "@/lib/currencies";

/**
 * Sales over time: one bar per day of revenue, with a rolling average over it.
 *
 * An earlier version drew revenue as the line and orders as the bars, on two
 * scales. It was misread immediately and fairly: a day that took 999.50 from
 * one order sat next to a day that took 98.93 from three, and the second had a
 * bar three times taller. Bars are the loudest mark on a chart, so they have to
 * carry the quantity the chart is about. Orders live in the tooltip and the
 * summary now, where they inform without competing.
 *
 * Hand-rolled SVG rather than a chart library: this needs a crosshair, a
 * floating tooltip and a trend line, and all three are less code here than the
 * wiring to make a library render them the way the dashboard looks.
 */

const W = 720;
const H = 240;
const PAD = { top: 18, right: 16, bottom: 26, left: 66 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

/**
 * Shortest bar a day that earned something may draw.
 *
 * A shop with one big day flattens everything else: against 999.50, a 2.00 sale
 * is 0.2% of the plot, which rounds to nothing and reads as a day with no sales
 * at all. Two pixels is not a quantity anyone measures, but it is the
 * difference between "took nothing" and "took something", which is the one
 * comparison a bar of that size still has to make.
 */
const MIN_BAR = 2.5;

export default function SalesChart({ series = [], currency = "PLN" }) {
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null);

  const model = useMemo(() => build(series), [series]);
  const money = CURRENCIES.find((c) => c.code === currency) ?? {
    symbol: currency,
    symbolBefore: false,
  };

  if (!model) return null;

  const { points, scale, trend, window, mode, totals, hasSales, hasRevenue } = model;
  const axisLabel = (value) => (mode === "orders" ? String(value) : axisMoney(value, money));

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
  const barW = Math.max(2, Math.min(18, (PLOT_W / points.length) * 0.62));

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center gap-4">
        <Legend
          swatch={<span className="h-3 w-2 rounded-sm bg-purple-500" />}
          label={mode === "orders" ? "Orders" : "Revenue"}
        />
        {hasSales && (
          <Legend
            swatch={<span className="h-0.5 w-4 rounded bg-purple-300/70" />}
            label={`${window} day average`}
          />
        )}
        {hasRevenue && (
          <span className="ml-auto font-mono text-[10px] text-white/25">
            {formatMoney(totals.average, currency)} / day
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
            <linearGradient id="salesBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#c084fc" />
              <stop offset="1" stopColor="#7c3aed" />
            </linearGradient>
          </defs>

          {/* Grid, on a scale rounded to figures a person would label an axis
              with, and written the way the shop's currency is written. */}
          {scale.ticks.map((value) => {
            const y = PAD.top + PLOT_H - (scale.max ? (value / scale.max) * PLOT_H : 0);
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
                <text
                  x={PAD.left - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="#6b6b73"
                  fontFamily="monospace"
                >
                  {axisLabel(value)}
                </text>
              </g>
            );
          })}

          {points.map((p, i) => {
            if (p.value <= 0) return null;
            const h = Math.max(MIN_BAR, (p.value / scale.max) * PLOT_H);
            return (
              <rect
                key={`bar-${p.day}`}
                x={p.x - barW / 2}
                y={PAD.top + PLOT_H - h}
                width={barW}
                height={h}
                rx={2}
                fill="url(#salesBar)"
                fillOpacity={hover == null || hover === i ? 1 : 0.55}
              />
            );
          })}

          {/* The trend, so a run of good days is legible as a direction rather
              than as a row of bars the eye has to average by itself. */}
          {hasSales && points.length > 2 && (
            <path
              d={linePath(trend)}
              fill="none"
              stroke="#d8b4fe"
              strokeOpacity="0.75"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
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
                {formatDay(p.day)}
              </text>
            );
          })}

          {active && (
            <line
              x1={active.x}
              x2={active.x}
              y1={PAD.top}
              y2={PAD.top + PLOT_H}
              stroke="#a855f7"
              strokeOpacity="0.45"
            />
          )}
        </svg>

        {/* HTML rather than SVG text: it wraps, it inherits the dashboard's
            type, and it can sit above the chart without clipping. */}
        {active && (
          <div
            className="pointer-events-none absolute top-0 z-10 w-40 -translate-x-1/2 rounded-xl border border-white/10 bg-[#141418] p-3 shadow-xl"
            style={{ left: `${clampPercent(active.x)}%` }}
          >
            <p className="font-mono text-[10px] tracking-widest text-white/30">{formatDay(active.day)}</p>
            <p className="mt-1 text-base font-black text-white">{formatMoney(active.total, currency)}</p>
            <p className="mt-0.5 text-xs font-medium text-white/40">
              {active.count} order{active.count === 1 ? "" : "s"}
              {active.count > 0 && (
                <span className="text-white/25"> · {formatMoney(active.total / active.count, currency)} each</span>
              )}
            </p>
          </div>
        )}
      </div>

      {!hasSales && (
        <p className="mt-2 text-center text-xs font-medium text-white/30">No sales in this period yet.</p>
      )}

      {hasSales && (
        <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/5 sm:grid-cols-4">
          <Stat label="TOTAL" value={formatMoney(totals.revenue, currency)} />
          <Stat label="PER DAY" value={formatMoney(totals.average, currency)} />
          {/* With no revenue there is no best day worth naming, so the busiest
              one stands in rather than four zeroes pointing at a random date. */}
          {hasRevenue ? (
            <Stat
              label="BEST DAY"
              value={formatMoney(totals.best.total, currency)}
              hint={formatDay(totals.best.day)}
            />
          ) : (
            <Stat
              label="BUSIEST DAY"
              value={`${totals.busiest.count} order${totals.busiest.count === 1 ? "" : "s"}`}
              hint={formatDay(totals.busiest.day)}
            />
          )}
          <Stat
            label="ORDERS"
            value={String(totals.orders)}
            hint={
              totals.orders && totals.revenue
                ? `${formatMoney(totals.revenue / totals.orders, currency)} average`
                : undefined
            }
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

  const totalRevenue = series.reduce((sum, p) => sum + (p.total || 0), 0);
  const totalOrders = series.reduce((sum, p) => sum + (p.count || 0), 0);

  // A shop handing everything out through 100% off codes has a month of real
  // activity and no money in it. Plotting revenue there draws an empty box, so
  // the bars switch to counting orders and the axis says so.
  const mode = totalRevenue === 0 && totalOrders > 0 ? "orders" : "revenue";
  const valueOf = (p) => (mode === "orders" ? p.count || 0 : p.total || 0);

  const scale = niceScale(Math.max(...series.map(valueOf)), { integer: mode === "orders" });
  const step = series.length > 1 ? PLOT_W / (series.length - 1) : 0;

  const y = (value) => PAD.top + PLOT_H - (scale.max ? (value / scale.max) * PLOT_H : 0);

  const points = series.map((p, i) => ({
    ...p,
    total: p.total || 0,
    count: p.count || 0,
    value: valueOf(p),
    x: PAD.left + (series.length > 1 ? i * step : PLOT_W / 2),
    y: y(valueOf(p)),
  }));

  // A week smooths the weekend, which is the pattern most shops have. Short
  // ranges get a shorter window, or the line would be flat by construction.
  const window = series.length >= 21 ? 7 : series.length >= 10 ? 5 : 3;
  const trend = points.map((p, i) => {
    const from = Math.max(0, i - window + 1);
    const slice = points.slice(from, i + 1);
    const mean = slice.reduce((sum, q) => sum + q.value, 0) / slice.length;
    return { x: p.x, y: y(mean), day: p.day };
  });

  const best = points.reduce((a, b) => (b.total > a.total ? b : a), points[0]);
  const busiest = points.reduce((a, b) => (b.count > a.count ? b : a), points[0]);

  return {
    points,
    scale,
    trend,
    window,
    mode,
    // Orders count as activity even when they earned nothing: a shop giving
    // items away through 100% off codes did not have a dead month.
    hasSales: totalRevenue > 0 || totalOrders > 0,
    hasRevenue: totalRevenue > 0,
    totals: {
      revenue: totalRevenue,
      orders: totalOrders,
      average: totalRevenue / series.length,
      best,
      busiest,
    },
  };
}

/**
 * An axis a person would draw: a round step, and a top just above the data.
 *
 * Rounding the maximum up to the next 1/2/5 left too much air - a peak of 240
 * became an axis to 500, so the whole series sat squashed into the bottom half.
 * Rounding the *step* instead and stopping at the first multiple past the peak
 * keeps the shape of the data and still labels in whole numbers.
 */
function niceScale(max, { integer = false } = {}) {
  if (!max || max <= 0) return { max: 0, ticks: [0] };

  const rough = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const scaled = rough / magnitude;
  let step = (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 2.5 ? 2.5 : scaled <= 5 ? 5 : 10) * magnitude;
  // Order counts are whole things; half an order is not a gridline.
  if (integer) step = Math.max(1, Math.round(step));

  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let value = 0; value <= top + 1e-9; value += step) {
    ticks.push(Math.round(value * 100) / 100);
  }
  return { max: top, ticks };
}

/**
 * Monotone cubic (Fritsch-Carlson) through the points.
 *
 * Catmull-Rom looked smoother and invented sales: either side of a spike it
 * swung below the baseline, drawing negative revenue on days that took none.
 * Limiting the tangents means the curve can never leave the range of the points
 * it joins.
 */
function linePath(points) {
  const n = points.length;
  if (n === 0) return "";
  if (n === 1) return `M ${points[0].x} ${points[0].y}`;

  const dx = [];
  const slope = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1].x - points[i].x;
    slope[i] = (points[i + 1].y - points[i].y) / dx[i];
  }

  const tangent = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      // A turning point: flat here, so the curve cannot swing past it.
      tangent[i] = 0;
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      tangent[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
    }
  }
  tangent[n - 1] = slope[n - 2];

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const c1x = points[i].x + dx[i] / 3;
    const c1y = points[i].y + (tangent[i] * dx[i]) / 3;
    const c2x = points[i + 1].x - dx[i] / 3;
    const c2y = points[i + 1].y - (tangent[i + 1] * dx[i]) / 3;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${points[i + 1].x} ${points[i + 1].y}`;
  }
  return d;
}

/**
 * Axis labels in the shop's own currency notation.
 *
 * Prefixing every currency put "zł500" on a Polish shop's axis, which reads as
 * one and a half thousand at a glance. CURRENCIES already knows which side the
 * symbol belongs on.
 */
function axisMoney(value, money) {
  const number =
    value >= 1000
      ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`
      : value >= 10 || value === 0
        ? String(Math.round(value))
        : String(Number(value.toFixed(1)));

  return money.symbolBefore ? `${money.symbol}${number}` : `${number} ${money.symbol}`;
}

function formatDay(day) {
  const [, month, date] = day.split("-");
  return `${date}.${month}`;
}

/** Keeps the tooltip inside the card at either end of the range. */
function clampPercent(x) {
  return Math.max(12, Math.min(88, (x / W) * 100));
}
