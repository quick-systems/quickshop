import { contrastRatio, parseColor } from "@/lib/color-contrast";
import { FONT_STACKS } from "@/lib/theme-contract";
import { checkCustomCss } from "@/lib/theme-css";

const DEFAULT_COLORS = { bg: "#0b0b0f", fg: "#ffffff", muted: "#9a9aa6", card: "#15151b", accent2: "#a855f7", danger: "#f87171", elevated: null };
const ROOT_VARS = { "--qs-bg": "bg", "--qs-fg": "fg", "--qs-muted": "muted", "--qs-card": "card", "--qs-accent-2": "accent2", "--qs-danger": "danger", "--qs-elevated": "elevated" };
const BASE_FONT = "ui-sans-serif,system-ui,-apple-system,sans-serif";
const LAYER = ".qs-store>.qs-layer";
const SHOWN = "visibility:visible!important;opacity:1!important;pointer-events:auto!important;transform:none!important;filter:none!important;mask-image:none!important;-webkit-mask-image:none!important;mix-blend-mode:normal!important";
const BOX_SHOWN = "visibility:visible!important;pointer-events:auto!important;mask-image:none!important;-webkit-mask-image:none!important;mix-blend-mode:normal!important;max-height:none!important";

function hex([r, g, b]) {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

function opaque(value, under) {
  const color = parseColor(value);
  if (!color) return null;
  const base = parseColor(under) ?? [0, 0, 0, 1];
  const a = color[3];
  return hex([0, 1, 2].map((i) => color[i] * a + base[i] * (1 - a)));
}

function readable(candidates, background) {
  for (const candidate of candidates) {
    const color = opaque(candidate, background);
    if (color && contrastRatio(color, background) >= 4.5) return color;
  }
  return contrastRatio("#ffffff", background) >= contrastRatio("#000000", background) ? "#ffffff" : "#000000";
}

function rootColors(customCss) {
  const found = {};
  const checked = checkCustomCss(customCss ?? "");
  if (!checked.ok) return found;
  for (const line of checked.css.split("\n")) {
    const rule = /^\.qs-store\{([^}]*)\}$/.exec(line);
    if (!rule) continue;
    for (const declaration of rule[1].split(";")) {
      const colon = declaration.indexOf(":");
      const key = ROOT_VARS[declaration.slice(0, colon)];
      if (key && parseColor(declaration.slice(colon + 1))) found[key] = declaration.slice(colon + 1);
    }
  }
  return found;
}

export function storefrontPalette(theme) {
  const colors = { ...DEFAULT_COLORS };
  for (const [key, value] of Object.entries(theme?.tokens?.colors ?? {})) {
    if (Object.hasOwn(colors, key) && typeof value === "string" && parseColor(value)) colors[key] = value;
  }
  const palette = theme?.activePalette?.id;
  if (!palette || palette === "default") Object.assign(colors, rootColors(theme?.customCss));
  const bg = opaque(colors.bg, "#000000") ?? DEFAULT_COLORS.bg;
  const card = opaque(colors.elevated ?? colors.card, bg) ?? opaque(colors.card, bg) ?? DEFAULT_COLORS.card;
  const family = theme?.tokens?.typography?.family;
  return {
    bg,
    card,
    footerText: readable([colors.muted, colors.fg], bg),
    footerLink: readable([colors.accent2, colors.fg], bg),
    cardText: readable([colors.fg], card),
    cardMuted: readable([colors.muted, colors.fg], card),
    cardLink: readable([colors.accent2, colors.fg], card),
    danger: readable([colors.danger], card),
    font: typeof family === "string" && Object.hasOwn(FONT_STACKS, family) ? FONT_STACKS[family] : BASE_FONT,
  };
}

const text = (color, size) =>
  `${SHOWN};color:${color}!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important;word-spacing:normal!important;font-size:${size}!important;line-height:1.5!important;text-indent:0!important;background-image:none!important;box-shadow:none!important;position:relative!important;z-index:2!important`;

export function protectionCss(theme) {
  const p = storefrontPalette(theme);
  const halo = `0 0 2px ${p.bg},0 0 2px ${p.bg},0 0 1px ${p.bg}`;
  const panel = `${BOX_SHOWN};background-color:${p.card}!important;background-image:none!important;color:${p.cardText}!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important`;
  const control = `${SHOWN};position:relative!important;z-index:2!important;-webkit-text-fill-color:currentColor!important;text-indent:0!important;box-shadow:none!important`;
  return [
    ".qs-store{visibility:visible!important;opacity:1!important;transform:none!important;filter:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;mask-image:none!important;-webkit-mask-image:none!important}",
    ".qs-store>.qs-wrap{position:relative!important;z-index:0!important;isolation:isolate!important;transform:none!important;filter:none!important;opacity:1!important;visibility:visible!important}",
    `${LAYER}{display:block!important;position:relative!important;z-index:1!important;isolation:isolate!important;${SHOWN};font-family:${p.font}!important;max-width:1100px;margin:0 auto;padding:0 24px;width:100%;min-width:0;overflow:visible!important}`,
    `${LAYER}>.qs-portal{display:block!important;position:static!important;${SHOWN}}`,
    `${LAYER}>.qs-footer{${BOX_SHOWN};box-shadow:none!important;opacity:1!important;transform:none!important;filter:none!important;position:static!important;z-index:auto!important;overflow:visible!important;height:auto!important}`,
    `.qs-store:not([data-footer="columns"])>.qs-layer>.qs-footer{display:block!important}.qs-store[data-footer="columns"]>.qs-layer>.qs-footer{display:flex!important}`,
    `${LAYER}>.qs-footer>.qs-footer-credit{display:inline!important;${text(p.footerText, "max(12px,1em)")};text-shadow:${halo}!important}`,
    `${LAYER}>.qs-footer>.qs-footer-credit>a{display:inline!important;${text(p.footerLink, "max(12px,1em)")};text-shadow:${halo}!important}`,
    `${LAYER}>.qs-footer>.qs-footer-legal{display:flex!important;flex-wrap:wrap!important;${SHOWN};position:relative!important;z-index:3!important;background-color:${p.bg}!important;background-image:none!important;box-shadow:none!important;height:auto!important;max-height:none!important;overflow:visible!important}`,
    `${LAYER}>.qs-footer>.qs-footer-legal>.qs-footer-legal-link{display:inline!important;${text(p.footerLink, "max(12px,1em)")};text-decoration:underline!important;text-shadow:${halo}!important}`,
    `${LAYER} .qs-overlay{display:flex!important;position:fixed!important;inset:0!important;z-index:50!important;${BOX_SHOWN};opacity:1!important;transform:none!important;filter:none!important}`,
    `${LAYER} .qs-drawer-wrap{display:flex!important;position:fixed!important;inset:0!important;z-index:60!important;${BOX_SHOWN};opacity:1!important;transform:none!important;filter:none!important}`,
    `${LAYER} .qs-modal{display:block!important;position:relative!important;z-index:1!important;${panel};opacity:1!important;transform:none!important;filter:none!important}`,
    `${LAYER} .qs-drawer{display:flex!important;position:relative!important;z-index:1!important;${panel};opacity:1!important;transform:none!important;filter:none!important}`,
    `${LAYER} .qs-modal h3,${LAYER} .qs-drawer h3{display:block!important;${SHOWN};color:${p.cardText}!important;-webkit-text-fill-color:currentColor!important}`,
    `${LAYER} .qs-modal>p:not(.qs-buyer-notice):not(.qs-err){display:block!important;${text(p.cardMuted, "13px")};background-color:${p.card}!important;text-shadow:none!important}`,
    `${LAYER} .qs-modal .qs-err{display:block!important;${text(p.danger, "13px")};background-color:${p.card}!important;text-shadow:none!important}`,
    `${LAYER} .qs-modal .qs-buyer-notice{display:block!important;${text(p.cardMuted, "12px")};z-index:3!important;background-color:${p.card}!important;text-shadow:none!important;height:auto!important;max-height:none!important;overflow:visible!important}`,
    `${LAYER} .qs-modal .qs-buyer-notice a{display:inline!important;${text(p.cardLink, "12px")};text-decoration:underline!important;text-shadow:none!important}`,
    `${LAYER} .qs-modal .qs-input{display:block!important;${control};color:${p.cardText}!important}`,
    `${LAYER} .qs-modal-actions{display:flex!important;${SHOWN};position:relative!important;z-index:2!important;box-shadow:none!important;height:auto!important;max-height:none!important;overflow:visible!important}`,
    `${LAYER} .qs-modal-actions>button,${LAYER} .qs-drawer>button{display:inline-block!important;${control}}`,
    `${LAYER} .qs-modal-actions>button:disabled{opacity:.5!important}`,
    `${LAYER} .qs-drawer .qs-line{display:flex!important;${BOX_SHOWN};color:${p.cardText}!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important}`,
    `${LAYER} .qs-drawer .qs-total{display:flex!important;${SHOWN};color:${p.cardText}!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important;font-size:18px!important}`,
    `${LAYER} .qs-drawer .qs-line *,${LAYER} .qs-drawer .qs-total *{visibility:visible!important;opacity:1!important;-webkit-text-fill-color:currentColor!important;letter-spacing:normal!important}`,
    `${LAYER} .qs-fab{display:flex!important;position:fixed!important;z-index:40!important;visibility:visible!important;pointer-events:auto!important}`,
    `${LAYER} *::before,${LAYER} *::after{pointer-events:none!important}`,
  ].join("\n");
}
