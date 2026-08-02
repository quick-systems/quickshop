import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/currencies";
import { fetchPlayerCount } from "@/lib/mcstatus";
import StorefrontProducts from "@/components/storefront/StorefrontProducts";
import StorefrontNetwork from "@/components/storefront/StorefrontNetwork";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const shop = await prisma.shop.findUnique({
    where: { id },
    select: { name: true, onboardingCompleted: true },
  });
  if (!shop || !shop.onboardingCompleted) return { title: "Shop" };

  const title = `${shop.name} - store`;
  const description = `Buy ranks, keys and items on ${shop.name} - paid securely and delivered in-game instantly.`;
  return {
    title,
    description,
    robots: { index: true, follow: true },
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

// Base storefront styling. Themes only override the CSS custom properties (or
// add rules), so the layout always holds together.
const BASE_CSS = `
.qs-store{--qs-bg:#0b0b0f;--qs-fg:#fff;--qs-muted:#9a9aa6;--qs-card:#15151b;--qs-border:rgba(255,255,255,.08);--qs-accent:#611aa8;--qs-accent-2:#a855f7;--qs-accent-fg:#fff;--qs-radius:16px;min-height:100dvh;background:var(--qs-bg);color:var(--qs-fg);font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;overflow-x:clip}
.qs-store *{box-sizing:border-box}
/* Kill any stray horizontal scroll at the document root, without turning the
   page into a nested scroll container (overflow:hidden would force overflow-y). */
html:has(.qs-store),body:has(.qs-store){overflow-x:clip;max-width:100%}
.qs-wrap{max-width:1100px;margin:0 auto;padding:0 24px;width:100%;flex:1;display:flex;flex-direction:column;min-width:0}
.qs-header{padding:72px 0 26px;text-align:center}
.qs-logo{width:96px;height:96px;border-radius:26px;object-fit:cover;border:1px solid var(--qs-border);display:inline-block;box-shadow:0 0 0 6px color-mix(in srgb,var(--qs-accent) 12%,transparent),0 18px 50px color-mix(in srgb,var(--qs-accent) 30%,transparent)}
.qs-title{margin:24px 0 0;font-size:clamp(32px,6vw,48px);font-weight:900;letter-spacing:-.03em;line-height:1.05}
.qs-store[data-hero="gradient"] .qs-title{background:linear-gradient(180deg,var(--qs-fg),color-mix(in srgb,var(--qs-fg) 55%,var(--qs-accent-2)));-webkit-background-clip:text;background-clip:text;color:transparent}
.qs-sub{margin:12px 0 0;color:var(--qs-muted);font-size:16px}
.qs-net{display:inline-flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;margin:16px 0 0}
.qs-players{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border:1px solid var(--qs-border);border-radius:999px;background:color-mix(in srgb,var(--qs-card) 70%,transparent);color:var(--qs-muted);font-size:13px;font-weight:600}
.qs-players b{color:var(--qs-fg);font-weight:900}
.qs-live-dot{width:8px;height:8px;border-radius:999px;background:#22c55e;box-shadow:0 0 0 0 rgba(34,197,94,.5);animation:qsPulse 2s infinite}
@keyframes qsPulse{0%{box-shadow:0 0 0 0 rgba(34,197,94,.5)}70%{box-shadow:0 0 0 7px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}
@media (prefers-reduced-motion:reduce){.qs-live-dot{animation:none}}
.qs-ip{display:inline-flex;align-items:center;gap:10px;cursor:pointer;padding:6px 8px 6px 14px;border:1px solid var(--qs-border);border-radius:999px;background:color-mix(in srgb,var(--qs-card) 70%,transparent);color:var(--qs-fg);font-size:13px;font-weight:700;transition:border-color .2s}
.qs-ip:hover{border-color:var(--qs-accent-2)}
.qs-ip-addr{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.01em}
.qs-ip-tag{padding:3px 10px;border-radius:999px;background:var(--qs-accent);color:var(--qs-accent-fg);font-size:11px;font-weight:800;white-space:nowrap}
.qs-redeem{display:flex;justify-content:flex-end;margin:0 0 -4px}
.qs-redeem button{cursor:pointer;background:transparent;border:1px solid var(--qs-border);color:var(--qs-muted);border-radius:999px;padding:8px 16px;font-weight:700;font-size:13px;transition:color .2s,border-color .2s}
.qs-redeem button:hover{color:var(--qs-fg);border-color:var(--qs-accent-2)}
.qs-tabs{display:flex;gap:8px;overflow-x:auto;padding:8px 0 4px;scrollbar-width:none}
.qs-tabs::-webkit-scrollbar{display:none}
.qs-tab{cursor:pointer;white-space:nowrap;border:1px solid var(--qs-border);background:var(--qs-card);color:var(--qs-muted);border-radius:999px;padding:9px 16px;font-weight:800;font-size:14px;display:inline-flex;align-items:center;gap:8px}
.qs-tab.active{background:var(--qs-accent);color:var(--qs-accent-fg);border-color:transparent}
.qs-tab img{width:18px;height:18px;border-radius:5px;object-fit:cover}
.qs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:18px;padding:20px 0 64px}
.qs-card{background:var(--qs-card);border:1px solid var(--qs-border);border-radius:var(--qs-radius);overflow:hidden;display:flex;flex-direction:column;position:relative}
.qs-card-media{position:relative;width:100%;aspect-ratio:16/10;overflow:hidden;background:linear-gradient(160deg,color-mix(in srgb,var(--qs-accent) 22%,var(--qs-card)),var(--qs-card))}
.qs-card-media img{width:100%;height:100%;object-fit:cover;display:block}
.qs-card-media .qs-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:color-mix(in srgb,var(--qs-accent-2) 60%,transparent);font-size:34px}
.qs-card-body{padding:16px;display:flex;flex-direction:column;gap:4px;flex:1}
.qs-card-name{font-size:15px;font-weight:800}
.qs-card-price{color:var(--qs-accent-2);font-weight:900;font-size:18px}
.qs-buy{margin-top:auto;padding-top:14px}
.qs-btn{width:100%;cursor:pointer;border:none;border-radius:12px;background:var(--qs-accent);color:var(--qs-accent-fg);font-weight:800;padding:11px;font-size:14px}
.qs-btn:hover{filter:brightness(1.12)}
.qs-btn:disabled{opacity:.5;cursor:not-allowed}
.qs-empty{padding:64px 0;text-align:center;color:var(--qs-muted)}
.qs-footer{border-top:1px solid var(--qs-border);padding:24px 0;text-align:center;color:var(--qs-muted);font-size:13px;margin-top:auto}
.qs-footer a{color:var(--qs-accent-2);text-decoration:none}
.qs-overlay{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.7);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.qs-modal{width:100%;max-width:400px;background:var(--qs-card);border:1px solid var(--qs-border);border-radius:var(--qs-radius);padding:24px}
.qs-modal h3{margin:0;font-size:18px;font-weight:800}
.qs-modal p{margin:6px 0 0;color:var(--qs-muted);font-size:13px}
.qs-input{width:100%;box-sizing:border-box;margin-top:14px;border:1px solid var(--qs-border);background:rgba(255,255,255,.04);color:var(--qs-fg);border-radius:12px;padding:11px 14px;font-size:14px;outline:none}
.qs-input:focus{border-color:var(--qs-accent-2)}
.qs-modal-actions{display:flex;gap:8px;margin-top:16px}
.qs-btn-ghost{flex:0 0 auto;cursor:pointer;border:1px solid var(--qs-border);background:transparent;color:var(--qs-fg);border-radius:12px;padding:11px 16px;font-weight:700;font-size:14px}
.qs-banner{margin:0 0 8px;border:1px solid var(--qs-accent-2);border-radius:12px;padding:12px 16px;color:var(--qs-fg);font-weight:700;text-align:center;background:rgba(168,85,247,.12)}
.qs-err{margin-top:12px;color:#f87171;font-size:13px}
.qs-add{display:flex;align-items:center;gap:8px}
.qs-qty{display:flex;align-items:center;gap:10px;flex:1;justify-content:space-between;border:1px solid var(--qs-border);border-radius:12px;padding:6px 10px}
.qs-qty button{cursor:pointer;border:none;background:transparent;color:var(--qs-fg);font-size:18px;font-weight:800;line-height:1;padding:0 6px}
.qs-qty span{font-weight:800}
.qs-fab{position:fixed;right:20px;bottom:20px;z-index:40;display:flex;align-items:center;gap:10px;cursor:pointer;border:none;border-radius:999px;background:var(--qs-accent);color:var(--qs-accent-fg);font-weight:800;padding:14px 20px;box-shadow:0 12px 30px rgba(0,0,0,.4)}
.qs-fab-badge{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;border-radius:999px;background:rgba(255,255,255,.25);font-size:12px;padding:0 6px}
.qs-drawer-wrap{position:fixed;inset:0;z-index:60;display:flex;justify-content:flex-end;background:rgba(0,0,0,.6);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.qs-drawer{width:100%;max-width:400px;height:100%;background:var(--qs-card);border-left:1px solid var(--qs-border);display:flex;flex-direction:column;padding:24px;overflow-y:auto}
.qs-drawer h3{margin:0 0 16px;font-size:20px;font-weight:900}
.qs-line{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--qs-border)}
.qs-line-name{flex:1;min-width:0;font-weight:700}
.qs-line-name small{display:block;color:var(--qs-muted);font-weight:500;margin-top:2px}
.qs-remove{cursor:pointer;border:none;background:transparent;color:var(--qs-muted);font-size:18px}
.qs-total{display:flex;justify-content:space-between;align-items:center;margin:16px 0;font-size:18px;font-weight:900}
.qs-top{margin:8px 0 40px}
.qs-top h2{font-size:20px;font-weight:900;margin:0 0 16px}
.qs-top-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}
.qs-top-card{display:flex;align-items:center;gap:12px;background:var(--qs-card);border:1px solid var(--qs-border);border-radius:14px;padding:14px 16px;transition:transform .25s cubic-bezier(.16,1,.3,1),border-color .25s,box-shadow .25s}
.qs-top-card:hover{transform:translateY(-3px);border-color:var(--qs-accent-2);box-shadow:0 12px 34px color-mix(in srgb,var(--qs-accent) 18%,transparent)}
.qs-head{position:relative;flex:0 0 auto;width:40px;height:40px}
.qs-head img{width:40px;height:40px;border-radius:9px;image-rendering:pixelated;background:var(--qs-bg);border:1px solid var(--qs-border);display:block}
.qs-rank{position:absolute;right:-6px;bottom:-6px;display:flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:999px;background:var(--qs-accent);color:var(--qs-accent-fg);font-weight:900;font-size:11px;border:2px solid var(--qs-card)}
.qs-rank-1 .qs-rank{background:#f5c518;color:#3a2c00}
.qs-rank-2 .qs-rank{background:#cbd5e1;color:#1f2937}
.qs-rank-3 .qs-rank{background:#d08a4e;color:#2a1400}
.qs-top-name{flex:1;min-width:0;font-weight:800;word-break:break-word}
.qs-top-amt{color:var(--qs-accent-2);font-weight:800;font-size:13px;flex:0 0 auto}
/* Mode picker: choose a gamemode/server, then see its products. */
.qs-modes{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;padding:20px 0 64px}
.qs-mode-card{cursor:pointer;text-align:left;display:flex;flex-direction:column;gap:6px;background:var(--qs-card);border:1px solid var(--qs-border);border-radius:var(--qs-radius);padding:22px;color:var(--qs-fg);position:relative;overflow:hidden;transition:transform .25s cubic-bezier(.16,1,.3,1),border-color .25s,box-shadow .25s}
.qs-mode-card:hover{transform:translateY(-4px);border-color:var(--qs-accent-2);box-shadow:0 14px 44px color-mix(in srgb,var(--qs-accent) 24%,transparent)}
.qs-mode-icon{width:52px;height:52px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,color-mix(in srgb,var(--qs-accent) 32%,var(--qs-card)),var(--qs-card));margin-bottom:6px;overflow:hidden}
.qs-mode-icon img{width:100%;height:100%;object-fit:cover}
.qs-mode-icon .qs-ph{color:var(--qs-accent-2);font-size:24px}
.qs-mode-name{font-size:18px;font-weight:900;letter-spacing:-.01em}
.qs-mode-count{color:var(--qs-muted);font-size:13px;font-weight:600}
.qs-modebar{display:flex;align-items:center;gap:14px;padding:16px 0 4px}
.qs-back{cursor:pointer;border:1px solid var(--qs-border);background:var(--qs-card);color:var(--qs-fg);border-radius:999px;padding:8px 16px;font-weight:800;font-size:13px;transition:border-color .2s,color .2s}
.qs-back:hover{border-color:var(--qs-accent-2)}
.qs-modebar-name{font-weight:900;font-size:18px}

/* --- theme-configurable layout + motion (config drives the data-*/classes) --- */
/* Hero: glowing gradient behind the header. */
.qs-store[data-hero="gradient"] .qs-header{position:relative}
.qs-store[data-hero="gradient"] .qs-header::before{content:"";position:absolute;inset:-80px 0 auto;height:420px;background:radial-gradient(56% 100% at 50% 0,color-mix(in srgb,var(--qs-accent) 48%,transparent),transparent 72%);pointer-events:none;z-index:0;animation:qsGlow 7s ease-in-out infinite}
@keyframes qsGlow{0%,100%{opacity:.82;transform:translateY(0) scale(1)}50%{opacity:1;transform:translateY(-6px) scale(1.04)}}
@media (prefers-reduced-motion:reduce){.qs-store[data-hero="gradient"] .qs-header::before{animation:none}}
.qs-store[data-hero="gradient"] .qs-header>*{position:relative;z-index:1}
/* Glass cards: translucent + blur. */
.qs-store[data-cards="glass"] .qs-card{background:color-mix(in srgb,var(--qs-card) 65%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
/* Denser grid. */
.qs-store[data-cols="4"] .qs-grid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
.qs-store[data-cols="2"] .qs-grid{grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}
/* Accent glow on buttons + cards. */
.qs-store.qs-glow .qs-btn{box-shadow:0 8px 26px color-mix(in srgb,var(--qs-accent) 45%,transparent)}
.qs-store.qs-glow .qs-card:hover{border-color:var(--qs-accent-2);box-shadow:0 12px 44px color-mix(in srgb,var(--qs-accent) 22%,transparent)}
/* Card + button motion (always on, cheap). */
.qs-card{transition:transform .25s cubic-bezier(.16,1,.3,1),border-color .25s,box-shadow .25s}
.qs-card:hover{transform:translateY(-4px)}
.qs-card-media img{transition:transform .4s cubic-bezier(.16,1,.3,1)}
.qs-card:hover .qs-card-media img{transform:scale(1.07)}
.qs-btn{transition:filter .2s,box-shadow .2s,transform .08s}
.qs-btn:active{transform:translateY(1px)}
/* Entrance animation. */
@keyframes qsFadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
.qs-store.qs-anim .qs-title,.qs-store.qs-anim .qs-sub,.qs-store.qs-anim .qs-tabs,.qs-store.qs-anim .qs-card,.qs-store.qs-anim .qs-mode-card{animation:qsFadeUp .55s both cubic-bezier(.16,1,.3,1)}
.qs-store.qs-anim .qs-mode-card:nth-child(2){animation-delay:.05s}
.qs-store.qs-anim .qs-mode-card:nth-child(3){animation-delay:.1s}
.qs-store.qs-anim .qs-mode-card:nth-child(4){animation-delay:.15s}
.qs-store.qs-anim .qs-mode-card:nth-child(n+5){animation-delay:.2s}
.qs-store.qs-anim .qs-sub{animation-delay:.06s}
.qs-store.qs-anim .qs-tabs{animation-delay:.12s}
.qs-store.qs-anim .qs-card:nth-child(2){animation-delay:.06s}
.qs-store.qs-anim .qs-card:nth-child(3){animation-delay:.1s}
.qs-store.qs-anim .qs-card:nth-child(4){animation-delay:.14s}
.qs-store.qs-anim .qs-card:nth-child(5){animation-delay:.18s}
.qs-store.qs-anim .qs-card:nth-child(n+6){animation-delay:.22s}
@media (prefers-reduced-motion:reduce){.qs-store.qs-anim *{animation:none!important}}

/* --- interaction motion: cart, drawer, modals, buttons (always on) --- */
.qs-fab{transition:transform .2s,box-shadow .2s;animation:qsFabIn .34s cubic-bezier(.16,1,.3,1) both}
.qs-fab:hover{transform:translateY(-3px);box-shadow:0 18px 42px color-mix(in srgb,var(--qs-accent) 42%,rgba(0,0,0,.4))}
.qs-fab:active{transform:translateY(0) scale(.97)}
@keyframes qsFabIn{from{opacity:0;transform:translateY(22px) scale(.9)}to{opacity:1;transform:none}}
.qs-fab-badge{animation:qsBadgePop .34s cubic-bezier(.16,1,.3,1)}
@keyframes qsBadgePop{0%{transform:scale(0)}60%{transform:scale(1.25)}100%{transform:scale(1)}}
.qs-overlay{animation:qsOverlayIn .22s ease both}
.qs-drawer-wrap{animation:qsOverlayIn .22s ease both}
@keyframes qsOverlayIn{from{opacity:0}to{opacity:1}}
.qs-modal{animation:qsModalIn .34s cubic-bezier(.16,1,.3,1) both}
@keyframes qsModalIn{from{opacity:0;transform:translateY(16px) scale(.96)}to{opacity:1;transform:none}}
.qs-drawer{animation:qsDrawerIn .38s cubic-bezier(.16,1,.3,1) both}
@keyframes qsDrawerIn{from{transform:translateX(100%)}to{transform:none}}
.qs-line{animation:qsFadeUp .35s both cubic-bezier(.16,1,.3,1)}
.qs-add{animation:qsModalIn .2s cubic-bezier(.16,1,.3,1) both}
.qs-top-card,.qs-players,.qs-ip,.qs-redeem button{animation:qsFadeUp .5s both cubic-bezier(.16,1,.3,1)}
/* Sheen sweep across primary buttons for a premium feel. */
.qs-btn{position:relative;overflow:hidden}
.qs-btn::after{content:"";position:absolute;top:0;left:-70%;width:45%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);transform:skewX(-18deg);transition:left .55s ease;pointer-events:none}
.qs-btn:hover::after{left:135%}
@media (prefers-reduced-motion:reduce){.qs-fab,.qs-fab-badge,.qs-overlay,.qs-drawer-wrap,.qs-modal,.qs-drawer,.qs-line,.qs-add,.qs-top-card,.qs-players,.qs-ip,.qs-redeem button{animation:none!important}.qs-btn::after{display:none}}
`;

function themeOverride(data) {
  if (!data || typeof data !== "object") return "";
  // New format: a CSS string. Trusted source (repo/DB), injected as-is.
  if (typeof data.css === "string") return data.css;

  // Legacy format: a `colors` map -> our custom properties.
  const c = data.colors;
  if (!c || typeof c !== "object") return "";
  const vars = [];
  const set = (name, value) => value && vars.push(`${name}:${value}`);
  set("--qs-bg", c.root?.bg);
  set("--qs-card", c.product?.bg || c.root?.section);
  set("--qs-accent", c.product?.["btn:primary"] || c.header?.button);
  set("--qs-accent-2", c.product?.["btn:secondary"]);
  return vars.length ? `.qs-store{${vars.join(";")}}` : "";
}

export default async function Storefront({ params }) {
  const { id } = await params;

  const shop = await prisma.shop.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      logo: true,
      currency: true,
      theme: true,
      networkIp: true,
      onboardingCompleted: true,
      categories: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, name: true, icon: true },
      },
      products: {
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, icon: true, price: true, categoryId: true },
      },
    },
  });

  if (!shop || !shop.onboardingCompleted) notFound();

  const players = await fetchPlayerCount(shop.networkIp);

  let themeData = null;
  if (shop.theme) {
    const theme = await prisma.theme.findUnique({ where: { id: shop.theme }, select: { data: true } });
    themeData = theme?.data ?? null;
  }

  // Top buyers - public social proof. Summed per player (case-insensitive, so
  // "Kotik" and "kotik" merge) and only real spenders (free/voucher orders are
  // 0 and excluded).
  const topRows = await prisma.$queryRaw`
    SELECT MIN(nickname) AS nickname, SUM(price)::float8 AS total
    FROM "quicksystems"."orders"
    WHERE "shopId" = ${id} AND nickname IS NOT NULL
    GROUP BY LOWER(nickname)
    HAVING SUM(price) > 0
    ORDER BY total DESC
    LIMIT 5`;
  const topBuyers = topRows.map((t) => ({
    nickname: t.nickname,
    total: formatMoney(Number(t.total), shop.currency),
  }));

  const css = BASE_CSS + themeOverride(themeData);

  // Themes can drive layout + motion, not just colours.
  const cfg = {
    hero: "gradient",
    columns: 3,
    cardStyle: "solid",
    glow: true,
    animate: true,
    ...(themeData && typeof themeData.config === "object" ? themeData.config : {}),
  };

  const products = shop.products.map((p) => ({
    id: p.id,
    name: p.name,
    icon: p.icon,
    categoryId: p.categoryId,
    price: Number(p.price),
    priceLabel: formatMoney(Number(p.price), shop.currency),
  }));

  const categories = shop.categories.map((c) => ({ id: c.id, name: c.name, icon: c.icon }));

  return (
    <div
      className={`qs-store${cfg.glow ? " qs-glow" : ""}${cfg.animate ? " qs-anim" : ""}`}
      data-hero={cfg.hero}
      data-cols={String(cfg.columns)}
      data-cards={cfg.cardStyle}
    >
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="qs-wrap">
        <header className="qs-header">
          {shop.logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="qs-logo" src={shop.logo} alt="" />
          )}
          <h1 className="qs-title">{shop.name}</h1>
          <p className="qs-sub">Buy instantly - delivered in-game automatically.</p>
          {shop.networkIp && (
            <StorefrontNetwork
              shopId={shop.id}
              address={shop.networkIp}
              initialOnline={players?.online ?? null}
            />
          )}
        </header>

        <StorefrontProducts shopId={shop.id} products={products} categories={categories} currency={shop.currency} />

        {topBuyers.length > 0 && (
          <div className="qs-top">
            <h2>Top buyers</h2>
            <div className="qs-top-grid">
              {topBuyers.map((b, i) => (
                <div key={i} className={`qs-top-card qs-rank-${i + 1}`}>
                  <span className="qs-head">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`https://mc-heads.net/avatar/${encodeURIComponent(b.nickname)}/40`} alt="" />
                    <span className="qs-rank">{i + 1}</span>
                  </span>
                  <span className="qs-top-name">{b.nickname}</span>
                  <span className="qs-top-amt">{b.total}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <footer className="qs-footer">
          Powered by <a href="/">quickshop</a> &bull; made by{" "}
          <a href="https://kotelek.dev" target="_blank" rel="noopener noreferrer">xKotelek</a>
        </footer>
      </div>
    </div>
  );
}
