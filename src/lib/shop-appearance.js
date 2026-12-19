import { readableOn, strictHex } from "@/lib/color";
import { ENUMS, FONT_STACKS, SECTION_IDS } from "@/lib/theme-contract";

// A shop's own look settings, layered on top of whatever theme it has installed.
// Stored flat on Shop.appearance, only the keys the owner changed. The theme itself is
// never copied or edited, so premium themes stay premium and theme updates still apply.
const FONTS = Object.keys(FONT_STACKS);

export const APPEARANCE_FIELDS = [
  { key: "accent", path: ["tokens", "colors", "accent"], type: "color" },
  { key: "accent2", path: ["tokens", "colors", "accent2"], type: "color" },
  { key: "font", path: ["tokens", "typography", "family"], values: FONTS },
  { key: "headingFont", path: ["tokens", "typography", "headingFamily"], values: FONTS },
  { key: "header", path: ["layout", "header", "style"], values: ENUMS.headerStyle },
  { key: "stickyHeader", path: ["layout", "header", "sticky"], type: "boolean" },
  { key: "hero", path: ["layout", "hero", "style"], values: ENUMS.heroStyle },
  { key: "productLayout", path: ["layout", "products", "layout"], values: ENUMS.productsLayout },
  { key: "columns", path: ["layout", "products", "columns"], values: [2, 3, 4] },
  { key: "cardStyle", path: ["layout", "products", "cardStyle"], values: ENUMS.cardStyle },
  { key: "navigation", path: ["layout", "navigation", "style"], values: ENUMS.navigation },
  { key: "footer", path: ["layout", "footer", "style"], values: ENUMS.footerStyle },
  { key: "buttonVariant", path: ["components", "button", "variant"], values: ENUMS.buttonVariant },
  { key: "buttonShape", path: ["components", "button", "shape"], values: ENUMS.buttonShape },
  { key: "productCard", path: ["components", "productCard", "variant"], values: ENUMS.productCardVariant },
  { key: "priceBadge", path: ["components", "productCard", "showPriceBadge"], type: "boolean" },
  { key: "entrance", path: ["tokens", "motion", "entrance"], type: "boolean" },
  { key: "sections", path: ["layout", "sections"], type: "sections" },
];

const FIELDS = new Map(APPEARANCE_FIELDS.map((field) => [field.key, field]));

const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function checkValue(field, value) {
  if (field.type === "color") return strictHex(value) ?? undefined;
  if (field.type === "boolean") return typeof value === "boolean" ? value : undefined;
  if (field.type === "sections") {
    if (!Array.isArray(value) || value.length < 1 || value.length > SECTION_IDS.length) return undefined;
    if (!value.every((id) => SECTION_IDS.includes(id)) || new Set(value).size !== value.length || !value.includes("products")) return undefined;
    return [...value];
  }
  return field.values.includes(value) ? value : undefined;
}

/** Validates what a shop owner sends. Unknown keys and bad values are errors, null clears everything. */
export function sanitizeAppearance(input) {
  if (input === null) return { ok: true, appearance: null, errors: [] };
  if (!isPlain(input)) return { ok: false, appearance: null, errors: [{ key: "", message: "must be an object" }] };
  const errors = [];
  const out = {};
  for (const [key, value] of Object.entries(input)) {
    const field = FIELDS.get(key);
    if (!field) {
      errors.push({ key, message: "is not a look setting" });
      continue;
    }
    if (value === null) continue;
    const checked = checkValue(field, value);
    if (checked === undefined) errors.push({ key, message: "has an unsupported value" });
    else out[key] = checked;
  }
  if (errors.length) return { ok: false, appearance: null, errors };
  return { ok: true, appearance: Object.keys(out).length ? out : null, errors: [] };
}

/** Reads a stored value leniently: anything no longer valid (an option was retired) is dropped. */
export function storedAppearance(value) {
  if (!isPlain(value)) return null;
  const out = {};
  for (const [key, raw] of Object.entries(value)) {
    const field = FIELDS.get(key);
    const checked = field ? checkValue(field, raw) : undefined;
    if (checked !== undefined) out[key] = checked;
  }
  return Object.keys(out).length ? out : null;
}

function setPath(target, path, value) {
  let node = target;
  for (const part of path.slice(0, -1)) {
    if (!isPlain(node[part])) node[part] = {};
    node = node[part];
  }
  node[path[path.length - 1]] = value;
}

function getPath(source, path) {
  let node = source;
  for (const part of path) {
    if (!isPlain(node) && !Array.isArray(node)) return undefined;
    node = node[part];
  }
  return node;
}

/** The theme with the shop's own settings applied. Call after applyPalette, so colors win over the palette. */
export function applyAppearance(theme, appearance) {
  const settings = storedAppearance(appearance);
  if (!settings || !isPlain(theme)) return theme;
  const out = JSON.parse(JSON.stringify(theme));
  for (const field of APPEARANCE_FIELDS) {
    if (Object.hasOwn(settings, field.key)) setPath(out, field.path, settings[field.key]);
  }
  // Text on accent buttons follows the new accent so it stays readable.
  if (settings.accent) setPath(out, ["tokens", "colors", "accentFg"], readableOn(settings.accent));
  if (settings.accent || settings.accent2) {
    out.shopColors = { accent: settings.accent ?? null, accentFg: settings.accent ? readableOn(settings.accent) : null, accent2: settings.accent2 ?? null };
  }
  return out;
}

/**
 * The shop's own colors once more, after the theme CSS: many themes set their colors in CSS as
 * well, which would otherwise win over the tokens. Values are validated hex, so this is safe.
 */
export function appearanceCss(theme) {
  const colors = theme?.shopColors;
  if (!isPlain(colors)) return "";
  const declarations = [];
  const accent = strictHex(colors.accent);
  const accentFg = strictHex(colors.accentFg);
  const accent2 = strictHex(colors.accent2);
  if (accent) declarations.push(`--qs-accent:${accent}`);
  if (accent && accentFg) declarations.push(`--qs-accent-fg:${accentFg}`);
  if (accent2) declarations.push(`--qs-accent-2:${accent2}`);
  return declarations.length ? `.qs-store.qs-store.qs-store{${declarations.join(";")}}\n` : "";
}

/** What the installed theme uses for every field, so the editor can show "theme default". */
export function appearanceDefaults(theme) {
  const out = {};
  for (const field of APPEARANCE_FIELDS) {
    const value = getPath(theme, field.path);
    out[field.key] = value === undefined ? null : value;
  }
  if (out.productLayout === null) out.productLayout = "grid";
  if (out.entrance === null) out.entrance = true;
  if (out.stickyHeader === null) out.stickyHeader = false;
  if (out.priceBadge === null) out.priceBadge = false;
  return out;
}
