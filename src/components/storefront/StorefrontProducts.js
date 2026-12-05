"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatMoney } from "@/lib/currencies";

export default function StorefrontProducts({
  shopId,
  products,
  categories = [],
  currency,
  initiallyPaid = false,
  showCategories = true,
  navigation = "cards",
  showPriceBadge = false,
  preview = false,
  legal = false,
}) {
  const hasCategories = categories.length > 0;
  const [mode, setMode] = useState(null);
  const [cart, setCart] = useState({}); // { [productId]: qty }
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
  const anchor = useRef(null);
  const closeTimer = useRef(null);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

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

  const redeem = async () => {
    if (vBusy) return;
    if (!vNick.trim() || !vCode.trim()) {
      setVErr("Enter your username and voucher code.");
      return;
    }
    if (preview) {
      setVErr("Vouchers are disabled in the theme preview.");
      return;
    }
    setVBusy(true);
    setVErr(null);
    try {
      const res = await fetch(`/api/storefront/${shopId}/redeem`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: vCode.trim(), nickname: vNick.trim() }),
      });
      const data = await res.json();
      if (data.error) setVErr(data.message);
      else {
        setVDone(data.product);
        setVCode("");
      }
    } catch {
      setVErr("Could not redeem. Try again.");
    }
    setVBusy(false);
  };

  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);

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

  const add = (id) => setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 }));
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
      setError("Enter your in-game username.");
      return;
    }
    if (preview) {
      setError("Checkout is disabled in the theme preview.");
      return;
    }
    setBusy(true);
    setError(null);
    const items = Object.entries(cart).map(([product_id, quantity]) => ({ product_id, quantity }));
    try {
      const res = await fetch(`/api/storefront/${shopId}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, nickname: nickname.trim(), code: code.trim() }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.message || "Could not start checkout.");
    } catch {
      setError("Could not start checkout.");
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
        <p className="qs-card-name">{p.name}</p>
        <p className="qs-card-price">{p.priceLabel}</p>
        <div className="qs-buy">
          {cart[p.id] ? (
            <div className="qs-add">
              <div className="qs-qty">
                <button onClick={() => dec(p.id)} aria-label="Remove one">-</button>
                <span>{cart[p.id]}</span>
                <button onClick={() => add(p.id)} aria-label="Add one">+</button>
              </div>
            </div>
          ) : (
            <button className="qs-btn" onClick={() => add(p.id)}>Add to cart</button>
          )}
        </div>
      </div>
    </div>
  );

  const grid = (list) =>
    list.length === 0 ? (
      <div className="qs-empty">Nothing here yet.</div>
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
          All items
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
          View cart · {formatMoney(total, currency)}
        </button>
      )}

      {drawer && (
        <div className="qs-drawer-wrap" data-closing={closing === "drawer" ? "" : undefined} onClick={() => close("drawer", setDrawer)}>
          <div className="qs-drawer" onClick={(e) => e.stopPropagation()}>
            <h3>Your cart</h3>
            {Object.entries(cart).map(([id, q]) => {
              const p = byId[id];
              if (!p) return null;
              return (
                <div key={id} className="qs-line">
                  <div className="qs-line-name">
                    {p.name}
                    <small>{formatMoney(p.price, currency)} each</small>
                  </div>
                  <div className="qs-qty" style={{ flex: "0 0 auto" }}>
                    <button onClick={() => dec(id)} aria-label="Remove one">-</button>
                    <span>{q}</span>
                    <button onClick={() => add(id)} aria-label="Add one">+</button>
                  </div>
                  <button className="qs-remove" onClick={() => remove(id)} aria-label="Remove">&times;</button>
                </div>
              );
            })}
            <div className="qs-total">
              <span>Total</span>
              <span>{formatMoney(total, currency)}</span>
            </div>
            <button
              className="qs-btn"
              onClick={() => {
                setDrawer(false);
                setCheckout(true);
              }}
            >
              Checkout
            </button>
            <button className="qs-btn-ghost" style={{ marginTop: 8, width: "100%" }} onClick={() => close("drawer", setDrawer)}>
              Keep shopping
            </button>
          </div>
        </div>
      )}

      {checkout && (
        <div className="qs-overlay" data-closing={closing === "checkout" ? "" : undefined} onClick={() => close("checkout", setCheckout)}>
          <div className="qs-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Almost there</h3>
            <p>{formatMoney(total, currency)} - enter your username so we can deliver in-game.</p>
            <input
              className="qs-input"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="In-game username"
              maxLength={16}
              autoFocus
            />
            <input
              className="qs-input"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Promo code (optional)"
            />
            {error && <p className="qs-err">{error}</p>}
            {legal && <BuyerNotice />}
            <div className="qs-modal-actions">
              <button className="qs-btn" onClick={pay} disabled={busy}>
                {busy ? "One sec..." : "Continue to payment"}
              </button>
              <button className="qs-btn-ghost" onClick={() => close("checkout", setCheckout)}>Back</button>
            </div>
          </div>
        </div>
      )}

      {redeemOpen && (
        <div className="qs-overlay" data-closing={closing === "redeem" ? "" : undefined} onClick={() => close("redeem", setRedeemOpen)}>
          <div className="qs-modal" onClick={(e) => e.stopPropagation()}>
            {vDone ? (
              <>
                <h3>Redeemed!</h3>
                <p>{vDone} is on its way in-game. Hop on and enjoy.</p>
                <div className="qs-modal-actions">
                  <button className="qs-btn" onClick={() => close("redeem", setRedeemOpen)}>Done</button>
                </div>
              </>
            ) : (
              <>
                <h3>Redeem a voucher</h3>
                <p>Enter your voucher code and username - no payment needed.</p>
                <input
                  className="qs-input"
                  value={vCode}
                  onChange={(e) => setVCode(e.target.value.toUpperCase())}
                  placeholder="VCH-XXXXXXXX"
                  autoFocus
                />
                <input
                  className="qs-input"
                  value={vNick}
                  onChange={(e) => setVNick(e.target.value)}
                  placeholder="In-game username"
                  maxLength={16}
                />
                {vErr && <p className="qs-err">{vErr}</p>}
                <div className="qs-modal-actions">
                  <button className="qs-btn" onClick={redeem} disabled={vBusy}>
                    {vBusy ? "One sec..." : "Redeem"}
                  </button>
                  <button className="qs-btn-ghost" onClick={() => close("redeem", setRedeemOpen)}>Cancel</button>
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
      {paid && <div className="qs-banner qs-notice">Checkout complete. Your items will be delivered in-game after payment is confirmed.</div>}

      <div className="qs-redeem" ref={anchor}>
        <button onClick={() => { setRedeemOpen(true); setVDone(null); setVErr(null); }}>Redeem a voucher</button>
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
              <span className="qs-mode-count">{counts[c.id] || 0} items</span>
            </button>
          ))}
          <button className="qs-mode-card" onClick={() => setMode("all")}>
            <span className="qs-mode-icon"><span className="qs-ph">&#9733;</span></span>
            <span className="qs-mode-name">All items</span>
            <span className="qs-mode-count">{products.length} items</span>
          </button>
        </div>
      ) : (
        <>
          <div className="qs-modebar">
            <button className="qs-back" onClick={() => setMode(null)}>&larr; All modes</button>
            <span className="qs-modebar-name">{mode === "all" ? "All items" : activeMode?.name}</span>
          </div>
          {grid(mode === "all" ? products : products.filter((p) => p.categoryId === mode))}
        </>
      )}

      {layer && createPortal(platform, layer)}
    </>
  );
}

export function BuyerNotice() {
  return (
    <p className="qs-buyer-notice">
      You are buying from the shop owner, who is the seller and is responsible for this purchase and its delivery. quickshop runs
      the checkout. See the{" "}
      <a href="/terms?lang=en" target="_blank" rel="noopener noreferrer">
        terms
      </a>{" "}
      and the{" "}
      <a href="/privacy?lang=en" target="_blank" rel="noopener noreferrer">
        privacy policy
      </a>
      .
    </p>
  );
}
