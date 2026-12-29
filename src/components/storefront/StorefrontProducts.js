"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatMoney, minimumOrder } from "@/lib/currencies";
import { legalLanguage } from "@/lib/locales";
import { NICKNAME_MESSAGE, parseNickname } from "@/lib/nickname";
import { storefrontMessage, storefrontStrings } from "@/lib/storefront-i18n";
import {
  SORTS,
  addToCart,
  belowMinimum,
  canAddMore,
  cartItems,
  cartKey,
  cartLines,
  cartStorageKey,
  clockText,
  cleanCart,
  isAddable,
  isSoldOut,
  parseStoredCart,
  productUnits,
  removeLine,
  removeOne,
  searchProducts,
  serializeCart,
  sortProducts,
  splitCartKey,
  timeLeft,
} from "@/lib/storefront-cart";
import { BundleIncludes, ProductBadges, StockNote } from "@/components/storefront/ProductFacts";
import { resetOnPageShow } from "@/lib/stripe-redirect";
import { productImage } from "@/lib/product-image";

// The same function on every render, so the cart takes focus once when it opens and not again on every change in it.
function focusOnOpen(node) {
  node?.focus({ preventScroll: true });
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Tab and Shift+Tab go round the top open layer instead of leaving it for the store behind. */
function keepFocusInside(event) {
  const layers = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
  const layer = layers[layers.length - 1];
  if (!layer) return;
  const items = [...layer.querySelectorAll(FOCUSABLE)].filter((node) => node.getClientRects().length > 0);
  if (!items.length) {
    event.preventDefault();
    layer.focus({ preventScroll: true });
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!layer.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && (active === first || active === layer)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

const SORT_LABELS = { featured: "sortFeatured", newest: "sortNewest", priceAsc: "sortPriceAsc", priceDesc: "sortPriceDesc" };

// A store with only a few products needs no search or sort.
const TOOLBAR_FROM = 4;

/**
 * Time left in a sale, counted down to its absolute end. It ticks every second only while it is on screen and the
 * tab is visible; with reduced motion it drops the seconds and ticks every half minute. The first render on the
 * server and in the browser can differ by a second, which is expected, so that text skips the hydration check.
 */
function SaleCountdown({ endsAt, locale }) {
  const t = storefrontStrings(locale);
  const node = useRef(null);
  const [now, setNow] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(true);

  useEffect(() => {
    const element = node.current;
    if (!element) return undefined;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    setSeconds(!still);
    let timer = null;
    let onScreen = typeof IntersectionObserver !== "function";
    const tick = () => setNow(Date.now());
    const sync = () => {
      const run = onScreen && document.visibilityState === "visible";
      if (run && !timer) {
        tick();
        timer = setInterval(tick, still ? 30000 : 1000);
      } else if (!run && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    const observer = onScreen
      ? null
      : new IntersectionObserver(([entry]) => {
          onScreen = entry.isIntersecting;
          sync();
        });
    observer?.observe(element);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer?.disconnect();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const left = timeLeft(endsAt, now);
  if (!left) {
    return (
      <p className="qs-countdown" ref={node}>
        {t("saleEnded")}
      </p>
    );
  }
  const text = `${left.days > 0 ? `${t("countdownDays", { count: left.days })} ` : ""}${clockText(left, { seconds })}`;
  return (
    <p className="qs-countdown" ref={node}>
      {t("saleEndsIn")}{" "}
      <time dateTime={endsAt} suppressHydrationWarning>
        {text}
      </time>
    </p>
  );
}

export default function StorefrontProducts({
  shopId,
  products: listed,
  catalog = null,
  categories = [],
  currency,
  initiallyPaid = false,
  showCategories = true,
  navigation = "cards",
  showPriceBadge = false,
  preview = false,
  locale = "en",
  single = false,
}) {
  const t = storefrontStrings(locale);
  const hasCategories = categories.length > 0;
  // Keep the order of these first states: tests open the checkout and the portal layer by their position.
  const [mode, setMode] = useState(null);
  const [cart, setCart] = useState({});
  const [drawer, setDrawer] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [nickname, setNickname] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [paid] = useState(initiallyPaid);

  const [redeemOpen, setRedeemOpen] = useState(false);
  const [vCode, setVCode] = useState("");
  const [vNick, setVNick] = useState("");
  const [vBusy, setVBusy] = useState(false);
  const [vErr, setVErr] = useState(null);
  const [vDone, setVDone] = useState(null);
  const [layer, setLayer] = useState(null);
  const [closing, setClosing] = useState(null);
  const [gone, setGone] = useState([]);
  const [notice, setNotice] = useState(null);

  const [picked, setPicked] = useState({});
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [promo, setPromo] = useState(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoNote, setPromoNote] = useState(null);
  const [restored, setRestored] = useState(false);
  const [stockNow, setStockNow] = useState({});

  const anchor = useRef(null);
  const closeTimer = useRef(null);

  useEffect(() => () => clearTimeout(closeTimer.current), []);
  useEffect(() => resetOnPageShow(() => setBusy(false)), []);
  const dialogId = useId();

  const close = (name, setter) => {
    clearTimeout(closeTimer.current);
    const root = anchor.current?.closest(".qs-store");
    const still = root?.getAttribute("data-motion") === "none" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (still) {
      setClosing(null);
      setter(false);
      return;
    }
    setClosing(name);
    closeTimer.current = setTimeout(() => {
      setClosing(null);
      setter(false);
    }, 200);
  };

  const overlayOpen = drawer || checkout || redeemOpen;
  // While the cart, checkout or voucher layer is open, Escape closes the top one, Tab stays inside it and the page
  // behind it stays still, so a swipe inside the layer never scrolls the store underneath.
  useEffect(() => {
    if (!overlayOpen) return undefined;
    const html = document.documentElement;
    const previous = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Tab") {
        keepFocusInside(event);
        return;
      }
      if (event.key !== "Escape") return;
      if (redeemOpen) close("redeem", setRedeemOpen);
      else if (checkout) close("checkout", setCheckout);
      else if (drawer) close("drawer", setDrawer);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  });

  const redeem = async () => {
    if (vBusy) return;
    if (!vNick.trim() || !vCode.trim()) {
      setVErr(t("enterUsernameAndVoucher"));
      return;
    }
    if (!parseNickname(vNick)) {
      setVErr(storefrontMessage(locale, NICKNAME_MESSAGE));
      return;
    }
    if (preview) {
      setVErr(t("vouchersPreview"));
      return;
    }
    setVBusy(true);
    setVErr(null);
    try {
      const res = await fetch(`/api/storefront/${shopId}/redeem`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: vCode.trim(), nickname: vNick.trim(), locale }),
      });
      const data = await res.json();
      if (data.error) setVErr(data.message);
      else {
        setVDone(data.product);
        setVCode("");
      }
    } catch {
      setVErr(t("redeemFailed"));
    }
    setVBusy(false);
  };

  // Every product on sale, even where the page shows only one (a product page), so the cart can hold the others.
  // Stock checkout reported as lower than the page showed replaces the page's figure.
  const byId = useMemo(() => {
    const all = catalog ?? listed;
    return Object.fromEntries(all.map((p) => [p.id, p.id in stockNow ? { ...p, stockLeft: stockNow[p.id] } : p]));
  }, [catalog, listed, stockNow]);
  const products = useMemo(
    () => (gone.length ? listed.filter((p) => !gone.includes(p.id)) : listed).map((p) => byId[p.id] ?? p),
    [listed, gone, byId]
  );

  const counts = useMemo(() => {
    const m = {};
    for (const p of products) if (p.categoryId) m[p.categoryId] = (m[p.categoryId] || 0) + 1;
    return m;
  }, [products]);

  useEffect(() => {
    setLayer(anchor.current?.closest(".qs-store")?.querySelector(":scope > .qs-layer > .qs-portal") ?? null);
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("paid") === "1") {
      const url = new URL(window.location.href);
      url.searchParams.delete("paid");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  // The cart lives in this browser per shop, so it survives a reload or a visit to a product page. What comes back
  // is checked against the products on sale now; a paid order empties it. Previews never touch it.
  useEffect(() => {
    if (preview) return;
    const key = cartStorageKey(shopId);
    try {
      if (initiallyPaid) window.localStorage.removeItem(key);
      else {
        const saved = cleanCart(parseStoredCart(window.localStorage.getItem(key)), byId);
        // Storage is read after hydration, so the server markup and the first browser render stay the same.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (Object.keys(saved).length) setCart(saved);
      }
    } catch {
      // Storage can be blocked or full; the cart then lasts as long as the page.
    }
    setRestored(true);
    // Read once on load: later changes to the product list are handled where they happen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restored || preview) return;
    try {
      const key = cartStorageKey(shopId);
      if (Object.keys(cart).length) window.localStorage.setItem(key, serializeCart(cart));
      else window.localStorage.removeItem(key);
    } catch {
      // Same as above: without storage the cart is not kept.
    }
  }, [cart, restored, preview, shopId]);

  const money = (value) => formatMoney(value, currency);
  const { lines, subtotal, units: count } = cartLines(cart, byId);
  const total = subtotal;
  const short = belowMinimum(cart, byId);
  const cartSignature = serializeCart(cart);
  const promoApplied = promo && promo.signature === cartSignature && promo.code === code.trim().toUpperCase() ? promo : null;

  const add = (id, variantId = null) => setCart((c) => addToCart(c, byId[id], variantId));
  const dec = (key) => setCart((c) => removeOne(c, byId[splitCartKey(key).productId], key));
  const remove = (key) => setCart((c) => removeLine(c, key));

  const changeCode = (value) => {
    setCode(value.toUpperCase());
    setPromoNote(null);
  };

  // Checks the code against the cart before payment. A store without the preview yet (or any answer that is not
  // JSON) keeps the code for checkout, which checks it anyway.
  const applyPromo = async () => {
    const value = code.trim().toUpperCase();
    if (!value || promoBusy || !lines.length) return;
    if (preview) {
      setPromoNote({ error: true, text: t("promoPreview") });
      return;
    }
    setPromoBusy(true);
    setPromoNote(null);
    try {
      const res = await fetch(`/api/storefront/${shopId}/promo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: value, items: cartItems(cart), nickname: nickname.trim() || undefined, locale }),
      });
      const data = await res.json().catch(() => null);
      if (!data || typeof data !== "object") {
        setPromo(null);
        setPromoNote({ error: false, text: t("codeAtPayment") });
      } else if (data.valid === true) {
        setPromo({
          code: value,
          signature: cartSignature,
          discountLabel: typeof data.discountLabel === "string" ? data.discountLabel : null,
          discount: typeof data.discount === "string" ? data.discount : null,
          totalAfter: typeof data.totalAfter === "string" ? data.totalAfter : null,
        });
        setPromoNote({ error: false, text: t("codeApplied", { code: value }) });
      } else {
        setPromo(null);
        setPromoNote({ error: true, text: data.message || t("promoFailed") });
      }
    } catch {
      setPromoNote({ error: true, text: t("promoFailed") });
    }
    setPromoBusy(false);
  };

  // Takes products (or single options) checkout no longer sells out of the cart, and off the page when the whole
  // product is gone. Entries are product ids, or { product_id, variant_id } for an option that was removed.
  const dropUnavailable = (entries) => {
    const ids = new Set();
    const keys = new Set();
    for (const entry of entries) {
      if (typeof entry === "string") ids.add(entry);
      else if (entry && typeof entry.product_id === "string") {
        if (entry.variant_id) keys.add(cartKey(entry.product_id, entry.variant_id));
        else ids.add(entry.product_id);
      }
    }
    const names = [...new Set(Object.keys(cart).filter((key) => ids.has(splitCartKey(key).productId) || keys.has(key)).map((key) => byId[splitCartKey(key).productId]?.name).filter(Boolean))];
    const left = Object.keys(cart).filter((key) => !ids.has(splitCartKey(key).productId) && !keys.has(key));
    if (ids.size) setGone((current) => [...new Set([...current, ...ids])]);
    setCart((c) => Object.fromEntries(Object.entries(c).filter(([key]) => !ids.has(splitCartKey(key).productId) && !keys.has(key))));
    return { names, left };
  };

  const pay = async () => {
    if (busy) return;
    if (!nickname.trim()) {
      setError(t("enterUsername"));
      return;
    }
    if (!parseNickname(nickname)) {
      setError(storefrontMessage(locale, NICKNAME_MESSAGE));
      return;
    }
    if (short.length) {
      setError(t("belowMinimum", { product: short[0].product.name, count: short[0].min }));
      return;
    }
    if (preview) {
      setError(t("checkoutPreview"));
      return;
    }
    setBusy(true);
    setError(null);
    const items = cartItems(cart);
    try {
      const res = await fetch(`/api/storefront/${shopId}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, nickname: nickname.trim(), code: code.trim(), locale, currency }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      if (Array.isArray(data.unavailable) && data.unavailable.length) {
        const { names, left } = dropUnavailable(data.unavailable);
        const text = t("unavailableRemoved", { products: names.join(", ") || t("yourItem") });
        if (left.length) {
          setError(text);
        } else {
          setCheckout(false);
          setNotice(text);
        }
        setBusy(false);
        return;
      }
      // Less stock than the cart holds ({ product_id, left }): the page takes the new count, the cart drops to what
      // is left (a sold out product leaves it) and the server's message says why. When the short product is a
      // bundle part rather than a cart line, only the message applies.
      const left = Number(data.left);
      if (typeof data.product_id === "string" && Number.isInteger(left) && left >= 0) {
        if (byId[data.product_id]) {
          const updated = { ...byId, [data.product_id]: { ...byId[data.product_id], stockLeft: left } };
          setStockNow((current) => ({ ...current, [data.product_id]: left }));
          setCart((c) => cleanCart(c, updated));
        }
        setError(data.message || t("stockChanged"));
        setBusy(false);
        return;
      }
      setError(data.message || t("checkoutFailed"));
    } catch {
      setError(t("checkoutFailed"));
    }
    setBusy(false);
  };

  const priceText = (p, chosen) => (chosen ? chosen.priceLabel : p.fromPrice ? t("fromPrice", { price: p.priceLabel }) : p.priceLabel);

  const stepper = (p, key, units) => (
    <div className="qs-add">
      <div className="qs-qty" role="group" aria-label={t("quantity")}>
        <button onClick={() => dec(key)} aria-label={t("removeOne")}>-</button>
        <span aria-live="polite">{cart[key]}</span>
        <button onClick={() => add(p.id, splitCartKey(key).variantId)} disabled={!canAddMore(p, units)} aria-label={t("addOne")}>+</button>
      </div>
    </div>
  );

  const optionPicker = (p, variants, chosen, place, soldOut) =>
    variants.length > 0 ? (
      <fieldset className="qs-variants" disabled={soldOut}>
        <legend className="qs-variant-label">{p.variantLabel ?? t("chooseOption")}</legend>
        {variants.map((v) => (
          <label key={v.id} className={`qs-variant${chosen?.id === v.id ? " active" : ""}`}>
            <input
              type="radio"
              className="qs-variant-input"
              name={`${dialogId}-${place}-${p.id}`}
              value={v.id}
              checked={chosen?.id === v.id}
              onChange={() => setPicked((current) => ({ ...current, [p.id]: v.id }))}
            />
            <span className="qs-variant-name">{v.name}</span>
            <span className="qs-variant-price">
              {v.compareAtLabel && <s className="qs-card-was">{v.compareAtLabel}</s>}
              {v.priceLabel}
            </span>
          </label>
        ))}
      </fieldset>
    ) : null;

  // The buy panel of a product page: options, then "Buy now" (straight to checkout) and "Add to cart"; once the
  // product is in the cart, its quantity and the way to checkout. The name, price and picture are server markup.
  const buyPanel = (p) => {
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const chosen = variants.length ? variants.find((v) => v.id === picked[p.id]) ?? null : null;
    const key = cartKey(p.id, chosen?.id ?? null);
    const units = productUnits(cart, p.id);
    const soldOut = isSoldOut(p);
    const needsChoice = variants.length > 0 && !chosen;
    const min = Number.isInteger(p.minPerOrder) && p.minPerOrder > 1 ? p.minPerOrder : 1;
    const blocked = !isAddable(p) || needsChoice || !canAddMore(p, units);
    const buyNow = () => {
      // A full cart takes no new line: show the cart instead of a checkout without this product.
      if (!cart[key] && addToCart(cart, p, chosen?.id ?? null) === cart) {
        setDrawer(true);
        return;
      }
      if (!cart[key]) add(p.id, chosen?.id ?? null);
      setCheckout(true);
    };
    return (
      <>
        {p.sale?.countdown && p.sale.endsAt ? <SaleCountdown endsAt={p.sale.endsAt} locale={locale} /> : null}
        {optionPicker(p, variants, chosen, "detail", soldOut)}
        {min > 1 && !soldOut && <p className="qs-min-note">{t("minPerOrder", { count: min })}</p>}
        <div className="qs-detail-actions">
          {cart[key] ? (
            <>
              {stepper(p, key, units)}
              <button className="qs-btn" onClick={() => setCheckout(true)}>{t("checkout")}</button>
            </>
          ) : (
            <>
              <button className="qs-btn" onClick={buyNow} disabled={blocked}>
                {soldOut ? t("soldOut") : needsChoice ? t("chooseOption") : t("buyNow")}
              </button>
              {soldOut ? null : (
                <button className="qs-btn-ghost" onClick={() => add(p.id, chosen?.id ?? null)} disabled={blocked}>
                  {t("addToCart")}
                </button>
              )}
            </>
          )}
        </div>
      </>
    );
  };

  // place keeps the option radios of a featured card apart from the same product's card in the list below.
  const card = (p, place = "list") => {
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const chosen = variants.length ? variants.find((v) => v.id === picked[p.id]) ?? null : null;
    const key = cartKey(p.id, chosen?.id ?? null);
    const units = productUnits(cart, p.id);
    const soldOut = isSoldOut(p);
    const needsChoice = variants.length > 0 && !chosen;
    const was = chosen ? chosen.compareAtLabel : p.fromPrice ? null : p.compareAtLabel;
    const min = Number.isInteger(p.minPerOrder) && p.minPerOrder > 1 ? p.minPerOrder : 1;
    return (
      <div key={p.id} className={`qs-card${soldOut ? " qs-card-soldout" : ""}`}>
        <div className="qs-card-media">
          {productImage(p.icon) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={productImage(p.icon)} alt="" />
          ) : (
            <span className="qs-ph">&#9670;</span>
          )}
          {showPriceBadge && <span className="qs-price-badge">{priceText(p, chosen)}</span>}
        </div>
        <div className="qs-card-body">
          <ProductBadges product={p} t={t} />
          <p className="qs-card-name">{p.href ? <a className="qs-card-link" href={p.href}>{p.name}</a> : p.name}</p>
          {p.description && <p className="qs-card-desc">{p.description}</p>}
          <BundleIncludes product={p} t={t} />
          <p className="qs-card-price">
            {was && <s className="qs-card-was">{was}</s>}
            {priceText(p, chosen)}
          </p>
          {p.sale?.countdown && p.sale.endsAt ? <SaleCountdown endsAt={p.sale.endsAt} locale={locale} /> : null}
          <StockNote product={p} t={t} />
          {optionPicker(p, variants, chosen, place, soldOut)}
          {min > 1 && !soldOut && <p className="qs-min-note">{t("minPerOrder", { count: min })}</p>}
          <div className="qs-buy">
            {cart[key] ? (
              stepper(p, key, units)
            ) : (
              <button className="qs-btn" onClick={() => add(p.id, chosen?.id ?? null)} disabled={!isAddable(p) || needsChoice || !canAddMore(p, productUnits(cart, p.id))}>
                {soldOut ? t("soldOut") : needsChoice ? t("chooseOption") : t("addToCart")}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const searching = !single && query.trim().length > 0;

  const grid = (list) => {
    const shown = sortProducts(list, sort);
    return shown.length === 0 ? (
      <div className="qs-empty">{searching ? t("noResults") : t("empty")}</div>
    ) : (
      <div className="qs-grid">{shown.map((p) => card(p))}</div>
    );
  };

  const activeMode = hasCategories ? categories.find((c) => c.id === mode) : null;
  const modesWithItems = categories.filter((c) => (counts[c.id] || 0) > 0);
  const showPicker = showCategories && modesWithItems.length > 0;
  const useTabs = navigation === "tabs" || navigation === "pills" || navigation === "sidebar";
  const tab = mode ?? "all";

  const featured = single || searching || (mode !== null && mode !== "all") ? [] : products.filter((p) => p.featured);
  const showToolbar = !single && products.length >= TOOLBAR_FROM;

  const toolbar = showToolbar ? (
    <div className="qs-toolbar" role="search">
      <input
        type="search"
        className="qs-input qs-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("searchLabel")}
        aria-label={t("searchLabel")}
        maxLength={60}
      />
      <label className="qs-sort">
        <span className="qs-sort-label">{t("sortLabel")}</span>
        <select className="qs-input qs-sort-select" value={sort} onChange={(e) => setSort(e.target.value)}>
          {SORTS.map((value) => (
            <option key={value} value={value}>
              {t(SORT_LABELS[value])}
            </option>
          ))}
        </select>
      </label>
    </div>
  ) : null;

  const featuredSection =
    featured.length > 0 ? (
      <section className="qs-featured" aria-labelledby={`${dialogId}-featured`}>
        <h2 className="qs-featured-title" id={`${dialogId}-featured`}>
          {t("featuredTitle")}
        </h2>
        <div className="qs-grid">{featured.map((p) => card(p, "featured"))}</div>
      </section>
    ) : null;

  const tabs = (
    <div className="qs-catalog">
      <div
        className={`qs-tabs${navigation === "sidebar" ? " qs-sidebar" : ""}`}
        role="tablist"
        aria-orientation={navigation === "sidebar" ? "vertical" : "horizontal"}
      >
        <button role="tab" aria-selected={tab === "all"} className={`qs-tab${tab === "all" ? " active" : ""}`} onClick={() => setMode("all")}>
          {t("allItems")}
        </button>
        {modesWithItems.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={tab === c.id}
            className={`qs-tab${tab === c.id ? " active" : ""}`}
            onClick={() => setMode(c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="qs-catalog-main">
        {grid(tab === "all" ? products : products.filter((p) => p.categoryId === tab))}
      </div>
    </div>
  );

  const lineName = (line) => (
    <div className="qs-line-name">
      {line.product.name}
      {line.variant ? <span className="qs-line-variant"> {line.variant.name}</span> : null}
      <small>{t("each", { price: money(line.unit) })}</small>
    </div>
  );

  const platform = (
    <>
      {count > 0 && !drawer && !checkout && (
        <button className="qs-fab" onClick={() => setDrawer(true)}>
          <span className="qs-fab-badge">{count}</span>
          {t("viewCart")} · {money(total)}
        </button>
      )}

      {drawer && (
        <div className="qs-drawer-wrap" data-closing={closing === "drawer" ? "" : undefined} onClick={() => close("drawer", setDrawer)}>
          <div
            className="qs-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${dialogId}-cart`}
            tabIndex={-1}
            ref={focusOnOpen}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id={`${dialogId}-cart`}>{t("yourCart")}</h3>
            {lines.map((line) => (
              <div key={line.key} className="qs-line">
                {lineName(line)}
                <div className="qs-qty" style={{ flex: "0 0 auto" }} role="group" aria-label={t("quantity")}>
                  <button onClick={() => dec(line.key)} aria-label={t("removeOne")}>-</button>
                  <span>{line.quantity}</span>
                  <button
                    onClick={() => add(line.product.id, line.variant?.id ?? null)}
                    disabled={!canAddMore(line.product, productUnits(cart, line.product.id))}
                    aria-label={t("addOne")}
                  >
                    +
                  </button>
                </div>
                <button className="qs-remove" onClick={() => remove(line.key)} aria-label={t("remove")}>&times;</button>
              </div>
            ))}
            {short.map((item) => (
              <p key={item.product.id} className="qs-err">
                {t("belowMinimum", { product: item.product.name, count: item.min })}
              </p>
            ))}
            <div className="qs-total">
              <span>{t("total")}</span>
              <span>{money(total)}</span>
            </div>
            <button
              className="qs-btn"
              disabled={short.length > 0 || !lines.length}
              onClick={() => {
                setDrawer(false);
                setCheckout(true);
              }}
            >
              {t("checkout")}
            </button>
            <button className="qs-btn-ghost" style={{ marginTop: 8, width: "100%" }} onClick={() => close("drawer", setDrawer)}>
              {t("keepShopping")}
            </button>
          </div>
        </div>
      )}

      {checkout && (
        <div className="qs-overlay" data-closing={closing === "checkout" ? "" : undefined} onClick={() => close("checkout", setCheckout)}>
          <div className="qs-modal" role="dialog" aria-modal="true" aria-labelledby={`${dialogId}-checkout`} onClick={(e) => e.stopPropagation()}>
            <h3 id={`${dialogId}-checkout`}>{t("almostThere")}</h3>
            <p>{t("checkoutHint", { total: promoApplied?.totalAfter ?? money(total) })}</p>
            {lines.length > 0 && (
              <div className="qs-summary">
                <ul className="qs-summary-lines">
                  {lines.map((line) => (
                    <li key={line.key} className="qs-summary-line">
                      <span className="qs-summary-name">
                        {line.product.name}
                        {line.variant ? ` (${line.variant.name})` : ""}
                        <small>
                          {line.quantity} × {money(line.unit)}
                        </small>
                      </span>
                      <span className="qs-summary-price">{money(line.total)}</span>
                    </li>
                  ))}
                </ul>
                <div className="qs-subtotal">
                  <span>{t("subtotal")}</span>
                  <span>{money(subtotal)}</span>
                </div>
                {promoApplied ? (
                  <div className="qs-discount">
                    <span>
                      {t("discount")} ({promoApplied.code}
                      {promoApplied.discountLabel ? `, ${promoApplied.discountLabel}` : ""})
                    </span>
                    <span>{promoApplied.discount ? (/^[-\u2212]/.test(promoApplied.discount) ? promoApplied.discount : `-${promoApplied.discount}`) : promoApplied.discountLabel}</span>
                  </div>
                ) : null}
                <div className="qs-total">
                  <span>{t("total")}</span>
                  <span>{promoApplied?.totalAfter ?? money(total)}</span>
                </div>
              </div>
            )}
            {total > 0 && total < minimumOrder(currency) && (
              <p>{storefrontMessage(locale, "Minimum order value is {amount}", { amount: formatMoney(minimumOrder(currency), currency) })}</p>
            )}
            <input
              className="qs-input"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={t("usernamePlaceholder")}
              aria-label={t("usernamePlaceholder")}
              maxLength={16}
              autoFocus
            />
            <div className="qs-promo">
              <input
                className="qs-input"
                value={code}
                onChange={(e) => changeCode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    applyPromo();
                  }
                }}
                placeholder={t("promoPlaceholder")}
                aria-label={t("promoPlaceholder")}
              />
              <button className="qs-btn-ghost" onClick={applyPromo} disabled={promoBusy || !code.trim() || !lines.length}>
                {promoBusy ? t("oneSec") : t("applyCode")}
              </button>
            </div>
            {promoNote && (
              <p className={promoNote.error ? "qs-err qs-promo-msg" : "qs-promo-msg"} role="status">
                {promoNote.text}
              </p>
            )}
            {error && <p className="qs-err" role="alert">{error}</p>}
            <BuyerNotice locale={locale} />
            <div className="qs-modal-actions">
              <button className="qs-btn" onClick={pay} disabled={busy}>
                {busy ? t("oneSec") : t("continueToPayment")}
              </button>
              <button className="qs-btn-ghost" onClick={() => close("checkout", setCheckout)}>{t("back")}</button>
            </div>
          </div>
        </div>
      )}

      {redeemOpen && (
        <div className="qs-overlay" data-closing={closing === "redeem" ? "" : undefined} onClick={() => close("redeem", setRedeemOpen)}>
          <div className="qs-modal" role="dialog" aria-modal="true" aria-labelledby={`${dialogId}-redeem`} onClick={(e) => e.stopPropagation()}>
            {vDone ? (
              <>
                <h3 id={`${dialogId}-redeem`}>{t("redeemed")}</h3>
                <p>{t("redeemedText", { product: vDone })}</p>
                <div className="qs-modal-actions">
                  <button className="qs-btn" onClick={() => close("redeem", setRedeemOpen)}>{t("done")}</button>
                </div>
              </>
            ) : (
              <>
                <h3 id={`${dialogId}-redeem`}>{t("redeemTitle")}</h3>
                <p>{t("redeemText")}</p>
                <input
                  className="qs-input"
                  value={vCode}
                  onChange={(e) => setVCode(e.target.value.toUpperCase())}
                  placeholder="VCH-XXXXXXXX"
                  aria-labelledby={`${dialogId}-redeem`}
                  autoFocus
                />
                <input
                  className="qs-input"
                  value={vNick}
                  onChange={(e) => setVNick(e.target.value)}
                  placeholder={t("usernamePlaceholder")}
                  aria-label={t("usernamePlaceholder")}
                  maxLength={16}
                />
                {vErr && <p className="qs-err">{vErr}</p>}
                <div className="qs-modal-actions">
                  <button className="qs-btn" onClick={redeem} disabled={vBusy}>
                    {vBusy ? t("oneSec") : t("redeem")}
                  </button>
                  <button className="qs-btn-ghost" onClick={() => close("redeem", setRedeemOpen)}>{t("cancel")}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );

  if (single) {
    const p = products[0] ?? null;
    return (
      <div className="qs-detail-buy" ref={anchor}>
        {paid && <div className="qs-banner qs-notice">{t("paidBanner")}</div>}
        {notice && <div className="qs-banner qs-notice" role="status">{notice}</div>}
        {p ? buyPanel(p) : <p className="qs-stock">{t("soldOut")}</p>}
        {layer && createPortal(platform, layer)}
      </div>
    );
  }

  return (
    <>
      {paid && <div className="qs-banner qs-notice">{t("paidBanner")}</div>}
      {notice && <div className="qs-banner qs-notice" role="status">{notice}</div>}

      <div className="qs-redeem" ref={anchor}>
        <button onClick={() => { setRedeemOpen(true); setVDone(null); setVErr(null); }}>{t("redeemTitle")}</button>
      </div>

      {toolbar}
      {featuredSection}

      {searching ? (
        grid(searchProducts(products, query))
      ) : !showPicker ? (
        grid(products)
      ) : useTabs ? (
        tabs
      ) : mode === null ? (
        <div className="qs-modes">
          {modesWithItems.map((c) => (
            <button key={c.id} className="qs-mode-card" onClick={() => setMode(c.id)}>
              <span className="qs-mode-icon">
                {c.icon && /^https?:\/\//.test(c.icon) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.icon} alt="" />
                ) : (
                  <span className="qs-ph">&#9670;</span>
                )}
              </span>
              <span className="qs-mode-name">{c.name}</span>
              <span className="qs-mode-count">{t("itemCount", { count: counts[c.id] || 0 })}</span>
            </button>
          ))}
          <button className="qs-mode-card" onClick={() => setMode("all")}>
            <span className="qs-mode-icon"><span className="qs-ph">&#9733;</span></span>
            <span className="qs-mode-name">{t("allItems")}</span>
            <span className="qs-mode-count">{t("itemCount", { count: products.length })}</span>
          </button>
        </div>
      ) : (
        <>
          <div className="qs-modebar">
            <button className="qs-back" onClick={() => setMode(null)}>&larr; {t("allModes")}</button>
            <span className="qs-modebar-name">{mode === "all" ? t("allItems") : activeMode?.name}</span>
          </div>
          {grid(mode === "all" ? products : products.filter((p) => p.categoryId === mode))}
        </>
      )}

      {layer && createPortal(platform, layer)}
    </>
  );
}

export function BuyerNotice({ locale = "en" } = {}) {
  const t = storefrontStrings(locale);
  const lang = legalLanguage(locale);
  return (
    <p className="qs-buyer-notice">
      {t("noticeBefore")}{" "}
      <a href={`/terms?lang=${lang}`} target="_blank" rel="noopener noreferrer">
        {t("noticeTerms")}
      </a>{" "}
      {t("noticeAnd")}{" "}
      <a href={`/privacy?lang=${lang}`} target="_blank" rel="noopener noreferrer">
        {t("noticePrivacy")}
      </a>
      .
    </p>
  );
}
