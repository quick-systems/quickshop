"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faApple, faStripe } from "@fortawesome/free-brands-svg-icons";
import { faBagShopping, faCheck, faCreditCard, faLock, faTerminal } from "@fortawesome/free-solid-svg-icons";

// One purchase, told in five beats: browse, add to cart, name the player, pay on Stripe, delivered in game.
const BEATS = [1500, 1500, 2300, 2600, 3200];
const PICK = "prod_mvp";
const BUYER = "Steve";
const METHODS = [
  { id: "card", label: "Card", icon: faCreditCard },
  { id: "blik", label: "BLIK" },
  { id: "apple", label: "Pay", icon: faApple },
];

const subscribeMotion = (notify) => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const reducedNow = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// The server and reduced motion show the whole story at once.
const reducedOnServer = () => true;

function useStory(ref) {
  const still = useSyncExternalStore(subscribeMotion, reducedNow, reducedOnServer);
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node || still) return undefined;

    let timer = 0;
    let visible = false;
    let current = 0;

    const step = () => {
      window.clearTimeout(timer);
      if (!visible) return;
      timer = window.setTimeout(() => {
        current = (current + 1) % BEATS.length;
        setBeat(current);
        step();
      }, BEATS[current]);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && !document.hidden;
        if (visible) step();
        else window.clearTimeout(timer);
      },
      { threshold: 0.25 },
    );
    observer.observe(node);

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [ref, still]);

  return { beat: still ? BEATS.length - 1 : beat, still };
}

function Typed({ text, on }) {
  const [count, setCount] = useState(on ? 0 : text.length);
  useEffect(() => {
    if (!on) return undefined;
    let shown = 0;
    const timer = window.setInterval(() => {
      shown += 1;
      setCount(shown);
      if (shown >= text.length) window.clearInterval(timer);
    }, 110);
    return () => window.clearInterval(timer);
  }, [on, text]);
  return (
    <span className={on && count < text.length ? "qs-caret" : ""}>{text.slice(0, count)}</span>
  );
}

function ProductCard({ product, picked, added }) {
  return (
    <div
      className={`relative flex flex-col overflow-hidden rounded-xl border bg-[#15151b] transition-[border-color,box-shadow,transform] duration-500 ${
        picked ? "border-purple-400/60 shadow-[0_0_0_1px_rgba(168,85,247,0.35),0_20px_40px_-16px_rgba(147,51,234,0.6)] -translate-y-0.5" : "border-white/[0.07]"
      }`}
    >
      <div className="relative aspect-[2/1] overflow-hidden bg-[radial-gradient(circle_at_50%_40%,rgba(168,85,247,0.22),transparent_65%)]">
        {product.art && (
          <Image src={product.art} alt="" fill sizes="(min-width: 1024px) 200px, 40vw" className={`object-contain transition-transform duration-700 [image-rendering:pixelated] ${picked ? "scale-110" : "scale-100"}`} />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2.5 sm:p-3">
        <p className="truncate text-[11px] font-bold text-white sm:text-[13px]">{product.name}</p>
        <p className="text-[11px] font-semibold text-purple-300 sm:text-xs">{product.price}</p>
        <span
          className={`mt-1.5 inline-flex h-6 items-center justify-center gap-1 rounded-md text-[10px] font-bold transition-colors duration-300 sm:h-7 sm:text-[11px] ${
            added ? "bg-emerald-500/15 text-emerald-300" : picked ? "bg-purple-500 text-white" : "bg-[#611aa8] text-white/90"
          }`}
        >
          {added ? (
            <>
              <FontAwesomeIcon icon={faCheck} className="text-[9px]" /> In cart
            </>
          ) : (
            "Add to cart"
          )}
        </span>
      </div>
    </div>
  );
}

function Storefront({ catalog, beat, still }) {
  const pickedOn = !still && beat >= 1;
  const added = still || beat >= 1;
  const active = catalog.categories[0] ?? null;
  const visible = catalog.products.slice(0, 6);
  return (
    <div className="relative overflow-hidden rounded-[1.1rem] border border-white/10 bg-[#0b0b0f] shadow-[0_50px_100px_-40px_rgba(0,0,0,0.9),0_0_0_1px_rgba(0,0,0,0.6)]">
      <div className="flex items-center gap-3 border-b border-white/[0.06] bg-white/[0.02] px-3 py-2.5 sm:px-4">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        </span>
        <span className="mx-auto flex min-w-0 items-center gap-2 rounded-md border border-white/[0.06] bg-black/40 px-3 py-1 font-mono text-[10px] text-white/45 sm:text-[11px]">
          <FontAwesomeIcon icon={faLock} className="text-[8px] text-emerald-400/80" aria-hidden="true" />
          <span className="truncate">store.blockhaven.example</span>
        </span>
        <span className="w-10" aria-hidden="true" />
      </div>

      <div className="relative px-3 pb-4 pt-5 sm:px-6 sm:pb-6 sm:pt-7">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_50%_0%,rgba(97,26,168,0.45),transparent_70%)]" />
        <div className="relative flex flex-col items-center text-center">
          <Image src="/logo.png" width={44} height={44} alt="" className="h-9 w-9 sm:h-11 sm:w-11" />
          <p className="mt-2 text-base font-black tracking-[-0.02em] text-white sm:text-xl">{catalog.shop.name}</p>
          {catalog.shop.address && (
            <p className="mt-1.5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-semibold text-white/60 sm:text-[11px]">
              <span className="qs-ping h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {catalog.online != null ? `${catalog.online} online` : "Online"} · {catalog.shop.address}
            </p>
          )}
        </div>

        <div className="relative mt-4 flex justify-center gap-1.5 sm:mt-5">
          {["All items", ...catalog.categories].slice(0, 4).map((name, index) => (
            <span
              key={name}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold sm:text-[11px] ${
                index === 0 ? "bg-[#611aa8] text-white" : "border border-white/[0.08] text-white/50"
              } ${index > 2 ? "hidden sm:inline" : ""}`}
            >
              {name}
            </span>
          ))}
        </div>

        <div className="relative mt-4 grid grid-cols-2 gap-2 sm:mt-5 sm:grid-cols-3 sm:gap-3">
          {visible.map((product, index) => (
            <div key={product.id} className={index > 3 ? "hidden sm:block" : ""}>
              <ProductCard product={product} picked={pickedOn && product.id === PICK && beat < 2} added={added && product.id === PICK} />
            </div>
          ))}
        </div>

        <span
          className={`absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#611aa8] text-sm text-white shadow-[0_10px_30px_-8px_rgba(147,51,234,0.9)] transition-transform duration-500 sm:bottom-5 sm:right-5 ${
            !still && beat === 1 ? "scale-110" : "scale-100"
          }`}
          aria-hidden="true"
        >
          <FontAwesomeIcon icon={faBagShopping} />
          <span className={`absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[9px] font-black text-[#611aa8] transition-transform duration-300 ${added ? "scale-100" : "scale-0"}`}>
            1
          </span>
        </span>
        {active && <span className="sr-only">{active}</span>}
      </div>
    </div>
  );
}

function NameCard({ on, still }) {
  return (
    <div className="qs-glass w-56 rounded-2xl p-4 sm:w-64">
      <p className="text-sm font-black text-white">Almost there</p>
      <p className="mt-0.5 text-[11px] font-medium text-white/45">Who gets the item?</p>
      <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-white/40">Minecraft username</p>
      <div className="mt-1.5 flex h-9 items-center gap-2 rounded-lg border border-purple-500/50 bg-black/40 px-2.5 text-sm font-semibold text-white">
        <span className="h-5 w-5 rounded-[3px] bg-[linear-gradient(135deg,#7c5a3a,#3b2a1a)]" aria-hidden="true" />
        <Typed key={on ? "typing" : "still"} text={BUYER} on={on && !still} />
      </div>
      <div className="mt-3 flex h-8 items-center justify-center rounded-lg bg-[#611aa8] text-xs font-bold text-white">Continue to payment</div>
    </div>
  );
}

function StripeCard({ beat, still }) {
  const paid = still || beat >= 4;
  const paying = !still && beat === 3;
  // While paying, the buyer first lands on Card and then picks BLIK.
  const [method, setMethod] = useState(paying ? 0 : 1);
  useEffect(() => {
    if (!paying) return undefined;
    const timer = window.setTimeout(() => setMethod(1), 700);
    return () => window.clearTimeout(timer);
  }, [paying]);

  return (
    <div className="qs-glass w-60 rounded-2xl p-4 sm:w-72">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[11px] font-bold text-white/70">
          <FontAwesomeIcon icon={faStripe} className="text-2xl text-[#8f84ff]" aria-hidden="true" />
          <span className="sr-only">Stripe</span>
          Checkout
        </span>
        <span className="font-mono text-[10px] text-white/35">Blockhaven Network</span>
      </div>
      <div className="mt-3 flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2">
        <span className="text-xs font-semibold text-white/80">MVP rank</span>
        <span className="text-xs font-bold text-white">$9.99</span>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        {METHODS.map((item, index) => (
          <span
            key={item.id}
            className={`flex h-8 items-center justify-center gap-1 rounded-lg border text-[11px] font-bold transition-colors duration-300 ${
              index === method ? "border-[#8f84ff] bg-[#8f84ff]/15 text-white" : "border-white/10 text-white/50"
            }`}
          >
            {item.icon && <FontAwesomeIcon icon={item.icon} className="text-[10px]" aria-hidden="true" />}
            {item.label}
          </span>
        ))}
      </div>
      <div
        className={`mt-3 flex h-9 items-center justify-center gap-2 rounded-lg text-xs font-bold transition-colors duration-500 ${
          paid ? "bg-emerald-500 text-white" : "bg-[#635bff] text-white"
        }`}
      >
        {paid ? (
          <>
            <FontAwesomeIcon icon={faCheck} className="qs-mark text-[11px]" /> Paid on your Stripe account
          </>
        ) : (
          "Pay $9.99"
        )}
      </div>
    </div>
  );
}

function DeliveryCard() {
  return (
    <div className="qs-glass w-64 rounded-2xl p-4 sm:w-72">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[11px] font-bold text-white/70">
          <span className="qs-slot qs-slot-accent h-6 w-6 text-[10px]" aria-hidden="true">
            <FontAwesomeIcon icon={faTerminal} />
          </span>
          Server console
        </span>
        <span className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" /> Delivered
        </span>
      </div>
      <div className="mt-3 space-y-1 rounded-lg border border-white/[0.06] bg-black/50 p-2.5 font-mono text-[10px] leading-relaxed sm:text-[11px]">
        <p className="text-white/40">Order · MVP rank · {BUYER}</p>
        <p className="text-purple-300">&gt; lp user {BUYER} parent add mvp</p>
        <p className="flex items-center gap-1.5 text-emerald-300">
          <FontAwesomeIcon icon={faCheck} className="text-[9px]" aria-hidden="true" /> Ran on the server
        </p>
      </div>
    </div>
  );
}

export default function HeroVisual({ catalog }) {
  const ref = useRef(null);
  const { beat, still } = useStory(ref);
  const show = (from) => still || beat >= from;
  const focus = (at) => still || beat === at;

  const layer = (visible, current) =>
    `transition-[opacity,transform,filter] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
      visible ? (current ? "opacity-100 translate-y-0 blur-0" : "opacity-100 translate-y-0 blur-0 scale-[0.97] brightness-75") : "pointer-events-none opacity-0 translate-y-4 blur-[6px]"
    }`;

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-[58rem]">
      <div aria-hidden="true" className="pointer-events-none absolute -inset-x-10 -top-10 bottom-0 bg-[radial-gradient(ellipse_at_50%_30%,rgba(147,51,234,0.28),transparent_65%)] blur-2xl" />

      <figure className="qs-scroll-tilt relative">
        <figcaption className="sr-only">
          An example quickshop store for the demo server Blockhaven Network. A player adds the MVP rank to the cart, types their
          Minecraft username, pays on Stripe Checkout, and the plugin runs the rank command on the server.
        </figcaption>
        <div className="relative" data-tilt="3">
          <Storefront catalog={catalog} beat={beat} still={still} />
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className={`absolute -left-3 bottom-[6%] sm:-left-10 lg:-left-16 ${layer(show(2), focus(2))}`}>
            <div className="qs-float" style={{ "--d": "0ms" }}>
              <NameCard on={beat === 2} still={still} />
            </div>
          </div>
          <div className={`absolute -right-3 top-[30%] sm:-right-10 lg:-right-20 ${layer(show(3), focus(3))}`}>
            <div className="qs-float" style={{ "--d": "1200ms" }}>
              <StripeCard key={!still && beat === 3 ? "paying" : "idle"} beat={beat} still={still} />
            </div>
          </div>
          <div className={`absolute -top-6 right-[4%] sm:-top-10 sm:right-[12%] ${layer(show(4), focus(4))}`}>
            <div className="qs-float" style={{ "--d": "2400ms" }}>
              <DeliveryCard />
            </div>
          </div>
        </div>
      </figure>
      <p className="mt-6 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-white/30">
        Illustration with the demo catalog · Blockhaven Network is not a real server
      </p>
    </div>
  );
}
