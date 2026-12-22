"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatMoney, minimumOrder } from "@/lib/currencies";
import { legalLanguage } from "@/lib/locales";
import { NICKNAME_MESSAGE, parseNickname } from "@/lib/nickname";
import { storefrontMessage, storefrontStrings } from "@/lib/storefront-i18n";
import { canAddMore } from "@/lib/storefront-products";
import { resetOnPageShow } from "@/lib/stripe-redirect";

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

export default function StorefrontProducts({
  shopId,
  products: listed,
  categories = [],
  currency,
  initiallyPaid = false,
  showCategories = true,
  navigation = "cards",
  showPriceBadge = false,
  preview = false,
  locale = "en",
}) {
  const t = storefrontStrings(locale);
  const hasCategories = categories.length > 0;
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

  const byId = useMemo(() => Object.fromEntries(listed.map((p) => [p.id, p])), [listed]);
  const products = useMemo(() => (gone.length ? listed.filter((p) => !gone.includes(p.id)) : listed), [listed, gone]);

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

  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = Object.entries(cart).reduce((sum, [id, q]) => sum + (byId[id]?.price || 0) * q, 0);

  const add = (id) => setCart((c) => (canAddMore(byId[id], c[id]) ? { ...c, [id]: (c[id] || 0) + 1 } : c));
  const dec = (id) =>
    setCart((c) => {
      const n = (c[id] || 0) - 1;
      const next = { ...c };
      if (n <= 0) delete next[id];
      else next[id] = n;
      return next;
    });
  const remove = (id) =>
    setCart((c) => {
      const next = { ...c };
      delete next[id];
      return next;
    });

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
    if (preview) {
      setError(t("checkoutPreview"));
      return;
    }
    setBusy(true);
    setError(null);
    const items = Object.entries(cart).map(([product_id, quantity]) => ({ product_id, quantity }));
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
        const removed = data.unavailable.filter((id) => typeof id === "string");
        const names = removed.filter((id) => cart[id]).map((id) => byId[id]?.name).filter(Boolean);
        const text = t("unavailableRemoved", { products: names.join(", ") || t("yourItem") });
        const left = Object.keys(cart).filter((id) => !removed.includes(id));
        setGone((current) => [...new Set([...current, ...removed])]);
        setCart((c) => Object.fromEntries(Object.entries(c).filter(([id]) => !removed.includes(id))));
        if (left.length) {
          setError(text);
        } else {
          setCheckout(false);
          setNotice(text);
        }
        setBusy(false);
        return;
      }
      setError(data.message || t("checkoutFailed"));
    } catch {
      setError(t("checkoutFailed"));
    }
    setBusy(false);
  };

  const card = (p) => (
    <div key={p.id} className="qs-card">
      <div className="qs-card-media">
        {p.icon && /^https?:\/\//.test(p.icon) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.icon} alt="" />
        ) : (
          <span className="qs-ph">&#9670;</span>
        )}
        {showPriceBadge && <span className="qs-price-badge">{p.priceLabel}</span>}
      </div>
      <div className="qs-card-body">
        <p className="qs-card-name">{p.href ? <a className="qs-card-link" href={p.href}>{p.name}</a> : p.name}</p>
        {p.description && <p className="qs-card-desc">{p.description}</p>}
        <p className="qs-card-price">
          {p.compareAtLabel && <s className="qs-card-was">{p.compareAtLabel}</s>}
          {p.priceLabel}
        </p>
        <div className="qs-buy">
          {cart[p.id] ? (
            <div className="qs-add">
              <div className="qs-qty">
                <button onClick={() => dec(p.id)} aria-label={t("removeOne")}>-</button>
                <span>{cart[p.id]}</span>
                <button onClick={() => add(p.id)} disabled={!canAddMore(p, cart[p.id])} aria-label={t("addOne")}>+</button>
              </div>
            </div>
          ) : (
            <button className="qs-btn" onClick={() => add(p.id)}>{t("addToCart")}</button>
          )}
        </div>
      </div>
    </div>
  );

  const grid = (list) =>
    list.length === 0 ? (
      <div className="qs-empty">{t("empty")}</div>
    ) : (
      <div className="qs-grid">{list.map(card)}</div>
    );

  const activeMode = hasCategories ? categories.find((c) => c.id === mode) : null;
  const modesWithItems = categories.filter((c) => (counts[c.id] || 0) > 0);
  const showPicker = showCategories && modesWithItems.length > 0;
  const useTabs = navigation === "tabs" || navigation === "pills" || navigation === "sidebar";
  const tab = mode ?? "all";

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

  const platform = (
    <>
      {count > 0 && !drawer && !checkout && (
        <button className="qs-fab" onClick={() => setDrawer(true)}>
          <span className="qs-fab-badge">{count}</span>
          {t("viewCart")} · {formatMoney(total, currency)}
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
            {Object.entries(cart).map(([id, q]) => {
              const p = byId[id];
              if (!p) return null;
              return (
                <div key={id} className="qs-line">
                  <div className="qs-line-name">
                    {p.name}
                    <small>{t("each", { price: formatMoney(p.price, currency) })}</small>
                  </div>
                  <div className="qs-qty" style={{ flex: "0 0 auto" }}>
                    <button onClick={() => dec(id)} aria-label={t("removeOne")}>-</button>
                    <span>{q}</span>
                    <button onClick={() => add(id)} disabled={!canAddMore(p, q)} aria-label={t("addOne")}>+</button>
                  </div>
                  <button className="qs-remove" onClick={() => remove(id)} aria-label={t("remove")}>&times;</button>
                </div>
              );
            })}
            <div className="qs-total">
              <span>{t("total")}</span>
              <span>{formatMoney(total, currency)}</span>
            </div>
            <button
              className="qs-btn"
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
            <p>{t("checkoutHint", { total: formatMoney(total, currency) })}</p>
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
            <input
              className="qs-input"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={t("promoPlaceholder")}
              aria-label={t("promoPlaceholder")}
            />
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

  return (
    <>
      {paid && <div className="qs-banner qs-notice">{t("paidBanner")}</div>}
      {notice && <div className="qs-banner qs-notice" role="status">{notice}</div>}

      <div className="qs-redeem" ref={anchor}>
        <button onClick={() => { setRedeemOpen(true); setVDone(null); setVErr(null); }}>{t("redeemTitle")}</button>
      </div>

      {!showPicker ? (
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
