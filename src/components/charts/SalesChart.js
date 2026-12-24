"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useT } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";
import { CURRENCIES, formatMoney } from "@/lib/currencies";

const WIDE = 720;
const MIN_BAR = 2.5;

// The drawing follows the real width below WIDE, so axis text keeps its size on phones.
function frame(width) {
  const W = Math.round(Math.max(260, Math.min(WIDE, width || WIDE)));
  const compact = W < 480;
  const H = compact ? 190 : 240;
  const PAD = { top: 20, right: compact ? 10 : 18, bottom: 26, left: compact ? 50 : 70 };
  return { W, H, PAD, compact, PLOT_W: W - PAD.left - PAD.right, PLOT_H: H - PAD.top - PAD.bottom };
}

export default function SalesChart({ series = [], currency = "PLN" }) {
  const boxRef = useRef(null);
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null);
  const [width, setWidth] = useState(WIDE);
  const t = useT();

  const geometry = useMemo(() => frame(width), [width]);
  const { W, H, PAD, PLOT_H } = geometry;
  const model = useMemo(() => build(series, geometry), [series, geometry]);
  const drawn = Boolean(model);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box);
    return () => observer.disconnect();
  }, [drawn]);
  const money = CURRENCIES.find((c) => c.code === currency) ?? {
    symbol: currency,
    symbolBefore: false,
  };

  if (!model) return null;

  const { points, band, scale, average, averageY, trend, window, mode, totals, hasSales } = model;

  const unit = (value) =>
    mode === "orders"
      ? t.n(Math.round(value), "{count} order", "{count} orders")
      : formatMoney(value, currency);
  const axisLabel = (value) => (mode === "orders" ? String(value) : axisMoney(value, money));

  const density = points.length >= 60 ? 0.8 : points.length >= 32 ? 0.72 : 0.62;
  const barW = Math.max(2, Math.min(points.length <= 10 ? 46 : 22, band * density));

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
    <div ref={boxRef} className="w-full">
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Legend
          swatch={<span className="h-3 w-[7px] rounded-[2px] bg-gradient-to-b from-purple-400 to-purple-700" />}
          label={mode === "orders" ? t("Orders") : t("Revenue")}
        />
        {hasSales && (
          <Legend
            swatch={
              <span className="h-px w-4 border-t border-dashed border-purple-300/70" aria-hidden />
            }
            label={t("Average day")}
            value={unit(average)}
          />
        )}
        {trend && (
          <Legend
            swatch={<span className="h-0.5 w-4 rounded bg-purple-200/60" />}
            label={t("{days} day trend", { days: window })}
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

          {points.map((p, i) => {
            const every = Math.ceil(points.length / (geometry.compact ? 4 : 6));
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

        {active && (
          <div
            className={`pointer-events-none absolute top-0 z-10 w-44 rounded-xl border border-white/[0.08] bg-[#141416]/95 p-3 shadow-2xl backdrop-blur-sm ${
              active.x < W / 2 ? "translate-x-3" : "-translate-x-[calc(100%+0.75rem)]"
            }`}
            style={{ left: `${(active.x / W) * 100}%` }}
          >
            <p className="flex items-center gap-2 font-mono text-[10px] tracking-widest text-white/35">
              <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />
              {formatDay(active.day)}
            </p>
            <p className="mt-1.5 text-lg font-semibold tracking-[-0.02em] leading-none text-white">
              {formatMoney(active.total, currency)}
            </p>
            <p className="mt-2 text-xs font-medium text-white/45">
              {t.n(active.count, "{count} order", "{count} orders")}
              {active.count > 0 && active.total > 0 && (
                <span className="text-white/25">
                  {" · "}
                  {t("{price} each", { price: formatMoney(active.total / active.count, currency) })}
                </span>
              )}
            </p>
            {active.value > 0 && average > 0 && (
              <p className="mt-1 font-mono text-[10px] text-purple-300/70">
                {compareToAverage(active.value, average, t)}
              </p>
            )}
          </div>
        )}

        {!hasSales && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="text-sm font-medium text-white/25">{t("No sales in this period yet.")}</p>
          </div>
        )}
      </div>

      {hasSales && (
        <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/5 sm:grid-cols-4">
          {mode === "orders" ? (
            <Stat
              label={t("BUSIEST DAY")}
              value={t.n(totals.busiest.count, "{count} order", "{count} orders")}
              hint={formatDay(totals.busiest.day)}
            />
          ) : (
            <Stat
              label={t("BEST DAY")}
              value={formatMoney(totals.best.total, currency)}
              hint={formatDay(totals.best.day)}
            />
          )}
          <Stat
            label={t("SELLING DAYS")}
            value={t("{count} of {total}", { count: totals.selling, total: points.length })}
            hint={
              points.length - totals.selling > 0
                ? t("{count} quiet", { count: points.length - totals.selling })
                : t("every day")
            }
          />
          <Stat
            label={t("ORDERS")}
            value={String(totals.orders)}
            hint={t("{count} a day", { count: (totals.orders / points.length).toFixed(1) })}
          />
          <Stat
            label={t("AVG ORDER")}
            value={totals.orders ? formatMoney(totals.revenue / totals.orders, currency) : "-"}
          />
        </div>
      )}
    </div>
  );
}

function Legend({ swatch, label, value }) {
  const t = useT();
  return (
    <span className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-white/35">
      {swatch}
      {label.toLocaleUpperCase(intlLocale(t.lang))}
      {value && <span className="tracking-normal text-white/45">· {value}</span>}
    </span>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="qs-surface p-4">
      <p className="font-mono text-[10px] tracking-[0.14em] text-white/35">{label}</p>
      <p className="mt-1.5 truncate text-lg font-semibold tracking-[-0.02em] text-white">{value}</p>
      {hint && <p className="mt-0.5 truncate font-mono text-[10px] text-white/40">{hint}</p>}
    </div>
  );
}

function build(series, { PAD, PLOT_W, PLOT_H }) {
  if (!series || series.length === 0) return null;

  const totalRevenue = series.reduce((sum, p) => sum + (p.total || 0), 0);
  const totalOrders = series.reduce((sum, p) => sum + (p.count || 0), 0);

  const mode = totalRevenue === 0 && totalOrders > 0 ? "orders" : "revenue";
  const valueOf = (p) => (mode === "orders" ? p.count || 0 : p.total || 0);

  const scale = niceScale(Math.max(...series.map(valueOf)), { integer: mode === "orders" });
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

  const window = points.length >= 60 ? 7 : 5;
  const showTrend = points.length >= 45 && selling >= points.length * 0.5;
  const half = Math.floor(window / 2);
  const trend = showTrend
    ? points.map((p, i) => {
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
    hasSales: totalRevenue > 0 || totalOrders > 0,
    totals: {
      revenue: totalRevenue,
      orders: totalOrders,
      selling,
      best,
      busiest,
    },
  };
}

function niceScale(max, { integer = false } = {}) {
  if (!max || max <= 0) return { max: 0, ticks: [0] };

  const rough = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const scaled = rough / magnitude;
  let step = (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 2.5 ? 2.5 : scaled <= 5 ? 5 : 10) * magnitude;
  if (integer) step = Math.max(1, Math.round(step));

  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let value = 0; value <= top + 1e-9; value += step) {
    ticks.push(Math.round(value * 100) / 100);
  }
  return { max: top, ticks };
}

function barPath(x, top, width, height, radius) {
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

function axisMoney(value, money) {
  const number =
    value >= 1000
      ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`
      : value >= 10 || value === 0
        ? String(Math.round(value))
        : String(Number(value.toFixed(1)));

  return money.symbolBefore ? `${money.symbol}${number}` : `${number} ${money.symbol}`;
}

function compareToAverage(value, average, t) {
  const ratio = value / average;
  if (ratio >= 1.5) return t("{ratio}× an average day", { ratio: ratio.toFixed(1) });
  if (ratio >= 1.05) return t("{percent}% above average", { percent: Math.round((ratio - 1) * 100) });
  if (ratio > 0.95) return t("about average");
  return t("{percent}% below average", { percent: Math.round((1 - ratio) * 100) });
}

function formatDay(day) {
  const [, month, date] = day.split("-");
  return `${date}.${month}`;
}
