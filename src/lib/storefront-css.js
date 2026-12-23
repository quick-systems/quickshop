import { VARIANT_CSS } from "@/lib/theme-css";

export const STOREFRONT_BASE_CSS = `
.qs-store{--qs-bg:#0b0b0f;--qs-fg:#fff;--qs-muted:#9a9aa6;--qs-card:#15151b;--qs-border:rgba(255,255,255,.08);--qs-accent:#611aa8;--qs-accent-2:#a855f7;--qs-accent-fg:#fff;--qs-elevated:var(--qs-card);--qs-focus:var(--qs-accent-2);--qs-radius:16px;min-height:100dvh;background:var(--qs-bg);color:var(--qs-fg);font-family:var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif);font-size:var(--qs-font-size,16px);display:flex;flex-direction:column;overflow-x:clip}
.qs-store *{box-sizing:border-box}
html:has(.qs-store),body:has(.qs-store){overflow-x:clip;max-width:100%}
.qs-wrap{max-width:1100px;margin:0 auto;padding:0 24px;width:100%;flex:1;display:flex;flex-direction:column;min-width:0}
.qs-header{padding:72px 0 26px;text-align:center}
.qs-logo{width:96px;height:96px;border-radius:26px;object-fit:cover;border:1px solid var(--qs-border);display:inline-block;box-shadow:0 0 0 6px color-mix(in srgb,var(--qs-accent) 12%,transparent),0 18px 50px color-mix(in srgb,var(--qs-accent) 30%,transparent)}
.qs-title{font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));margin:24px 0 0;font-size:clamp(32px,6vw,48px);font-weight:var(--qs-heading-weight,900);letter-spacing:var(--qs-heading-tracking,-.03em);line-height:1.05;overflow-wrap:anywhere}
.qs-store[data-hero="gradient"] .qs-title{background:linear-gradient(180deg,var(--qs-fg),color-mix(in srgb,var(--qs-fg) 55%,var(--qs-accent-2)));-webkit-background-clip:text;background-clip:text;color:transparent}
.qs-sub{margin:12px 0 0;color:var(--qs-muted);font-size:16px}
.qs-net{display:inline-flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;margin:16px 0 0}
.qs-players{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border:1px solid var(--qs-border);border-radius:999px;background:color-mix(in srgb,var(--qs-card) 70%,transparent);color:var(--qs-muted);font-size:13px;font-weight:600}
.qs-players b{color:var(--qs-fg);font-weight:900}
.qs-live-dot{width:8px;height:8px;border-radius:999px;background:var(--qs-success,#22c55e);box-shadow:0 0 0 0 color-mix(in srgb,var(--qs-success,#22c55e) 50%,transparent);animation:qsPulse 2s infinite}
@keyframes qsPulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--qs-success,#22c55e) 50%,transparent)}70%{box-shadow:0 0 0 7px transparent}100%{box-shadow:0 0 0 0 transparent}}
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
.qs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,max(var(--qs-col-min,220px),calc((100% - (var(--qs-cols,3) - 1) * 40px) / var(--qs-cols,3)))),1fr));gap:var(--qs-grid-gap,18px);padding:20px 0 64px}
.qs-card{background:var(--qs-card);border:1px solid var(--qs-border);border-radius:var(--qs-radius);overflow:hidden;display:flex;flex-direction:column;position:relative;box-shadow:var(--qs-card-shadow,none)}
.qs-card-media{position:relative;width:100%;aspect-ratio:16/10;overflow:hidden;background:linear-gradient(160deg,color-mix(in srgb,var(--qs-accent) 22%,var(--qs-card)),var(--qs-card))}
.qs-card-media img{width:100%;height:100%;object-fit:cover;display:block}
.qs-card-media .qs-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:color-mix(in srgb,var(--qs-accent-2) 60%,transparent);font-size:34px}
.qs-card-body{padding:16px;display:flex;flex-direction:column;gap:4px;flex:1}
.qs-card-name{font-size:15px;font-weight:800;overflow-wrap:anywhere}
.qs-card-price{color:var(--qs-accent-2);font-weight:900;font-size:18px}
.qs-card-was{color:var(--qs-muted);font-weight:700;font-size:.8em;margin-right:8px;text-decoration:line-through;text-decoration-thickness:2px}
.qs-card-desc{margin:2px 0 0;color:var(--qs-muted);font-size:13px;line-height:1.45;white-space:pre-line;overflow-wrap:anywhere}
.qs-buy{margin-top:auto;padding-top:14px}
.qs-btn{width:100%;cursor:pointer;border:none;border-radius:var(--qs-btn-radius,12px);box-shadow:var(--qs-btn-shadow,none);background:var(--qs-accent);color:var(--qs-accent-fg);font-weight:800;padding:11px;font-size:14px}
.qs-btn:hover{filter:brightness(1.12)}
.qs-btn:disabled{opacity:.5;cursor:not-allowed}
.qs-empty{padding:64px 0;text-align:center;color:var(--qs-muted)}
.qs-footer{border-top:1px solid var(--qs-border);padding:24px 0;text-align:center;color:var(--qs-muted);font-size:13px;margin-top:auto}
.qs-footer a{color:var(--qs-accent-2);text-decoration:none}
.qs-footer-legal{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 14px;margin-top:8px}
.qs-footer .qs-footer-legal-link{text-decoration:underline;text-underline-offset:2px}
.qs-modal .qs-buyer-notice{margin:14px 0 0;color:var(--qs-muted);font-size:12px;line-height:1.5}
.qs-modal .qs-buyer-notice a{color:var(--qs-accent-2);text-decoration:underline}
.qs-overlay{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.7);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.qs-modal{width:100%;max-width:400px;max-height:calc(100dvh - 48px);overflow-y:auto;background:var(--qs-elevated,var(--qs-card));border:1px solid var(--qs-border);border-radius:var(--qs-radius);padding:24px}
.qs-modal h3{margin:0;font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));font-size:18px;font-weight:800;overflow-wrap:anywhere}
.qs-modal p{margin:6px 0 0;color:var(--qs-muted);font-size:13px}
.qs-input{width:100%;box-sizing:border-box;margin-top:14px;border:1px solid var(--qs-border);background:color-mix(in srgb,var(--qs-fg) 4%,transparent);color:var(--qs-fg);border-radius:var(--qs-input-radius,12px);padding:11px 14px;font-size:14px;outline:none}
.qs-input:focus{border-color:var(--qs-accent-2)}
.qs-modal-actions{display:flex;gap:8px;margin-top:16px}
.qs-btn-ghost{flex:0 0 auto;cursor:pointer;border:1px solid var(--qs-border);background:transparent;color:var(--qs-fg);border-radius:var(--qs-btn-radius,12px);padding:11px 16px;font-weight:700;font-size:14px}
.qs-banner{margin:0 0 8px;border:1px solid var(--qs-accent-2);border-radius:12px;padding:12px 16px;color:var(--qs-fg);font-weight:700;text-align:center;background:color-mix(in srgb,var(--qs-accent-2) 12%,transparent)}
.qs-err{margin-top:12px;color:var(--qs-danger,#f87171);font-size:13px}
.qs-add{display:flex;align-items:center;gap:8px}
.qs-qty{display:flex;align-items:center;gap:10px;flex:1;justify-content:space-between;border:1px solid var(--qs-border);border-radius:12px;padding:6px 10px}
.qs-qty button{cursor:pointer;border:none;background:transparent;color:var(--qs-fg);font-size:18px;font-weight:800;line-height:1;padding:0 6px}
.qs-qty button:disabled{opacity:.35;cursor:not-allowed}
.qs-qty span{font-weight:800}
.qs-store{padding-bottom:var(--qs-consent-h,0px)}
@media (max-width:1023px){.qs-store .qs-fab{bottom:calc(20px + var(--qs-consent-h,0px))}}
.qs-fab{position:fixed;right:20px;bottom:20px;z-index:40;display:flex;align-items:center;gap:10px;cursor:pointer;border:none;border-radius:999px;background:var(--qs-accent);color:var(--qs-accent-fg);font-weight:800;padding:14px 20px;box-shadow:0 12px 30px rgba(0,0,0,.4)}
.qs-fab-badge{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;border-radius:999px;background:color-mix(in srgb,var(--qs-accent-fg) 25%,transparent);font-size:12px;padding:0 6px}
.qs-drawer-wrap{position:fixed;inset:0;z-index:60;display:flex;justify-content:flex-end;background:rgba(0,0,0,.6);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.qs-drawer{width:100%;max-width:400px;height:100%;background:var(--qs-elevated,var(--qs-card));border-left:1px solid var(--qs-border);display:flex;flex-direction:column;padding:24px;overflow-y:auto}
.qs-drawer h3{margin:0 0 16px;font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));font-size:20px;font-weight:900}
.qs-line{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--qs-border)}
.qs-line-name{flex:1;min-width:0;font-weight:700;overflow-wrap:anywhere}
.qs-line-name small{display:block;color:var(--qs-muted);font-weight:500;margin-top:2px}
.qs-remove{cursor:pointer;border:none;background:transparent;color:var(--qs-muted);font-size:18px}
.qs-total{display:flex;justify-content:space-between;align-items:center;margin:16px 0;font-size:18px;font-weight:900}
.qs-top{margin:8px 0 40px}
.qs-top h2{font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));font-size:20px;font-weight:900;margin:0 0 16px}
.qs-top-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}
.qs-top-card{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:2px 12px;background:var(--qs-card);border:1px solid var(--qs-border);border-radius:14px;padding:14px 16px;transition:transform .25s cubic-bezier(.16,1,.3,1),border-color .25s,box-shadow .25s}
.qs-top-card:hover{transform:translateY(-3px);border-color:var(--qs-accent-2);box-shadow:0 12px 34px color-mix(in srgb,var(--qs-accent) 18%,transparent)}
.qs-head{position:relative;flex:0 0 auto;grid-row:span 2;width:40px;height:40px}
.qs-head img{width:40px;height:40px;border-radius:9px;image-rendering:pixelated;background:var(--qs-bg);border:1px solid var(--qs-border);display:block}
.qs-rank{position:absolute;right:-6px;bottom:-6px;display:flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:999px;background:var(--qs-accent);color:var(--qs-accent-fg);font-weight:900;font-size:11px;border:2px solid var(--qs-card)}
.qs-rank-1 .qs-rank{background:#f5c518;color:#3a2c00}
.qs-rank-2 .qs-rank{background:#cbd5e1;color:#1f2937}
.qs-rank-3 .qs-rank{background:#d08a4e;color:#2a1400}
.qs-top-name{flex:1;min-width:0;font-weight:800;overflow-wrap:anywhere;align-self:end}
.qs-top-amt{color:var(--qs-accent-2);font-weight:800;font-size:13px;flex:0 0 auto;align-self:start}
.qs-modes{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;padding:20px 0 64px}
.qs-mode-card{cursor:pointer;text-align:left;display:flex;flex-direction:column;gap:6px;background:var(--qs-card);border:1px solid var(--qs-border);border-radius:var(--qs-radius);padding:22px;color:var(--qs-fg);position:relative;overflow:hidden;transition:transform .25s cubic-bezier(.16,1,.3,1),border-color .25s,box-shadow .25s}
.qs-mode-card:hover{transform:translateY(-4px);border-color:var(--qs-accent-2);box-shadow:0 14px 44px color-mix(in srgb,var(--qs-accent) 24%,transparent)}
.qs-mode-icon{width:52px;height:52px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,color-mix(in srgb,var(--qs-accent) 32%,var(--qs-card)),var(--qs-card));margin-bottom:6px;overflow:hidden}
.qs-mode-icon img{width:100%;height:100%;object-fit:cover}
.qs-mode-icon .qs-ph{color:var(--qs-accent-2);font-size:24px}
.qs-mode-name{font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));font-size:18px;font-weight:900;letter-spacing:-.01em}
.qs-mode-count{color:var(--qs-muted);font-size:13px;font-weight:600}
.qs-modebar{display:flex;align-items:center;gap:14px;padding:16px 0 4px}
.qs-back{cursor:pointer;border:1px solid var(--qs-border);background:var(--qs-card);color:var(--qs-fg);border-radius:999px;padding:8px 16px;font-weight:800;font-size:13px;transition:border-color .2s,color .2s}
.qs-back:hover{border-color:var(--qs-accent-2)}
.qs-modebar-name{font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));font-weight:900;font-size:18px}
.qs-store[data-hero="gradient"] .qs-header{position:relative}
.qs-store[data-hero="gradient"] .qs-header::before{content:"";position:absolute;inset:-80px 0 auto;height:420px;background:radial-gradient(56% 100% at 50% 0,color-mix(in srgb,var(--qs-accent) 48%,transparent),transparent 72%);pointer-events:none;z-index:0;animation:qsGlow 7s ease-in-out infinite}
@keyframes qsGlow{0%,100%{opacity:.82;transform:translateY(0) scale(1)}50%{opacity:1;transform:translateY(-6px) scale(1.04)}}
@keyframes qsSpin{to{transform:rotate(360deg)}}
@keyframes qsSpinReverse{to{transform:rotate(-360deg)}}
@keyframes qsDrift{from{background-position:0 0}to{background-position:480px 240px}}
@keyframes qsShimmer{from{background-position:200% 0}to{background-position:-200% 0}}
@keyframes qsFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes qsEmber{0%{transform:translateY(40px);opacity:0}15%{opacity:1}100%{transform:translateY(-160px);opacity:0}}
@keyframes qsTwinkle{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes qsSway{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
@keyframes qsHue{to{filter:hue-rotate(360deg)}}
@keyframes qsBreathe{0%,100%{opacity:.7}50%{opacity:1}}
@keyframes qsSweep{from{transform:translateX(-160%) skewX(-18deg)}to{transform:translateX(260%) skewX(-18deg)}}
@media (prefers-reduced-motion:reduce){.qs-store[data-hero="gradient"] .qs-header::before{animation:none}}
.qs-store[data-hero="gradient"] .qs-header>*{position:relative;z-index:1}
.qs-store[data-cards="glass"] .qs-card{background:color-mix(in srgb,var(--qs-card) 65%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.qs-store[data-cols="4"]{--qs-cols:4;--qs-col-min:180px}
.qs-store[data-cols="2"] .qs-grid,.qs-store[data-cols="4"] .qs-grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,max(var(--qs-col-min,220px),calc((100% - (var(--qs-cols,3) - 1) * 40px) / var(--qs-cols,3)))),1fr))}
.qs-store[data-cols="2"]{--qs-cols:2;--qs-col-min:280px}
.qs-store.qs-glow .qs-btn{box-shadow:0 8px 26px color-mix(in srgb,var(--qs-accent) 45%,transparent)}
.qs-store.qs-glow .qs-card:hover{border-color:var(--qs-accent-2);box-shadow:0 12px 44px color-mix(in srgb,var(--qs-accent) 22%,transparent)}
.qs-card{transition:transform .25s cubic-bezier(.16,1,.3,1),border-color .25s,box-shadow .25s}
.qs-card:hover{transform:translateY(-4px)}
.qs-card-media img{transition:transform .4s cubic-bezier(.16,1,.3,1)}
.qs-card:hover .qs-card-media img{transform:scale(1.07)}
.qs-btn{transition:filter .2s,box-shadow .2s,transform .08s}
.qs-btn:active{transform:translateY(1px)}
@keyframes qsFadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
.qs-store.qs-anim .qs-title,.qs-store.qs-anim .qs-sub,.qs-store.qs-anim .qs-tabs,.qs-store.qs-anim .qs-card,.qs-store.qs-anim .qs-mode-card{animation:qsFadeUp .55s backwards cubic-bezier(.16,1,.3,1)}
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
.qs-fab{transition:transform .2s,box-shadow .2s;animation:qsFabIn .34s cubic-bezier(.16,1,.3,1) both}
.qs-fab:hover{transform:translateY(-3px);box-shadow:0 18px 42px color-mix(in srgb,var(--qs-accent) 42%,rgba(0,0,0,.4))}
.qs-fab:active{transform:translateY(0) scale(.97)}
@keyframes qsFabIn{from{opacity:0;transform:translateY(22px) scale(.9)}to{opacity:1;transform:none}}
.qs-fab-badge{animation:qsBadgePop .34s cubic-bezier(.16,1,.3,1)}
@keyframes qsBadgePop{0%{transform:scale(0)}60%{transform:scale(1.25)}100%{transform:scale(1)}}
.qs-overlay{animation:qsLayerIn .22s ease both}
.qs-drawer-wrap{animation:qsLayerIn .22s ease both}
@keyframes qsLayerIn{from{background-color:transparent}}
@keyframes qsOverlayIn{from{opacity:0}to{opacity:1}}
.qs-modal{animation:qsLayerModalIn .34s cubic-bezier(.16,1,.3,1) both}
@keyframes qsLayerModalIn{from{translate:0 16px;scale:.96}to{translate:none;scale:none}}
@keyframes qsModalIn{from{opacity:0;transform:translateY(16px) scale(.96)}to{opacity:1;transform:none}}
.qs-drawer{animation:qsLayerDrawerIn .38s cubic-bezier(.16,1,.3,1) both}
@keyframes qsLayerDrawerIn{from{translate:100% 0}to{translate:none}}
@keyframes qsDrawerIn{from{transform:translateX(100%)}to{transform:none}}
.qs-line{animation:qsFadeUp .35s both cubic-bezier(.16,1,.3,1)}
.qs-add{animation:qsModalIn .2s cubic-bezier(.16,1,.3,1) both}
.qs-top-card,.qs-players,.qs-ip,.qs-redeem button{animation:qsFadeUp .5s both cubic-bezier(.16,1,.3,1)}
.qs-btn{position:relative;overflow:hidden}
.qs-btn::after{content:"";position:absolute;top:0;left:-70%;width:45%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);transform:skewX(-18deg);transition:left .55s ease;pointer-events:none}
.qs-btn:hover::after{left:135%}
@media (prefers-reduced-motion:reduce){.qs-fab,.qs-fab-badge,.qs-overlay,.qs-drawer-wrap,.qs-modal,.qs-drawer,.qs-line,.qs-add,.qs-top-card,.qs-players,.qs-ip,.qs-redeem button{animation:none!important}.qs-btn::after{display:none}}
.qs-store a:focus-visible,.qs-store button:focus-visible{outline:2px solid var(--qs-focus,var(--qs-accent-2));outline-offset:2px}
.qs-store .qs-input:focus-visible{outline:2px solid var(--qs-focus,var(--qs-accent-2));outline-offset:1px}
.qs-overlay[data-closing],.qs-drawer-wrap[data-closing]{animation:qsLayerOut .18s ease both}
@media (pointer:coarse){.qs-store .qs-tab,.qs-store .qs-btn,.qs-store .qs-btn-ghost,.qs-store .qs-back,.qs-store .qs-redeem button,.qs-store .qs-ip,.qs-store .qs-motd-link,.qs-store .qs-fab{min-height:44px}.qs-store .qs-qty button,.qs-store .qs-remove{min-width:44px;min-height:44px}.qs-store .qs-footer-legal-link,.qs-store .qs-footer-credit a{padding:14px 4px}}
.qs-overlay[data-closing] .qs-modal{animation:qsLayerModalOut .18s cubic-bezier(.4,0,1,1) both}
.qs-drawer-wrap[data-closing] .qs-drawer{animation:qsLayerDrawerOut .22s cubic-bezier(.4,0,1,1) both}
@keyframes qsLayerOut{to{background-color:transparent}}
@keyframes qsLayerModalOut{to{translate:0 12px;scale:.97}}
@keyframes qsLayerDrawerOut{to{translate:100% 0}}
.qs-store[data-motion="none"] *,.qs-store[data-motion="none"] *::before,.qs-store[data-motion="none"] *::after{animation:none!important;transition:none!important}
.qs-store[data-motion="lively"] .qs-card:hover{transform:translateY(-6px) scale(1.01)}
.qs-store[data-motion="lively"] .qs-mode-card:hover{transform:translateY(-6px) scale(1.015)}
.qs-store[data-motion="lively"] .qs-btn:hover{transform:translateY(-1px)}
.qs-store[data-motion="lively"].qs-anim .qs-card,.qs-store[data-motion="lively"].qs-anim .qs-mode-card{animation-duration:.7s}
@media (prefers-reduced-motion:reduce){.qs-overlay[data-closing],.qs-drawer-wrap[data-closing],.qs-overlay[data-closing] .qs-modal,.qs-drawer-wrap[data-closing] .qs-drawer{animation:none!important}.qs-store[data-motion="lively"] .qs-card:hover,.qs-store[data-motion="lively"] .qs-mode-card:hover,.qs-store[data-motion="lively"] .qs-btn:hover{transform:none}}
`;

export const MOTD_CSS = `
.qs-motd{display:flex;flex-direction:column;align-items:flex-start;gap:10px;margin:8px 0 12px;padding:20px 22px;background:var(--qs-card);border:1px solid var(--qs-border);border-radius:var(--qs-radius);box-shadow:var(--qs-card-shadow,none);color:var(--qs-fg);min-width:0}
.qs-motd>*{max-width:100%;overflow-wrap:anywhere}
.qs-motd-highlight{--qs-tone:var(--qs-accent-2);margin:0;padding:6px 12px;border-radius:999px;border:1px solid color-mix(in srgb,var(--qs-tone) 45%,transparent);background:color-mix(in srgb,var(--qs-tone) 16%,transparent);color:var(--qs-fg);font-size:13px;font-weight:800;line-height:1.35}
.qs-motd-highlight[data-tone="success"]{--qs-tone:var(--qs-success,#22c55e)}
.qs-motd-highlight[data-tone="warning"]{--qs-tone:var(--qs-warning,#f59e0b)}
.qs-motd-highlight[data-tone="danger"]{--qs-tone:var(--qs-danger,#f87171)}
.qs-store[data-notice="solid"] .qs-motd-highlight{background:var(--qs-tone);border-color:transparent;color:var(--qs-bg)}
.qs-store[data-notice="outline"] .qs-motd-highlight{background:transparent}
.qs-motd-title{margin:0;font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));font-size:22px;font-weight:var(--qs-heading-weight,900);letter-spacing:var(--qs-heading-tracking,-.02em);line-height:1.2}
.qs-motd-body{margin:0;font-size:15px;line-height:1.6;color:var(--qs-fg)}
.qs-motd-notice{align-self:stretch;margin:0;padding:10px 14px;border-left:3px solid var(--qs-accent-2);border-radius:8px;background:color-mix(in srgb,var(--qs-accent) 10%,transparent);color:var(--qs-muted);font-size:13px;line-height:1.5}
.qs-motd-body a,.qs-motd-notice a{color:var(--qs-accent-2);text-decoration:underline;text-underline-offset:2px}
.qs-motd-links{display:flex;flex-wrap:wrap;gap:8px}
.qs-motd-link{display:inline-flex;align-items:center;padding:7px 14px;border:1px solid var(--qs-border);border-radius:999px;background:color-mix(in srgb,var(--qs-card) 70%,transparent);color:var(--qs-fg);font-size:13px;font-weight:700;text-decoration:none;transition:border-color .2s,color .2s}
.qs-motd-link:hover{border-color:var(--qs-accent-2);color:var(--qs-accent-2)}
.qs-store[data-spacing="compact"] .qs-motd{padding:14px 16px;gap:8px}
.qs-store[data-spacing="relaxed"] .qs-motd{padding:26px 28px;gap:12px}
.qs-store.qs-anim .qs-motd{animation:qsFadeUp .5s both cubic-bezier(.16,1,.3,1)}
@media (prefers-reduced-motion:reduce){.qs-store.qs-anim .qs-motd{animation:none}}
`;

// The catalog tools and product details (StorefrontProducts.js, ProductFacts.js): search and sort, the featured row,
// badges, the sale countdown, stock, bundle contents, option chips and the checkout summary. Part of the theme DOM
// contract, so themes can restyle them; the defaults follow the theme's own colours, corners and badge style.
export const CATALOG_CSS = `
.qs-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:16px 0 0}
.qs-toolbar .qs-input{margin-top:0}
.qs-search{flex:1 1 240px;min-width:0}
.qs-sort{display:flex;align-items:center;gap:8px;flex:0 1 auto;color:var(--qs-muted);font-size:13px;font-weight:700}
.qs-sort-label{white-space:nowrap}
.qs-sort-select{width:auto;min-width:0;cursor:pointer}
.qs-sort-select option{background:var(--qs-elevated,var(--qs-card));color:var(--qs-fg)}
@media (max-width:480px){.qs-sort{flex:1 1 100%}.qs-sort-select{flex:1}}
.qs-featured{padding:20px 0 0}
.qs-featured-title{margin:0;font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));font-size:20px;font-weight:var(--qs-heading-weight,900);letter-spacing:var(--qs-heading-tracking,-.02em)}
.qs-featured .qs-grid{padding-bottom:12px}
.qs-badges{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px;padding:0;list-style:none}
.qs-badge{display:inline-flex;align-items:center;padding:3px 9px;border:1px solid transparent;border-radius:999px;background:color-mix(in srgb,var(--qs-accent) 24%,var(--qs-card));color:var(--qs-fg);font-size:11px;font-weight:800;line-height:1.4;letter-spacing:.02em}
.qs-badge-sale{background:var(--qs-danger,#ef4444);color:#fff}
.qs-badge-new{background:color-mix(in srgb,var(--qs-success,#22c55e) 26%,var(--qs-card))}
.qs-badge-sold-out{background:color-mix(in srgb,var(--qs-muted) 30%,var(--qs-card))}
.qs-store[data-badge="solid"] .qs-badge:not(.qs-badge-sale):not(.qs-badge-sold-out){background:var(--qs-accent);color:var(--qs-accent-fg)}
.qs-store[data-badge="outline"] .qs-badge{background:transparent;border-color:currentColor;color:var(--qs-accent-2)}
.qs-store[data-badge="outline"] .qs-badge-sale{color:var(--qs-danger,#f87171)}
.qs-store[data-badge="outline"] .qs-badge-sold-out{color:var(--qs-muted)}
.qs-countdown{margin:2px 0 0;color:var(--qs-muted);font-size:12px;font-weight:700}
.qs-countdown time{color:var(--qs-fg);font-variant-numeric:tabular-nums}
.qs-stock{margin:2px 0 0;color:var(--qs-warning,#f59e0b);font-size:12px;font-weight:800}
.qs-includes{margin:2px 0 0;color:var(--qs-muted);font-size:12px;line-height:1.45;overflow-wrap:anywhere}
.qs-min-note{margin:4px 0 0;color:var(--qs-muted);font-size:12px}
.qs-variants{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0;padding:0;border:0;min-width:0}
.qs-variant-label{float:left;width:100%;margin:0 0 2px;padding:0;color:var(--qs-muted);font-size:12px;font-weight:700}
.qs-variant{position:relative;display:inline-flex;flex-direction:column;align-items:flex-start;gap:1px;cursor:pointer;padding:7px 11px;border:1px solid var(--qs-border);border-radius:var(--qs-btn-radius,12px);background:color-mix(in srgb,var(--qs-fg) 4%,transparent);color:var(--qs-fg);font-size:13px;line-height:1.25;transition:border-color .2s,background-color .2s}
.qs-variant:hover{border-color:var(--qs-accent-2)}
.qs-variant.active{border-color:var(--qs-accent-2);background:color-mix(in srgb,var(--qs-accent) 18%,transparent)}
.qs-variant-input{position:absolute;width:1px;height:1px;margin:0;opacity:0;pointer-events:none}
.qs-variant:has(.qs-variant-input:focus-visible){outline:2px solid var(--qs-focus,var(--qs-accent-2));outline-offset:2px}
.qs-variant-name{font-weight:800;overflow-wrap:anywhere}
.qs-variant-price{color:var(--qs-accent-2);font-size:12px;font-weight:800}
.qs-variant-price .qs-card-was{margin-right:6px}
.qs-variants:disabled .qs-variant{cursor:not-allowed;opacity:.55}
.qs-card-soldout .qs-card-media{filter:grayscale(.6);opacity:.7}
.qs-store[data-products="list"] .qs-card-body>:not(.qs-buy){grid-column:1}
.qs-line-variant{color:var(--qs-accent-2);font-weight:700}
.qs-summary{margin:14px 0 0;padding:12px 14px;border:1px solid var(--qs-border);border-radius:12px;background:color-mix(in srgb,var(--qs-fg) 3%,transparent)}
.qs-summary-lines{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}
.qs-summary-line{display:flex;justify-content:space-between;gap:12px;font-size:13px}
.qs-summary-name{min-width:0;font-weight:700;overflow-wrap:anywhere}
.qs-summary-name small{display:block;margin-top:2px;color:var(--qs-muted);font-weight:500}
.qs-summary-price{white-space:nowrap;font-weight:700}
.qs-subtotal,.qs-discount{display:flex;justify-content:space-between;gap:12px;margin-top:10px;padding-top:10px;border-top:1px solid var(--qs-border);color:var(--qs-muted);font-size:13px}
.qs-discount{margin-top:6px;padding-top:0;border-top:0;color:var(--qs-success,#22c55e);font-weight:700}
.qs-summary .qs-total{margin:8px 0 0;font-size:16px}
.qs-promo{display:flex;align-items:stretch;gap:8px}
.qs-promo .qs-input{flex:1;min-width:0}
.qs-promo .qs-btn-ghost{margin-top:14px}
.qs-modal .qs-promo-msg{margin:8px 0 0}
.qs-modal .qs-err{color:var(--qs-danger,#f87171)}
@media (pointer:coarse){.qs-store .qs-variant,.qs-store .qs-sort-select,.qs-store .qs-search{min-height:44px}}
`;

const REDUCED_MOTION_CSS = `@media (prefers-reduced-motion:reduce){.qs-store *,.qs-store *::before,.qs-store *::after{animation:none!important}.qs-store .qs-card,.qs-store .qs-card-media img,.qs-store .qs-mode-card,.qs-store .qs-top-card,.qs-store .qs-fab{transition:none!important}.qs-store .qs-card:hover,.qs-store .qs-card:hover .qs-card-media img,.qs-store .qs-mode-card:hover,.qs-store .qs-top-card:hover,.qs-store .qs-fab:hover{transform:none!important}}
`;

// Product pages (StorefrontView.js renderDetail, the buy panel in StorefrontProducts.js): breadcrumbs, the picture,
// the buy panel, the description and the related product cards. Part of the theme DOM contract, so these come before
// the theme CSS and a theme rule of the same specificity wins. The layout follows the theme's colors, corners and
// shadows: picture and description on the left, the buy panel on the right (sticky), one column on phones.
export const DETAIL_CSS = `
.qs-title-link,.qs-card-link{color:inherit;text-decoration:none}
.qs-title-link:hover,.qs-card-link:hover{text-decoration:underline;text-underline-offset:3px}
.qs-crumbs{margin:24px 0 0}
.qs-crumbs ol{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0;padding:0;list-style:none;color:var(--qs-muted);font-size:13px;font-weight:600}
.qs-crumbs li{min-width:0;overflow-wrap:anywhere}
.qs-crumbs li+li::before{content:"/";margin-right:6px;opacity:.6}
.qs-crumbs a{color:var(--qs-accent-2);text-decoration:none}
.qs-crumbs a:hover{text-decoration:underline;text-underline-offset:3px}
.qs-crumbs [aria-current]{color:var(--qs-fg)}
.qs-section-product{padding:16px 0 0}
.qs-detail{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;align-items:start}
.qs-detail-media{position:relative;width:100%;aspect-ratio:4/3;overflow:hidden;border:1px solid var(--qs-border);border-radius:var(--qs-radius);background:radial-gradient(120% 90% at 50% 0,color-mix(in srgb,var(--qs-accent) 26%,var(--qs-card)),var(--qs-card));box-shadow:var(--qs-card-shadow,none)}
.qs-detail-media img{display:block;width:100%;height:100%;object-fit:contain;padding:clamp(12px,5%,36px)}
.qs-detail-media .qs-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:color-mix(in srgb,var(--qs-accent-2) 60%,transparent);font-size:64px}
.qs-detail-body{display:flex;flex-direction:column;gap:12px;min-width:0;padding:24px;background:var(--qs-card);border:1px solid var(--qs-border);border-radius:var(--qs-radius);box-shadow:var(--qs-card-shadow,none)}
.qs-detail-body .qs-badges{margin:0}
.qs-detail-category{margin:0;color:var(--qs-muted);font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.08em}
.qs-detail-name{margin:0;font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));font-size:clamp(26px,3.4vw,36px);font-weight:var(--qs-heading-weight,900);letter-spacing:var(--qs-heading-tracking,-.02em);line-height:1.1;overflow-wrap:anywhere}
.qs-detail-price{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;margin:0;color:var(--qs-accent-2);font-size:28px;font-weight:900;line-height:1.15}
.qs-detail-price .qs-card-was{margin:0;font-size:.6em}
.qs-detail-body .qs-stock{margin:0}
.qs-detail-buy{display:flex;flex-direction:column;gap:12px;margin-top:4px;padding-top:16px;border-top:1px solid var(--qs-border)}
.qs-detail-buy .qs-banner{margin:0}
.qs-detail-buy .qs-countdown,.qs-detail-buy .qs-min-note,.qs-detail-buy .qs-variants{margin:0}
.qs-detail-actions{display:flex;flex-direction:column;gap:10px}
.qs-detail-actions .qs-btn{padding:14px 18px;font-size:15px}
.qs-detail-actions .qs-btn-ghost{width:100%;padding:13px 18px}
.qs-detail-actions .qs-btn-ghost:hover{border-color:var(--qs-accent-2)}
.qs-detail-actions .qs-btn-ghost:disabled{opacity:.5;cursor:not-allowed}
.qs-detail-actions .qs-add{width:100%}
.qs-detail-actions .qs-qty{padding:8px 12px}
.qs-detail-perks{display:flex;flex-direction:column;gap:8px;margin:0;padding:14px 0 0;border-top:1px solid var(--qs-border);list-style:none;color:var(--qs-muted);font-size:13px;font-weight:600;line-height:1.4}
.qs-detail-perks li{display:flex;align-items:center;gap:10px}
.qs-detail-perks li::before{content:"\\2713";display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:20px;height:20px;border-radius:999px;background:color-mix(in srgb,var(--qs-success,#22c55e) 18%,transparent);color:var(--qs-success,#22c55e);font-size:11px;font-weight:900}
.qs-detail-info{display:flex;flex-direction:column;gap:10px;min-width:0;padding:22px 24px;background:var(--qs-card);border:1px solid var(--qs-border);border-radius:var(--qs-radius);box-shadow:var(--qs-card-shadow,none)}
.qs-detail-heading{margin:0;color:var(--qs-muted);font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.08em}
.qs-detail-desc{margin:0;color:var(--qs-fg);font-size:15px;line-height:1.65;white-space:pre-line;overflow-wrap:anywhere}
.qs-detail-info .qs-includes{margin:0;font-size:14px}
@media (min-width:820px){.qs-detail{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);column-gap:28px;row-gap:18px}.qs-detail-media{grid-column:1;grid-row:1}.qs-detail-info{grid-column:1;grid-row:2}.qs-detail-body{grid-column:2;grid-row:1;position:sticky;top:20px}.qs-detail:has(.qs-detail-info) .qs-detail-body{grid-row:1 / span 2}}
.qs-section-related{padding:40px 0 0}
.qs-related-title{margin:0;font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));font-size:22px;font-weight:var(--qs-heading-weight,900);letter-spacing:var(--qs-heading-tracking,-.02em)}
.qs-grid.qs-related{padding-top:16px}
/* Related products: two per row, four from 900px, whatever columns the catalog uses (themes style the cards, not the count). */
.qs-store .qs-section-related .qs-grid.qs-related{grid-template-columns:repeat(2,minmax(0,1fr))}
@media (min-width:900px){.qs-store .qs-section-related .qs-grid.qs-related{grid-template-columns:repeat(4,minmax(0,1fr))}}
.qs-related .qs-card-link::after{content:"";position:absolute;inset:0;z-index:2}
.qs-related .qs-btn{display:block;text-align:center}
.qs-store[data-page="product"] .qs-wrap{padding-bottom:24px}
.qs-store[data-page="product"] .qs-sub,.qs-store[data-page="product"] .qs-hero-art{display:none}
@media (max-width:640px){.qs-crumbs{margin-top:16px}.qs-detail-body,.qs-detail-info{padding:18px}.qs-detail-price{font-size:24px}.qs-grid.qs-related{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.qs-related .qs-card-body{padding:12px}.qs-related .qs-card-name{font-size:14px}}
`;

// The server details block and the product index (StorefrontView.js). Kept out of STOREFRONT_CSS: these classes
// are not part of the theme DOM contract, so themes cannot target them.
export const PAGES_CSS = `
.qs-about{display:flex;flex-direction:column;gap:12px;padding:20px 22px;background:var(--qs-card);border:1px solid var(--qs-border);border-radius:var(--qs-radius);box-shadow:var(--qs-card-shadow,none)}
.qs-about h2{margin:0;font-size:20px}
.qs-about-desc{margin:0;font-size:15px;line-height:1.6;white-space:pre-line;overflow-wrap:anywhere}
.qs-about-facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin:0}
.qs-about-facts dt{color:var(--qs-muted);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
.qs-about-facts dd{margin:4px 0 0;font-weight:700;overflow-wrap:anywhere}
.qs-about-ip{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.qs-about-links{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}
.qs-about-link{display:inline-flex;padding:7px 14px;border:1px solid var(--qs-border);border-radius:999px;color:var(--qs-fg);font-size:13px;font-weight:700;text-decoration:none}
.qs-about-link:hover{border-color:var(--qs-accent-2);color:var(--qs-accent-2)}
.qs-index{margin:28px 0 0;color:var(--qs-muted);font-size:13px}
.qs-index-title{margin:0 0 8px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.06em}
.qs-index ul{display:flex;flex-wrap:wrap;gap:6px 16px;margin:0;padding:0;list-style:none}
.qs-index a{color:var(--qs-muted);text-decoration:none}
.qs-index a:hover{color:var(--qs-accent-2);text-decoration:underline;text-underline-offset:3px}
`;

export const STOREFRONT_CSS = `${STOREFRONT_BASE_CSS}${MOTD_CSS}${CATALOG_CSS}${VARIANT_CSS}${DETAIL_CSS}${REDUCED_MOTION_CSS}\n`;
