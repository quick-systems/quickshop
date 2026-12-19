"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowDown, faBagShopping, faCartPlus, faCheck, faFileImport, faTerminal, faXmark } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { cartView, demoCart, useDemoCart } from "@/components/home/cart";
import { useReducedMotion } from "@/components/home/hooks";
import { SectionHead } from "@/components/home/parts";
import { fill } from "@/content/home/copy";
import { formatMoney } from "@/lib/currencies";

// What each demo product runs on the server, in the shape of the dashboard's command presets.
export const DEMO_COMMANDS = {
  prod_vip: "lp user {player} parent add vip",
  prod_mvp: "lp user {player} parent add mvp",
  prod_legend: "lp user {player} parent add legend",
  prod_key_vote: "crate key give {player} vote 5",
  prod_key_epic: "crate key give {player} epic 1",
  prod_trail: "lp user {player} permission set trails.flame true",
};

// A tint per product for the spotlight.
const TINT = {
  prod_vip: "#22c55e",
  prod_mvp: "#06b6d4",
  prod_legend: "#f59e0b",
  prod_key_vote: "#a855f7",
  prod_key_epic: "#ec4899",
  prod_trail: "#f97316",
};

/** Flies a copy of the product art into the cart button. */
function flyToCart(from, to) {
  if (!from || !to || typeof from.animate !== "function") return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const ghost = from.cloneNode(true);
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${a.left}px`,
    top: `${a.top}px`,
    width: `${a.width}px`,
    height: `${a.height}px`,
    margin: "0",
    zIndex: "60",
    pointerEvents: "none",
  });
  document.body.appendChild(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const animation = ghost.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 120}px) scale(0.5)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.08)`, opacity: 0.3 },
    ],
    { duration: 780, easing: "cubic-bezier(0.5, 0, 0.3, 1)" },
  );
  animation.onfinish = () => {
    ghost.remove();
    to.animate([{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(1)" }], { duration: 380, easing: "ease-out" });
  };
}

export default function Products({ products, currency, t }) {
  const reduced = useReducedMotion();
  const cart = useDemoCart();
  const { rows, total, count } = cartView(cart, products);
  const [selectedId, setSelectedId] = useState(products[1]?.id ?? products[0]?.id);
  const [justAdded, setJustAdded] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const artRef = useRef(null);
  const cartRef = useRef(null);
  const selected = products.find((product) => product.id === selectedId) ?? products[0];
  if (!selected) return null;

  const inCart = cart.find((line) => line.id === selected.id)?.qty ?? 0;
  const atLimit = selected.maxPerOrder != null && inCart >= selected.maxPerOrder;
  const tint = TINT[selected.id] ?? "#a855f7";

  const add = () => {
    if (!demoCart.add(selected)) return;
    if (!reduced) flyToCart(artRef.current, cartRef.current);
    setJustAdded(selected.id);
    window.setTimeout(() => setJustAdded((current) => (current === selected.id ? null : current)), 1400);
  };

  return (
    <section id="products" aria-labelledby="products-title" className="qs-light relative scroll-mt-16 overflow-hidden bg-[#f4f4f6] py-28 text-[#0b0b10] sm:py-36">
      <SectionHead id="products-title" tone="light" eyebrow={t.eyebrow} title={t.title} sub={t.sub} />

      <div className="relative mx-auto mt-14 max-w-6xl px-4 sm:mt-20 sm:px-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-5">
          <article
            key={selected.id}
            className="qs-spotlight relative flex flex-col justify-center overflow-hidden rounded-[28px] bg-white p-6 shadow-[0_1px_0_rgba(0,0,0,0.04),0_30px_80px_-40px_rgba(15,15,30,0.35)] ring-1 ring-black/[0.06] sm:p-9"
            style={{ "--tint": tint }}
            aria-live="polite"
          >
            <div className="qs-spotlight-glow" aria-hidden="true" />
            <div className="relative grid items-center gap-6 sm:grid-cols-[1.05fr_1fr] sm:gap-8">
              <div className="relative mx-auto aspect-square w-full max-w-[18rem]">
                <div className="qs-spotlight-disc" aria-hidden="true" />
                <div ref={artRef} className="qs-spotlight-art relative h-full w-full">
                  <Image src={selected.icon} alt="" fill sizes="(max-width: 640px) 70vw, 320px" className="qs-pixelated scale-[1.7] object-contain" />
                </div>
              </div>
              <div className="qs-spotlight-copy">
                <p className="text-sm font-semibold" style={{ color: `color-mix(in srgb, ${tint} 75%, #000)` }}>
                  {selected.category}
                </p>
                <h3 className="mt-1.5 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">{selected.name}</h3>
                <p className="mt-3 text-[15px] font-medium leading-relaxed text-black/55">{selected.description}</p>
                <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-3xl font-semibold tracking-tight tabular-nums">{selected.priceLabel}</span>
                  {selected.compareAtLabel && (
                    <>
                      <s className="text-base font-medium text-black/35 tabular-nums">{selected.compareAtLabel}</s>
                      <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-xs font-bold text-rose-600">{t.sale}</span>
                    </>
                  )}
                </div>
                {selected.maxPerOrder != null && <p className="mt-2 text-xs font-semibold text-black/45">{fill(t.limit, { n: selected.maxPerOrder })}</p>}
                <button
                  type="button"
                  onClick={add}
                  disabled={atLimit}
                  className={`mt-6 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0b0b10] px-6 text-[15px] font-semibold text-white transition-[transform,background-color] duration-200 hover:bg-black active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto ${focusRing}`}
                >
                  <FontAwesomeIcon icon={justAdded === selected.id ? faCheck : faCartPlus} className="text-sm" aria-hidden="true" />
                  {justAdded === selected.id ? t.added : t.add}
                </button>
              </div>
            </div>
            <div className="relative mt-7 flex items-center gap-3 rounded-2xl bg-[#0b0b10] px-4 py-3 font-mono text-[12px] sm:text-[13px]">
              <FontAwesomeIcon icon={faTerminal} className="shrink-0 text-[11px] text-white/30" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-emerald-300">{DEMO_COMMANDS[selected.id]}</span>
              <span className="hidden shrink-0 font-sans text-[11px] font-semibold text-white/40 sm:block">{t.runs}</span>
            </div>
          </article>

          <div className="grid content-start gap-4">
            <div role="radiogroup" aria-label={t.choose} className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {products.map((product) => {
                const active = product.id === selected.id;
                return (
                  <button
                    key={product.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedId(product.id)}
                    className={`group relative flex cursor-pointer flex-col items-center rounded-2xl bg-white px-2 pb-3 pt-2 text-center transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 ${
                      active ? "shadow-[0_18px_40px_-22px_rgba(15,15,30,0.45)] ring-2 ring-[#0b0b10]" : "ring-1 ring-black/[0.07] hover:shadow-[0_18px_40px_-26px_rgba(15,15,30,0.4)]"
                    } ${focusRing}`}
                  >
                    <span className="relative block aspect-[4/3] w-full">
                      <Image src={product.icon} alt="" fill sizes="180px" className="qs-pixelated scale-[1.55] object-contain transition-transform duration-500 group-hover:scale-[1.7]" />
                    </span>
                    <span className="mt-1 line-clamp-1 text-[12px] font-semibold sm:text-[13px]">{product.name}</span>
                    <span className="text-[11px] font-semibold text-black/45 tabular-nums sm:text-xs">{product.priceLabel}</span>
                    {product.compareAtLabel && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500" aria-label={t.sale} />}
                  </button>
                );
              })}
            </div>

            <div className="rounded-[22px] bg-white p-4 ring-1 ring-black/[0.07] sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <button
                  ref={cartRef}
                  type="button"
                  onClick={() => setCartOpen((open) => !open)}
                  aria-expanded={cartOpen}
                  className={`relative inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-black/[0.05] pl-3.5 pr-4 text-sm font-semibold ${focusRing}`}
                >
                  <FontAwesomeIcon icon={faBagShopping} className="text-[13px]" aria-hidden="true" />
                  {t.cart}
                  <span className={`ml-0.5 min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-5 tabular-nums ${count ? "bg-[#0b0b10] text-white" : "bg-black/10 text-black/50"}`}>{count}</span>
                </button>
                <p className="text-right">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-black/40">{t.total}</span>
                  <span className="text-lg font-semibold tabular-nums">{formatMoney(total, currency)}</span>
                </p>
              </div>
              <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${cartOpen || count > 0 ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                <div className="overflow-hidden">
                  {rows.length === 0 ? (
                    <p className="pt-3 text-sm font-medium text-black/40">{t.empty}</p>
                  ) : (
                    <ul className="grid gap-1.5 pt-3">
                      {rows.map((row) => (
                        <li key={row.id} className="qs-cart-line flex items-center gap-3 rounded-xl bg-black/[0.03] py-1.5 pl-1.5 pr-2">
                          <span className="relative h-9 w-12 shrink-0">
                            <Image src={row.icon} alt="" fill sizes="96px" className="qs-pixelated scale-[1.7] object-contain" />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                            {row.name}
                            {row.qty > 1 && <span className="ml-1.5 text-black/40">×{row.qty}</span>}
                          </span>
                          <span className="text-sm font-semibold tabular-nums">{formatMoney(row.lineTotal, currency)}</span>
                          <button type="button" onClick={() => demoCart.remove(row.id)} aria-label={`${t.remove} ${row.name}`} className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-black/35 hover:bg-black/5 hover:text-black ${focusRing}`}>
                            <FontAwesomeIcon icon={faXmark} className="text-xs" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <a
                href="#checkout"
                aria-disabled={count === 0}
                onClick={(event) => {
                  if (count === 0) event.preventDefault();
                }}
                className={`mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors ${count ? "bg-[#7c3aed] text-white hover:bg-[#6d28d9]" : "pointer-events-none bg-black/[0.05] text-black/30"} ${focusRing}`}
              >
                {t.checkout}
                <FontAwesomeIcon icon={faArrowDown} className="text-[11px]" aria-hidden="true" />
              </a>
            </div>

            <div className="flex items-start gap-3.5 rounded-[22px] bg-white/60 p-4 ring-1 ring-black/[0.05] sm:p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0b0b10] text-white">
                <FontAwesomeIcon icon={faFileImport} className="text-sm" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[15px] font-semibold">{t.importTitle}</p>
                <p className="mt-0.5 text-sm font-medium leading-relaxed text-black/50">{t.importText}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
