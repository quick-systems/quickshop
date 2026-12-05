const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB = /^rgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*(?:[,/]\s*([0-9.]+%?)\s*)?\)$/i;
const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0] };

export function parseColor(value) {
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();
  if (Object.hasOwn(NAMED, text)) return NAMED[text];
  const hex = HEX.exec(text);
  if (hex) {
    let digits = hex[1];
    if (digits.length <= 4) digits = [...digits].map((d) => d + d).join("");
    const n = (i) => parseInt(digits.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), digits.length === 8 ? n(6) / 255 : 1];
  }
  const rgb = RGB.exec(text);
  if (rgb) {
    const channel = (v) => Math.max(0, Math.min(255, Number(v)));
    let alpha = 1;
    if (rgb[4] !== undefined) alpha = rgb[4].endsWith("%") ? Number(rgb[4].slice(0, -1)) / 100 : Number(rgb[4]);
    if (![rgb[1], rgb[2], rgb[3]].every((v) => Number.isFinite(Number(v))) || !Number.isFinite(alpha)) return null;
    return [channel(rgb[1]), channel(rgb[2]), channel(rgb[3]), Math.max(0, Math.min(1, alpha))];
  }
  return null;
}

export function toHex6(value) {
  const color = parseColor(value);
  if (!color) return null;
  return `#${color.slice(0, 3).map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

function blend(top, bottom) {
  const a = top[3];
  return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
}

function luminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(foreground, background, backdrop = "#000") {
  const base = parseColor(backdrop) ?? [0, 0, 0, 1];
  const bgRaw = parseColor(background);
  const fgRaw = parseColor(foreground);
  if (!bgRaw || !fgRaw) return null;
  const bg = blend(bgRaw, blend(base, [0, 0, 0, 1]));
  const fg = blend(fgRaw, bg);
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export const CONTRAST_PAIRS = [
  { fg: "fg", bg: "bg", label: "Text on background", min: 4.5 },
  { fg: "muted", bg: "bg", label: "Muted text on background", min: 3 },
  { fg: "fg", bg: "card", label: "Text on cards", min: 4.5, backdrop: "bg" },
  { fg: "accentFg", bg: "accent", label: "Button text on accent", min: 4.5, backdrop: "bg" },
  { fg: "accent2", bg: "card", label: "Prices on cards", min: 3, backdrop: "bg" },
];

export function contrastWarnings(colors) {
  const warnings = [];
  for (const pair of CONTRAST_PAIRS) {
    const ratio = contrastRatio(colors?.[pair.fg], colors?.[pair.bg], pair.backdrop ? colors?.[pair.backdrop] : undefined);
    if (ratio !== null && ratio < pair.min) warnings.push({ ...pair, ratio });
  }
  return warnings;
}
