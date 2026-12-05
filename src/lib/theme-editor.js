import { DEFAULT_PALETTE_ID, MAX_PALETTES, SECTION_IDS } from "@/lib/theme-contract";

export const HISTORY_LIMIT = 100;
export const COALESCE_MS = 800;

export const SECTION_LABELS = {
  info: "Tagline",
  network: "Server address and players",
  motd: "Message of the day",
  categories: "Category navigation",
  products: "Products",
  topBuyers: "Top buyers",
};

export const COLOR_FIELDS = [
  { key: "bg", label: "Background" },
  { key: "fg", label: "Text" },
  { key: "muted", label: "Muted text" },
  { key: "card", label: "Cards" },
  { key: "border", label: "Borders" },
  { key: "accent", label: "Accent" },
  { key: "accent2", label: "Accent highlight" },
  { key: "accentFg", label: "Text on accent" },
  { key: "success", label: "Success" },
  { key: "warning", label: "Warning" },
  { key: "danger", label: "Danger" },
  { key: "elevated", label: "Raised surfaces", optional: true, hint: "Dialogs, cart and sticky header. Empty uses Cards." },
  { key: "focus", label: "Focus ring", optional: true, hint: "Keyboard focus outline. Empty uses Accent highlight." },
];

export const PALETTE_SWATCH = ["bg", "card", "fg", "accent", "accent2"];

export const FONT_LABELS = {
  system: "System",
  humanist: "Humanist",
  geometric: "Geometric",
  rounded: "Rounded",
  serif: "Serif",
  mono: "Monospace",
  geist: "Geist",
  editorial: "Editorial serif",
  grotesk: "Grotesk",
  condensed: "Condensed",
  slab: "Slab",
  technical: "Technical mono",
  pixel: "Pixel",
};

export const MOTION_LABELS = { none: "None", subtle: "Subtle", lively: "Lively" };

export function newPalette(theme) {
  const taken = new Set([DEFAULT_PALETTE_ID, ...(Array.isArray(theme?.palettes) ? theme.palettes.map((palette) => palette?.id) : [])]);
  let n = (Array.isArray(theme?.palettes) ? theme.palettes.length : 0) + 2;
  while (taken.has(`palette-${n}`) && n < MAX_PALETTES + 100) n++;
  const scheme = theme?.tokens?.palette?.scheme === "light" ? "dark" : "light";
  const colors = scheme === "light"
    ? { bg: "#f7f7fa", fg: "#14141a", muted: "#5b5b66", card: "#ffffff", border: "rgba(20,20,26,.12)" }
    : { bg: "#0b0b0f", fg: "#ffffff", muted: "#9a9aa6", card: "#15151b", border: "rgba(255,255,255,.08)" };
  return { id: `palette-${n}`, name: `Palette ${n}`, scheme, colors };
}

export const DEVICES = [
  { key: "desktop", label: "Desktop", width: null },
  { key: "tablet", label: "Tablet", width: 820 },
  { key: "mobile", label: "Mobile", width: 390 },
];

const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export function getIn(object, path) {
  let current = object;
  for (const key of path) {
    if (current === null || current === undefined) return undefined;
    current = current[key];
  }
  return current;
}

export function setIn(object, path, value) {
  if (!path.length) return value;
  const [key, ...rest] = path;
  const base = Array.isArray(object) ? [...object] : isPlain(object) ? { ...object } : {};
  base[key] = setIn(base[key], rest, value);
  return base;
}

export function createHistory(present) {
  return { past: [], present, future: [], lastKey: null, lastAt: 0 };
}

export function pushHistory(history, next, { key = null, now = Date.now() } = {}) {
  if (next === history.present) return history;
  const coalesce = key !== null && key === history.lastKey && now - history.lastAt < COALESCE_MS;
  const past = coalesce ? history.past : [...history.past, history.present].slice(-HISTORY_LIMIT);
  return { past, present: next, future: [], lastKey: key, lastAt: now };
}

export function undo(history) {
  if (!history.past.length) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future].slice(0, HISTORY_LIMIT),
    lastKey: null,
    lastAt: 0,
  };
}

export function redo(history) {
  if (!history.future.length) return history;
  const [next, ...future] = history.future;
  return {
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: next,
    future,
    lastKey: null,
    lastAt: 0,
  };
}

export function moveSection(sections, index, delta) {
  const target = index + delta;
  if (index < 0 || index >= sections.length || target < 0 || target >= sections.length) return sections;
  const next = [...sections];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

export function dropSection(sections, from, to) {
  if (from === to || from < 0 || to < 0 || from >= sections.length || to >= sections.length) return sections;
  const next = [...sections];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function toggleSection(sections, id) {
  if (id === "products") return sections;
  if (sections.includes(id)) return sections.filter((section) => section !== id);
  if (!SECTION_IDS.includes(id)) return sections;
  return [...sections, id];
}

export function hiddenSections(sections) {
  return SECTION_IDS.filter((id) => !sections.includes(id));
}

export function errorsByPath(errors) {
  const map = {};
  for (const error of errors ?? []) {
    const key = String(error.path ?? "");
    if (!map[key]) map[key] = error.message;
  }
  return map;
}

export function resetToBase(current, base) {
  return { ...base, meta: { ...base.meta, ...current.meta } };
}
