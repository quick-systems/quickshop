// Base styles for the store widgets (src/lib/store-widgets.js). They come before the theme CSS, so a theme or
// the owner's custom CSS can restyle them through the classes listed in the theme contract.
// The announcement bar sits between the page (.qs-wrap, z-index 0) and the cart, dialogs and footer layer
// (.qs-layer, z-index 1, later in the page), so it stays on top while scrolling but never covers a dialog.
export const WIDGETS_CSS = `
.qs-announce{--qs-tone:var(--qs-accent-2);position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;padding:10px 48px 10px 16px;min-height:44px;background:color-mix(in srgb,var(--qs-tone) 22%,var(--qs-bg));border-bottom:1px solid color-mix(in srgb,var(--qs-tone) 40%,transparent);color:var(--qs-fg);font-size:14px;font-weight:700;line-height:1.4;text-align:center}
.qs-announce[data-tone="sale"]{--qs-tone:var(--qs-success,#22c55e)}
.qs-announce[data-tone="warning"]{--qs-tone:var(--qs-warning,#f59e0b)}
.qs-announce-text{overflow-wrap:anywhere}
.qs-announce-link{color:var(--qs-fg);font-weight:900;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}
.qs-announce-close{position:absolute;right:8px;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border:0;border-radius:999px;background:transparent;color:var(--qs-fg);font-size:18px;line-height:1;cursor:pointer;opacity:.75}
.qs-announce-close:hover,.qs-announce-close:focus-visible{opacity:1;background:color-mix(in srgb,var(--qs-fg) 12%,transparent)}
.qs-announce a:focus-visible,.qs-announce button:focus-visible,.qs-discord:focus-visible{outline:2px solid var(--qs-focus,var(--qs-accent-2));outline-offset:2px}
.qs-store[data-sticky="true"] .qs-announce{position:relative}
.qs-discord{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border:1px solid var(--qs-border);border-radius:999px;background:#5865f2;color:#fff;font-size:13px;font-weight:800;text-decoration:none;transition:filter .2s}
.qs-discord:hover{filter:brightness(1.1)}
.qs-goal,.qs-recent{margin:8px 0 32px;padding:18px 20px;border:1px solid var(--qs-border);border-radius:var(--qs-radius);background:var(--qs-card)}
.qs-goal-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 12px}
.qs-goal h2,.qs-recent h2{font-family:var(--qs-heading-font,var(--qs-font,ui-sans-serif,system-ui,-apple-system,sans-serif));font-size:18px;font-weight:900;margin:0;overflow-wrap:anywhere}
.qs-goal-value{color:var(--qs-muted);font-size:14px;font-weight:700}
.qs-goal-value b{color:var(--qs-fg);font-weight:900}
.qs-goal-bar{height:12px;border-radius:999px;background:color-mix(in srgb,var(--qs-fg) 10%,transparent);overflow:hidden}
.qs-goal-fill{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--qs-accent),var(--qs-accent-2));transition:width .6s cubic-bezier(.16,1,.3,1)}
.qs-recent h2{margin:0 0 12px}
.qs-recent-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.qs-recent-item{display:flex;align-items:baseline;justify-content:space-between;gap:12px;font-size:14px;color:var(--qs-fg);overflow-wrap:anywhere}
.qs-recent-item b{font-weight:800}
.qs-recent-ago{color:var(--qs-muted);font-size:12px;white-space:nowrap}
@media (max-width:640px){.qs-announce{font-size:13px;padding-left:12px}.qs-recent-item{flex-direction:column;gap:2px}}
@media (pointer:coarse){.qs-store .qs-announce-close{width:44px;height:44px;right:2px}.qs-store .qs-discord{min-height:44px}}
@media (prefers-reduced-motion:reduce){.qs-goal-fill,.qs-discord{transition:none}}
`;
