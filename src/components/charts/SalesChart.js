"use client";

import { useMemo, useRef, useState } from "react";

import { CURRENCIES, formatMoney } from "@/lib/currencies";

/**
 * Sales over time: one bar per day, with a reference line for a normal day.
 *
 * Bars carry revenue. An earlier version put revenue on a line and orders on
 * the bars, on two scales, and it was misread immediately and fairly - a day
 * taking 999.50 from one order sat beside a day taking 98.93 from three, and
 * the second had the taller bar. Bars are the loudest mark on a chart, so they
 * carry the quantity the chart is about; orders live in the tooltip and the
 * summary, where they inform without competing.
 *
 * Hand-rolled SVG rather than a chart library: this needs a hover band, a
 * floating tooltip and an annotated reference line, and all three are less code
 * here than the wiring to make a library render them the way the app looks.
 */

const W = 720;
const H = 240;
const PAD = { top: 20, right: 18, bottom: 26, left: 70 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

/**
 * Shortest bar a day that earned something may draw.
 *
 * One big day flattens the rest: against 999.50, a 2.00 sale is 0.2% of the
 * plot, which rounds away and reads as a day with no sales at all. Two and a
 * half pixels is not a height anyone measures, but it carries the difference
 * between "took something" and "took nothing", which is the one comparison a
 * bar that small still has to make.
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

  const { points, band, scale, average, averageY, trend, window, mode, totals, hasSales } = model;

  const unit = (value) =>
    mode === "orders"
      ? `${Math.round(value)} order${Math.round(value) === 1 ? "" : "s"}`
      : formatMoney(value, currency);
  const axisLabel = (value) => (mode === "orders" ? String(value) : axisMoney(value, money));

  // Dense ranges close up into a histogram; a week's worth gets wide bars, or
  // seven hairlines float in a lot of empty card.
  const density = points.length >= 60 ? 0.8 : points.length >= 32 ? 0.72 : 0.62;
  const barW = Math.max(2, Math.min(points.length <= 10 ? 46 : 22, band * density));

  /** Nearest day to the pointer, in plot coordinates. */
  const onMove = (event) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || points.length === 0) return;

    const ratio = (event.clientX - rect.left) / rect.width;
    const index = Math.max(
      0,
      Math.min(points.length - 1, Math.floor((ratio * W - PAD.left) / band))
    );
    setHover(index);
  };

  const active = hover != null ? points[hover] : null;

  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Legend
          swatch={<span className="h-3 w-[7px] rounded-[2px] bg-gradient-to-b from-purple-400 to-purple-700" />}
          label={mode === "orders" ? "Orders" : "Revenue"}
        />
        {/* The value rides in the legend rather than on the line. Annotated in
            the plot it needed an opaque plate to stay legible, and that plate
            covered whichever bar happened to be behind it - a label hiding the
            data it describes. */}
        {hasSales && (
          <Legend
            swatch={
              <span className="h-px w-4 border-t border-dashed border-purple-300/70" aria-hidden />
            }
            label="Average day"
            value={unit(average)}
          />
        )}
        {trend && (
          <Legend
            swatch={<span className="h-0.5 w-4 rounded bg-purple-200/60" />}
            label={`${window} day trend`}
          />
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
              <stop offset="1" stopColor="#6d28d9" />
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
                  strokeOpacity={value === 0 ? 0.1 : 0.04}
                />
                <text
                  x={PAD.left - 12}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="#71717a"
                  fontFamily="ui-monospace, monospace"
                >
                  {axisLabel(value)}
                </text>
              </g>
            );
          })}

          {/* The hovered day, as a soft column rather than a hairline: it reads
              as "this day" instead of as another series on the chart. */}
          {active && (
            <rect
              x={active.x - band / 2}
              y={PAD.top}
              width={band}
              height={PLOT_H}
              fill="#ffffff"
              fillOpacity="0.035"
            />
          )}

          {/* What a normal day looks like: the period total over its days, the
              figure named in the legend, so the line and the number can never
              disagree. Drawn under the bars - it is a reference, not data, and
              dashes running over the tops of the bars only add noise.

              It replaced a trailing moving average that was wrong in three ways
              at once. It lagged the data by half its window. Its first points
              averaged fewer days than its label claimed. And on a sparse month
              it smeared one big day across the whole window - a shop with five
              selling days and one 999.50 sale was shown a flat ~143 a day for a
              week, on days that took nothing at all. */}
          {hasSales && (
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={averageY}
              y2={averageY}
              stroke="#d8b4fe"
              strokeOpacity="0.45"
              strokeDasharray="3 6"
            />
          )}

          {points.map((p, i) => {
            if (p.value <= 0) return null;
            const h = Math.max(MIN_BAR, (p.value / scale.max) * PLOT_H);
            return (
              <path
                key={`bar-${p.day}`}
                d={barPath(p.x - barW / 2, PAD.top + PLOT_H - h, barW, h, 3)}
                fill="url(#salesBar)"
                fillOpacity={hover == null || hover === i ? 1 : 0.3}
              />
            );
          })}

          {/* A smoothed trend, but only where one means anything: a long range
              in which most days actually sold something. Centred, not trailing,
              so a peak in the line sits over the days that caused it. */}
          {trend && (
            <path
              d={linePath(trend)}
              fill="none"
              stroke="#ede9fe"
              strokeOpacity="0.55"
              strokeWidth="1.75"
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
                textAnchor="middle"
                fontSize="10"
                fill="#5a5a60"
                fontFamily="ui-monospace, monospace"
              >
                {formatDay(p.day)}
              </text>
            );
          })}
        </svg>

        {/* HTML rather than SVG text: it wraps, it inherits the app's type, and
            it can sit above the plot without clipping. */}
        {/* Placed on the far side of the day it describes, never over it: a
            tooltip that covers the bar you are pointing at hides the one thing
            you asked to see. */}
        {active && (
          <div
            className={`pointer-events-none absolute top-0 z-10 w-44 rounded-xl border border-white/10 bg-[#151519]/95 p-3 shadow-2xl backdrop-blur-sm ${
              active.x < W / 2 ? "translate-x-3" : "-translate-x-[calc(100%+0.75rem)]"
            }`}
            style={{ left: `${(active.x / W) * 100}%` }}
          >
            <p className="flex items-center gap-2 font-mono text-[10px] tracking-widest text-white/35">
              <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />
              {formatDay(active.day)}
            </p>
            <p className="mt-1.5 text-lg font-black leading-none text-white">
              {formatMoney(active.total, currency)}
            </p>
            <p className="mt-2 text-xs font-medium text-white/45">
              {active.count} order{active.count === 1 ? "" : "s"}
              {active.count > 0 && active.total > 0 && (
                <span className="text-white/25">
                  {" · "}
                  {formatMoney(active.total / active.count, currency)} each
                </span>
              )}
            </p>
            {active.value > 0 && average > 0 && (
              <p className="mt-1 font-mono text-[10px] text-purple-300/70">
                {compareToAverage(active.value, average)}
              </p>
            )}
          </div>
        )}

        {!hasSales && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="text-sm font-medium text-white/25">No sales in this period yet.</p>
          </div>
        )}
      </div>

      {/* Deliberately none of these repeat the card's headline. Both places
          that embed this chart print the period total directly above it, and
          the per-day average is annotated on the line itself, so a strip
          leading with TOTAL and PER DAY said the same two numbers twice
          within a few centimetres. These are the four that were missing. */}
      {hasSales && (
        <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/5 sm:grid-cols-4">
          {/* With no revenue there is no best day worth naming, so the busiest
              one stands in rather than zeroes pointing at a random date. */}
          {mode === "orders" ? (
            <Stat
              label="BUSIEST DAY"
              value={`${totals.busiest.count} order${totals.busiest.count === 1 ? "" : "s"}`}
              hint={formatDay(totals.busiest.day)}
            />
          ) : (
            <Stat
              label="BEST DAY"
              value={formatMoney(totals.best.total, currency)}
              hint={formatDay(totals.best.day)}
            />
          )}
          <Stat
            label="SELLING DAYS"
            value={`${totals.selling} of ${points.length}`}
            hint={
              points.length - totals.selling > 0
                ? `${points.length - totals.selling} quiet`
                : "every day"
            }
          />
          <Stat
            label="ORDERS"
            value={String(totals.orders)}
            hint={`${(totals.orders / points.length).toFixed(1)} a day`}
          />
          <Stat
            label="AVG ORDER"
            value={totals.orders ? formatMoney(totals.revenue / totals.orders, currency) : "-"}
          />
        </div>
      )}
    </div>
  );
}

/**
 * `value` is kept out of the uppercasing on purpose: running it through
 * toUpperCase turned "47.43 zł" into "47.43 ZŁ", and a currency symbol is not
 * a word to be shouted.
 */
function Legend({ swatch, label, value }) {
  return (
    <span className="flex items-center gap-2 font-mono text-[10px] tracking-[0.15em] text-white/30">
      {swatch}
      {label.toUpperCase()}
      {value && <span className="tracking-normal text-white/45">· {value}</span>}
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
  // the bars count orders instead and the axis says so.
  const mode = totalRevenue === 0 && totalOrders > 0 ? "orders" : "revenue";
  const valueOf = (p) => (mode === "orders" ? p.count || 0 : p.total || 0);

  const scale = niceScale(Math.max(...series.map(valueOf)), { integer: mode === "orders" });
  // Each day owns a band and sits in the middle of it. Spacing the points from
  // edge to edge instead put half of the first and last bars outside the plot,
  // over the axis labels.
  const band = PLOT_W / series.length;
  const y = (value) => PAD.top + PLOT_H - (scale.max ? (value / scale.max) * PLOT_H : 0);

  const points = series.map((p, i) => ({
    ...p,
    total: p.total || 0,
    count: p.count || 0,
    value: valueOf(p),
    x: PAD.left + (i + 0.5) * band,
    y: y(valueOf(p)),
  }));

  const average = points.reduce((sum, p) => sum + p.value, 0) / points.length;
  const selling = points.filter((p) => p.value > 0).length;

  /**
   * A smoothed line is only honest on a long range where most days sold
   * something. On a sparse month it fits noise and reads as a trend the shop
   * does not have, so below these thresholds there is no line at all - the
   * average reference carries the "what is normal" job on its own.
   */
  const window = points.length >= 60 ? 7 : 5;
  const showTrend = points.length >= 45 && selling >= points.length * 0.5;
  const half = Math.floor(window / 2);
  const trend = showTrend
    ? points.map((p, i) => {
        // Centred: the window reaches equally into the past and the future, so
        // a rise in the line sits over the days that caused it rather than
        // half a window later.
        const slice = points.slice(Math.max(0, i - half), Math.min(points.length, i + half + 1));
        return { x: p.x, y: y(slice.reduce((sum, q) => sum + q.value, 0) / slice.length) };
      })
    : null;

  const best = points.reduce((a, b) => (b.total > a.total ? b : a), points[0]);
  const busiest = points.reduce((a, b) => (b.count > a.count ? b : a), points[0]);

  return {
    points,
    band,
    scale,
    average,
    averageY: y(average),
    trend,
    window,
    mode,
    // Orders count as activity even when they earned nothing: a shop giving
    // items away through 100% off codes did not have a dead month.
    hasSales: totalRevenue > 0 || totalOrders > 0,
    totals: {
      revenue: totalRevenue,
      orders: totalOrders,
      average: totalRevenue / series.length,
      selling,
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

/** A bar rounded at the top only, so it grows out of the axis rather than floating. */
function barPath(x, top, width, height, radius) {
  // Half the height, not the whole of it: a 2.5px minimum bar rounded by its
  // full height turns into a floating pill instead of a very short bar.
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const bottom = top + height;
  return [
    `M ${x} ${bottom}`,
    `L ${x} ${top + r}`,
    `Q ${x} ${top} ${x + r} ${top}`,
    `L ${x + width - r} ${top}`,
    `Q ${x + width} ${top} ${x + width} ${top + r}`,
    `L ${x + width} ${bottom}`,
    "Z",
  ].join(" ");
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

/** How a day stacks up against a normal one, in words rather than a ratio. */
function compareToAverage(value, average) {
  const ratio = value / average;
  if (ratio >= 1.5) return `${ratio.toFixed(1)}× an average day`;
  if (ratio >= 1.05) return `${Math.round((ratio - 1) * 100)}% above average`;
  if (ratio > 0.95) return "about average";
  return `${Math.round((1 - ratio) * 100)}% below average`;
}

function formatDay(day) {
  const [, month, date] = day.split("-");
  return `${date}.${month}`;
}

/** Keeps the tooltip inside the card at either end of the range. */
function clampPercent(x) {
  return Math.max(13, Math.min(87, (x / W) * 100));
}
