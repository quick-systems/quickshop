"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import { faArrowLeft, faArrowRight, faBagShopping, faCartPlus, faCheck, faCreditCard, faFileImport, faLock, faPlus, faRotateRight, faServer, faTerminal, faXmark } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { cartView, demoCart, useDemoCart } from "@/components/home/cart";
import { fill } from "@/content/home/copy";
import { formatMoney } from "@/lib/currencies";
import { parseNickname } from "@/lib/nickname";

// What each demo product runs on the server, in the shape of the dashboard's command presets.
const DEMO_COMMANDS = {
  prod_vip: "lp user {player} parent add vip",
  prod_mvp: "lp user {player} parent add mvp",
  prod_legend: "lp user {player} parent add legend",
  prod_key_vote: "crate key give {player} vote 5",
  prod_key_epic: "crate key give {player} epic 1",
  prod_trail: "lp user {player} permission set trails.flame true",
};
// The one promo code the simulation knows.
const DEMO_CODE = { code: "SUMMER10", percent: 10 };
// Methods a Stripe checkout commonly shows for each currency, when the seller has them switched on.
const METHODS = {
  PLN: ["Card", "BLIK", "Przelewy24"],
  EUR: ["Card", "iDEAL", "Bancontact"],
  USD: ["Card", "Apple Pay", "Google Pay"],
};

const commandFor = (id, player) => (DEMO_COMMANDS[id] ?? "").replace("{player}", player || "{player}");

function Avatar({ nickname, size = 40 }) {
  const [failed, setFailed] = useState(null);
  const valid = parseNickname(nickname);
  if (!valid || failed === valid) {
    return <span className="block shrink-0 rounded-md bg-white/[0.06] ring-1 ring-white/10" style={{ width: size, height: size }} aria-hidden="true" />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={valid}
      src={`/api/avatar/${encodeURIComponent(valid)}`}
      alt=""
      width={size}
      height={size}
      onError={() => setFailed(valid)}
      className="qs-pixelated shrink-0 rounded-md bg-white/[0.06] ring-1 ring-white/10"
    />
  );
}

function ProductCard({ product, qty, t, onAdd }) {
  const atLimit = product.maxPerOrder != null && qty >= product.maxPerOrder;
  return (
    <button
      type="button"
      onClick={() => onAdd(product)}
      disabled={atLimit}
      aria-label={atLimit ? fill(t.limitReached, { product: product.name }) : fill(t.add, { product: product.name, price: product.priceLabel })}
      className={`qs-product group relative flex h-full w-full cursor-pointer flex-col rounded-2xl p-1.5 text-left disabled:cursor-not-allowed ${focusRing}`}
    >
      <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-black/30">
        <Image src={product.icon} alt="" fill sizes="(min-width: 1024px) 170px, 30vw" className="qs-pixelated scale-[1.35] object-contain transition-transform duration-500 group-hover:scale-[1.5]" />
        {product.compareAtLabel && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-rose-500/15 px-1.5 py-px text-[10px] font-bold text-rose-300 ring-1 ring-rose-400/30">{t.sale}</span>
        )}
        <span
          className={`absolute bottom-1.5 right-1.5 flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums transition-colors duration-300 ${
            qty ? "bg-emerald-400 text-black" : "bg-white text-black group-hover:bg-purple-200"
          }`}
          aria-hidden="true"
        >
          {qty ? `×${qty}` : <FontAwesomeIcon icon={faPlus} className="text-[10px]" />}
        </span>
      </span>
      <span className="mt-2 line-clamp-2 px-1 text-[13px] font-semibold leading-snug text-white">{product.name}</span>
      <span className="flex flex-wrap items-baseline gap-x-1.5 px-1 text-[12px] tabular-nums">
        <span className="font-semibold text-white/80">{product.priceLabel}</span>
        {product.compareAtLabel && <s className="text-white/30">{product.compareAtLabel}</s>}
      </span>
      {product.maxPerOrder != null && <span className="mt-0.5 px-1 text-[11px] font-medium text-amber-200/70">{fill(t.limit, { n: product.maxPerOrder })}</span>}
    </button>
  );
}

/** The demo shelf and a simulated purchase on the same cart: cart, Stripe Checkout, delivered in game. */
export default function Shop({ products, currency, t }) {
  const cart = useDemoCart();
  const { rows, total: subtotal } = cartView(cart, products);
  const empty = rows.length === 0;
  // What an empty cart offers to add, so the simulation always runs on the real cart.
  const suggestion = products.find((product) => product.id === "prod_mvp") ?? products[0];

  const [lastId, setLastId] = useState(suggestion?.id ?? null);
  const [chosenStep, setStep] = useState(0);
  const [nickname, setNickname] = useState("Steve");
  const [debounced, setDebounced] = useState("Steve");
  const [code, setCode] = useState("");
  const [paying, setPaying] = useState(false);
  const [paidFor, setPaidFor] = useState(null);
  const timer = useRef(0);
  const methods = METHODS[currency] ?? METHODS.USD;
  const [method, setMethod] = useState(0);
  // Emptying the cart on the payment page sends the player back to the cart.
  const step = chosenStep === 1 && empty && !paying ? 0 : chosenStep;

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(nickname), 350);
    return () => window.clearTimeout(id);
  }, [nickname]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const player = parseNickname(nickname);
  const codeValue = code.trim().toUpperCase();
  const discount = codeValue === DEMO_CODE.code ? Math.round(subtotal * DEMO_CODE.percent) / 100 : 0;
  const codeWrong = codeValue.length >= 3 && codeValue !== DEMO_CODE.code;
  const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  const amount = formatMoney(total, currency);
  const last = products.find((product) => product.id === lastId) ?? suggestion;

  const add = (product) => {
    if (!demoCart.add(product)) return;
    setLastId(product.id);
    // A new order starts at the cart, as in a real store.
    if (step === 2) {
      setPaidFor(null);
      setStep(0);
    }
  };

  const pay = () => {
    if (paying) return;
    setPaying(true);
    const order = { player, rows, amount, lines: cart };
    timer.current = window.setTimeout(() => {
      setPaying(false);
      setPaidFor(order);
      setStep(2);
      // A paid order empties the cart, as it does in a real store.
      demoCart.clear();
    }, 1500);
  };

  const restart = () => {
    window.clearTimeout(timer.current);
    if (paidFor && empty) demoCart.restore(paidFor.lines);
    setPaying(false);
    setPaidFor(null);
    setStep(0);
  };

  return (
    <div className="mx-auto mt-10 grid max-w-6xl gap-4 px-3 sm:mt-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-5">
      <div className="qs-shelf flex flex-col rounded-[22px] p-2.5 sm:p-3" data-reveal="up">
        <ul aria-label={t.products} className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {products.map((product) => (
            <li key={product.id}>
              <ProductCard product={product} qty={cart.find((line) => line.id === product.id)?.qty ?? 0} t={t} onAdd={add} />
            </li>
          ))}
        </ul>
        {last && (
          <p className="mt-2.5 flex items-center gap-2.5 rounded-xl bg-black/50 px-3 py-2.5 font-mono text-[11px] ring-1 ring-white/[0.07] sm:text-[12px]">
            <FontAwesomeIcon icon={faTerminal} className="shrink-0 text-[10px] text-white/30" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-emerald-300">{commandFor(last.id, player)}</span>
            <span className="hidden shrink-0 font-sans text-[11px] font-semibold text-white/35 sm:block">
              {last.name} · {t.runs}
            </span>
          </p>
        )}
        <p className="mt-auto flex items-start gap-2.5 px-1.5 pb-1 pt-3.5 text-[12px] font-medium leading-relaxed text-white/40">
          <FontAwesomeIcon icon={faFileImport} className="mt-[3px] shrink-0 text-[11px] text-white/30" aria-hidden="true" />
          {t.importNote}
        </p>
      </div>

      <div className="qs-sim relative flex flex-col overflow-hidden rounded-[22px]" data-reveal="up" style={{ "--d": "80ms" }}>
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3 sm:px-5">
          <ol className="flex items-center gap-1.5 text-[12px] font-semibold sm:gap-2" aria-label={t.eyebrow}>
            {t.steps.map((label, index) => (
              <li key={label} className="flex items-center gap-1.5 sm:gap-2" aria-current={index === step ? "step" : undefined}>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition-colors duration-500 ${
                    index < step ? "bg-emerald-400 text-black" : index === step ? "bg-white text-black" : "bg-white/10 text-white/40"
                  }`}
                >
                  {index < step ? <FontAwesomeIcon icon={faCheck} className="text-[9px]" aria-hidden="true" /> : index + 1}
                </span>
                <span className={`${index === step ? "text-white" : "sr-only sm:not-sr-only sm:text-white/40"}`}>{label}</span>
                {index < t.steps.length - 1 && <span className="h-px w-3 bg-white/15 sm:w-5" aria-hidden="true" />}
              </li>
            ))}
          </ol>
          <span className="shrink-0 rounded-full bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-amber-300 ring-1 ring-amber-400/20" title={t.simulated}>
            {t.simBadge}
          </span>
        </div>

        <div className="relative flex-1 sm:min-h-[26rem]">
          {step === 0 && empty && (
            <div key="empty" className="qs-sim-step grid h-full place-items-center content-center gap-4 p-8 text-center sm:min-h-[26rem]">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.05] text-white/40 ring-1 ring-white/10">
                <FontAwesomeIcon icon={faBagShopping} aria-hidden="true" />
              </span>
              <p className="text-[15px] font-semibold text-white/70">{t.empty}</p>
              {suggestion && (
                <button
                  type="button"
                  onClick={() => add(suggestion)}
                  className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-black transition-transform active:scale-[0.98] ${focusRing}`}
                >
                  <FontAwesomeIcon icon={faCartPlus} className="text-xs" aria-hidden="true" />
                  {fill(t.addSample, { product: suggestion.name })}
                </button>
              )}
            </div>
          )}

          {step === 0 && !empty && (
            <div key="cart" className="qs-sim-step grid gap-4 p-4 sm:p-5">
              <ul className="grid gap-1.5" aria-live="polite">
                {rows.map((row) => (
                  <li key={row.id} className="qs-cart-line flex items-center gap-3 rounded-xl bg-white/[0.03] py-1.5 pl-1.5 pr-2 ring-1 ring-white/[0.06]">
                    <span className="relative h-9 w-12 shrink-0 overflow-hidden rounded-lg bg-black/30">
                      <Image src={row.icon} alt="" fill sizes="96px" className="qs-pixelated scale-[1.5] object-contain" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                      {row.name}
                      {row.qty > 1 && <span className="ml-1.5 text-white/40">×{row.qty}</span>}
                    </span>
                    <span className="text-sm font-semibold text-white/80 tabular-nums">{formatMoney(row.lineTotal, currency)}</span>
                    <button
                      type="button"
                      onClick={() => demoCart.remove(row.id)}
                      aria-label={`${t.remove} ${row.name}`}
                      className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/35 hover:bg-white/[0.06] hover:text-white ${focusRing}`}
                    >
                      <FontAwesomeIcon icon={faXmark} className="text-xs" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
              <label className="grid gap-2">
                <span className="text-xs font-semibold text-white/50">{t.username}</span>
                <span className="flex items-center gap-3">
                  <Avatar nickname={debounced} />
                  <input
                    value={nickname}
                    onChange={(event) => setNickname(event.target.value.replace(/\s/g, ""))}
                    maxLength={16}
                    aria-invalid={!player}
                    aria-describedby="sim-nick-help"
                    className={`h-11 w-full rounded-xl border bg-white/[0.04] px-3.5 font-mono text-sm text-white transition-colors focus:bg-white/[0.06] ${player ? "border-white/10 focus:border-purple-400/60" : "border-rose-400/50"} ${focusRing}`}
                  />
                </span>
                <span id="sim-nick-help" className={`text-[11px] font-medium ${player ? "text-white/35" : "text-rose-300"}`}>
                  {t.usernameHelp}
                </span>
              </label>
              <label className="grid gap-2">
                <span className="text-xs font-semibold text-white/50">
                  {t.promo} <span className="font-medium text-white/30">· {t.optional}</span>
                </span>
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  maxLength={24}
                  placeholder={DEMO_CODE.code}
                  className={`h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 font-mono text-sm uppercase text-white placeholder:text-white/20 focus:border-purple-400/60 focus:bg-white/[0.06] ${focusRing}`}
                />
                {discount > 0 && (
                  <span className="text-[11px] font-semibold text-emerald-300">
                    −{DEMO_CODE.percent}% · −{formatMoney(discount, currency)}
                  </span>
                )}
                {codeWrong && <span className="text-[11px] font-medium text-white/35">{fill(t.promoHint, { code: DEMO_CODE.code })}</span>}
              </label>
              <div className="mt-1 flex items-center justify-between gap-4">
                <p>
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/35">{t.total}</span>
                  <span className="text-xl font-semibold text-white tabular-nums">{amount}</span>
                </p>
                <button
                  type="button"
                  disabled={!player}
                  onClick={() => setStep(1)}
                  className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-black transition-[transform,opacity] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
                >
                  {t.continue}
                  <FontAwesomeIcon icon={faArrowRight} className="text-[11px]" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div key="pay" className="qs-sim-step grid h-full sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div className="border-b border-white/[0.07] bg-white/[0.02] p-4 sm:border-b-0 sm:border-r sm:p-5">
                <p className="flex items-center gap-2 text-xs font-semibold text-white/45">
                  <FontAwesomeIcon icon={faStripe} className="text-xl text-[#a5a0ff]" aria-hidden="true" />
                  Blockhaven Network
                </p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-white tabular-nums">{amount}</p>
                <ul className="mt-5 grid gap-2.5 text-[13px]">
                  {rows.map((row) => (
                    <li key={row.id} className="flex justify-between gap-3 font-medium text-white/70">
                      <span className="truncate">
                        {row.name}
                        {row.qty > 1 && ` ×${row.qty}`}
                      </span>
                      <span className="tabular-nums">{formatMoney(row.lineTotal, currency)}</span>
                    </li>
                  ))}
                  {discount > 0 && (
                    <li className="flex justify-between gap-3 font-medium text-emerald-300">
                      <span>{DEMO_CODE.code}</span>
                      <span className="tabular-nums">−{formatMoney(discount, currency)}</span>
                    </li>
                  )}
                </ul>
                <p className="mt-5 flex items-center gap-2 text-[11px] font-medium text-white/35">
                  <Avatar nickname={player} size={18} />
                  {player}
                </p>
              </div>
              <div className="grid content-start gap-4 p-4 sm:p-5">
                <div className="grid gap-1.5">
                  <span className="text-xs font-semibold text-white/50">{t.email}</span>
                  <p className="flex h-10 items-center rounded-lg bg-white/[0.04] px-3 text-sm text-white/70 ring-1 ring-white/10">{(player ?? "steve").toLowerCase()}@example.com</p>
                </div>
                <div className="grid gap-1.5">
                  <span className="text-xs font-semibold text-white/50">{t.method}</span>
                  <div role="group" aria-label={t.method} className="grid grid-cols-3 gap-1.5">
                    {methods.map((name, index) => (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={method === index}
                        onClick={() => setMethod(index)}
                        className={`flex h-12 cursor-pointer flex-col items-start justify-center rounded-lg px-2.5 text-left text-[12px] font-semibold transition-colors ${
                          method === index ? "bg-white/[0.08] text-white ring-2 ring-purple-400/70" : "bg-white/[0.03] text-white/55 ring-1 ring-white/10 hover:text-white"
                        } ${focusRing}`}
                      >
                        {index === 0 && <FontAwesomeIcon icon={faCreditCard} className="mb-1 text-[11px]" aria-hidden="true" />}
                        {index === 0 ? t.card : name}
                      </button>
                    ))}
                  </div>
                  {method === 0 && <p className="flex h-10 items-center gap-2 rounded-lg bg-white/[0.04] px-3 font-mono text-[13px] text-white/70 ring-1 ring-white/10">{t.cardShown}</p>}
                  <p className="text-[11px] font-medium text-white/35">{t.stripeNote}</p>
                </div>
                <button
                  type="button"
                  onClick={pay}
                  disabled={paying}
                  className={`relative inline-flex h-12 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#635bff] text-[15px] font-semibold text-white transition-[filter] hover:brightness-110 disabled:cursor-wait ${focusRing}`}
                >
                  {paying ? (
                    <>
                      <span className="qs-spinner" aria-hidden="true" />
                      {t.paying}
                    </>
                  ) : (
                    <>
                      <FontAwesomeIcon icon={faLock} className="text-xs" aria-hidden="true" />
                      {fill(t.pay, { amount })}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  disabled={paying}
                  className={`inline-flex w-fit cursor-pointer items-center gap-1.5 rounded text-xs font-semibold text-white/45 hover:text-white disabled:cursor-wait ${focusRing}`}
                >
                  <FontAwesomeIcon icon={faArrowLeft} className="text-[10px]" aria-hidden="true" />
                  {t.back}
                </button>
              </div>
            </div>
          )}

          {step === 2 && paidFor && (
            <div key="done" className="qs-sim-step grid gap-4 p-4 sm:p-5" role="status">
              <div className="flex items-center gap-3 rounded-xl bg-[#635bff]/10 p-3 ring-1 ring-[#635bff]/30">
                <span className="qs-sim-check flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-black">
                  <FontAwesomeIcon icon={faCheck} aria-hidden="true" />
                </span>
                <p className="min-w-0 flex-1 text-[15px] font-semibold text-white">{t.paid}</p>
                <p className="text-[15px] font-semibold text-emerald-300 tabular-nums">{paidFor.amount}</p>
              </div>
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40">
                <FontAwesomeIcon icon={faServer} className="text-[10px]" aria-hidden="true" />
                {t.server}
              </p>
              <div className="qs-mc-chat rounded-xl p-3.5 font-mono text-[12px] leading-relaxed sm:text-[13px]">
                {paidFor.rows.map((row, index) => (
                  <p key={row.id} className="qs-sim-line" style={{ "--i": index }}>
                    <span className="text-[#ffaa00]">[Server]</span>{" "}
                    <span className="text-[#55ff55]">{fill(t.chat, { player: paidFor.player, product: row.name })}</span>
                  </p>
                ))}
              </div>
              <div className="rounded-xl bg-black/60 p-3.5 font-mono text-[11px] leading-relaxed ring-1 ring-white/[0.07] sm:text-[12px]">
                <p className="mb-1.5 font-sans text-[11px] font-semibold text-white/40">{t.console}</p>
                {paidFor.rows.map((row, index) => (
                  <p key={row.id} className="qs-sim-line flex items-start gap-2 text-emerald-300" style={{ "--i": index + paidFor.rows.length }}>
                    <span className="text-white/30">&gt;</span>
                    <span className="min-w-0 break-all">{commandFor(row.id, paidFor.player)}</span>
                  </p>
                ))}
              </div>
              <button
                type="button"
                onClick={restart}
                className={`inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white/55 hover:bg-white/[0.05] hover:text-white ${focusRing}`}
              >
                <FontAwesomeIcon icon={faRotateRight} className="text-[10px]" aria-hidden="true" />
                {t.again}
              </button>
            </div>
          )}
        </div>
        <p className="border-t border-white/[0.07] px-5 py-3 text-center text-[11px] font-medium text-white/35">{t.simulated}</p>
      </div>
    </div>
  );
}
