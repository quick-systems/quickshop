import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";

import { MAX_PREVIEW_PNG_BYTES, PALETTE_FOLDER, PREVIEW_SCENES, paletteCoverFile, previewFileName } from "../src/lib/theme-previews.js";
import {
  COVER_FILE,
  COVER_SCENE,
  MANIFEST_FILE,
  buildManifest,
  checkManifest,
  describePng,
  paletteIdsOf,
  parseManifest,
  requiredPreviewFiles,
  themeSourceHash,
} from "../src/lib/theme-preview-manifest.js";

export const FIXED_TIME = "2026-06-01T12:00:00.000Z";
export const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const CAPTURE_PATH = "/shop/theme-preview/capture";
export const TOP_BUYER_HOST = "mc-heads.net";
export const PALETTE_RE = /^[a-z0-9][a-z0-9-]{0,23}$/;

const USAGE = `Usage: node scripts/theme-previews.mjs --base <url> --themes <dir> [--only a,b] [--scenes 1,2,3,4,5] [--no-scenes] [--palettes] [--cover] [--playwright <module>]

  --base        base URL of a local quickshop started with next dev and THEME_PREVIEW_DIR set to the same themes folder
  --themes      the themes folder, for example ../quickshop-themes/themes
  --only        comma separated theme slugs (default: every theme folder)
  --scenes      scene numbers to capture (default: all ${PREVIEW_SCENES.length})
  --no-scenes   skip the scene screenshots (use with --palettes)
  --palettes    also capture previews/${PALETTE_FOLDER}/<palette id>.png, the hero scene in every palette of theme.json
  --cover       also write preview.svg from the theme tokens
  --playwright  path or name of the Playwright module (default: PLAYWRIGHT_MODULE, then playwright, then playwright-core)
  --pipeline    full set for the preview pipeline: cover.png, every scene, every palette and previews/manifest.json,
                only for themes whose previews are missing, incomplete, invalid or made for older sources
  --force       with --pipeline, regenerate even when the previews are up to date
  --report      with --pipeline, write a JSON report of what changed to this file
  --renderer    with --pipeline, a label for the renderer recorded in the manifest (for example quickshop@<commit>)`;

export function parseArgs(argv) {
  const options = { base: null, themes: null, only: [], scenes: PREVIEW_SCENES.map((_, index) => index + 1), noScenes: false, palettes: false, cover: false, playwright: null, help: false, pipeline: false, force: false, report: null, renderer: null };
  const args = [...argv];
  const value = (flag) => {
    const next = args.shift();
    if (next === undefined || next.startsWith("--")) throw new Error(`${flag} needs a value`);
    return next;
  };
  while (args.length) {
    const flag = args.shift();
    if (flag === "--help" || flag === "-h") options.help = true;
    else if (flag === "--base") options.base = value(flag);
    else if (flag === "--themes") options.themes = value(flag);
    else if (flag === "--only") options.only = value(flag).split(",").map((slug) => slug.trim()).filter(Boolean);
    else if (flag === "--scenes") options.scenes = value(flag).split(",").map((n) => Number(n.trim()));
    else if (flag === "--cover") options.cover = true;
    else if (flag === "--palettes") options.palettes = true;
    else if (flag === "--no-scenes") options.noScenes = true;
    else if (flag === "--playwright") options.playwright = value(flag);
    else if (flag === "--pipeline") options.pipeline = true;
    else if (flag === "--force") options.force = true;
    else if (flag === "--report") options.report = value(flag);
    else if (flag === "--renderer") options.renderer = value(flag);
    else throw new Error(`unknown option ${flag}`);
  }
  if (options.help) return options;
  if (!options.base) throw new Error("--base is required");
  const base = new URL(options.base);
  if (!["http:", "https:"].includes(base.protocol)) throw new Error("--base must be an http or https URL");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)) throw new Error("--base must point at a local quickshop");
  options.base = base.origin;
  if (!options.themes) throw new Error("--themes is required");
  for (const slug of options.only) if (!SLUG_RE.test(slug)) throw new Error(`invalid theme slug ${slug}`);
  const scenes = [...new Set(options.scenes)];
  if (!scenes.length || scenes.some((n) => !Number.isInteger(n) || n < 1 || n > PREVIEW_SCENES.length)) {
    throw new Error(`--scenes takes numbers from 1 to ${PREVIEW_SCENES.length}`);
  }
  options.scenes = options.noScenes ? [] : scenes.sort((a, b) => a - b);
  if (options.pipeline && (options.noScenes || options.scenes.length !== PREVIEW_SCENES.length)) throw new Error("--pipeline always renders every scene");
  if (options.force && !options.pipeline) throw new Error("--force needs --pipeline");
  if (!options.scenes.length && !options.palettes && !options.cover) throw new Error("--no-scenes needs --palettes or --cover");
  return options;
}

export function captureUrl(base, slug, palette = null) {
  if (!SLUG_RE.test(slug)) throw new Error(`invalid theme slug ${slug}`);
  const url = new URL(`${CAPTURE_PATH}/${slug}`, base);
  url.searchParams.set("still", "1");
  if (palette !== null) {
    if (!PALETTE_RE.test(palette) || palette === "default") throw new Error(`invalid palette id ${palette}`);
    url.searchParams.set("palette", palette);
  }
  return url.href;
}

export function paletteOutputFile(themesDir, slug, palette) {
  if (!SLUG_RE.test(slug)) throw new Error(`invalid theme slug ${slug}`);
  return join(themesDir, slug, "previews", PALETTE_FOLDER, paletteCoverFile(palette));
}

export function palettePlan(definition) {
  const list = Array.isArray(definition?.palettes) ? definition.palettes : [];
  return list.map((palette) => palette?.id).filter((id) => typeof id === "string" && PALETTE_RE.test(id) && id !== "default");
}

export function outputFile(themesDir, slug, sceneNumber) {
  if (!SLUG_RE.test(slug)) throw new Error(`invalid theme slug ${slug}`);
  return join(themesDir, slug, "previews", previewFileName(sceneNumber - 1));
}

export function scenePlan(numbers = PREVIEW_SCENES.map((_, index) => index + 1)) {
  return numbers.map((number) => ({ number, file: previewFileName(number - 1), ...PREVIEW_SCENES[number - 1] }));
}

function hash(text) {
  let h = 2166136261;
  for (const char of String(text)) {
    h ^= char.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

export function encodePng(width, height, rgb) {
  const rows = [];
  for (let y = 0; y < height; y += 1) rows.push(Buffer.from([0]), Buffer.from(rgb.subarray(y * width * 3, (y + 1) * width * 3)));
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const FACE = [
  "HHHHHHHH",
  "HHHHHHHH",
  "HSSSSSSH",
  "SSSSSSSS",
  "SWESSEWS",
  "SSSNNSSS",
  "SSMMMMSS",
  "SSSSSSSS",
];

export function headPng(nickname) {
  const h = hash(nickname);
  const hair = [40 + (h & 0x7f), 24 + ((h >>> 7) & 0x3f), 12 + ((h >>> 13) & 0x3f)];
  const skin = [196 + ((h >>> 3) & 0x2f), 146 + ((h >>> 9) & 0x2f), 108 + ((h >>> 15) & 0x1f)];
  const eye = [[59, 130, 246], [34, 197, 94], [139, 92, 246], [120, 72, 40]][(h >>> 20) & 3];
  const palette = { H: hair, S: skin, W: [255, 255, 255], E: eye, N: skin.map((c) => c - 30), M: skin.map((c) => c - 60) };
  const rgb = new Uint8Array(8 * 8 * 3);
  FACE.forEach((row, y) => [...row].forEach((key, x) => rgb.set(palette[key], (y * 8 + x) * 3)));
  return encodePng(8, 8, rgb);
}

const xml = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const COLOR_RE = /^(#[0-9a-f]{3,8}|rgba?\([0-9.,\s%/]+\)|hsla?\([0-9.,\s%/a-z]+\)|transparent|white|black)$/i;

export function coverSvg(definition) {
  const tokens = definition?.tokens ?? {};
  const pick = (key, fallback) => {
    const value = tokens.colors?.[key];
    return typeof value === "string" && COLOR_RE.test(value.trim()) ? value.trim() : fallback;
  };
  const c = {
    bg: pick("bg", "#0b0b0f"),
    fg: pick("fg", "#ffffff"),
    muted: pick("muted", "#9a9aa6"),
    card: pick("card", "#15151b"),
    border: pick("border", "rgba(255,255,255,.08)"),
    accent: pick("accent", "#611aa8"),
    accent2: pick("accent2", "#a855f7"),
    accentFg: pick("accentFg", "#ffffff"),
  };
  const layout = definition?.layout ?? {};
  const columns = [2, 3, 4].includes(layout.products?.columns) ? layout.products.columns : 3;
  const radius = Math.max(0, Math.min(24, Number(tokens.radius?.card ?? 16)));
  const shape = definition?.components?.button?.shape;
  const buttonRadius = shape === "pill" ? 12 : shape === "square" ? 2 : Math.max(0, Math.min(12, Number(tokens.radius?.button ?? 12)));
  const header = layout.header?.style ?? "centered";
  const hero = layout.hero?.style ?? "gradient";
  const outlined = layout.products?.cardStyle === "outline";
  const name = xml(String(definition?.meta?.name ?? "Theme").slice(0, 32));
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400" fill="none">`,
    `<defs><radialGradient id="glow" cx="0.5" cy="0" r="0.8"><stop offset="0" stop-color="${xml(c.accent)}" stop-opacity="0.55"/><stop offset="1" stop-color="${xml(c.bg)}" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="band" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${xml(c.accent)}"/><stop offset="1" stop-color="${xml(c.accent2)}"/></linearGradient></defs>`,
    `<rect width="640" height="400" fill="${xml(c.bg)}"/>`,
  ];
  let titleFill = c.fg;
  if (hero === "gradient") parts.push(`<rect width="640" height="220" fill="url(#glow)"/>`);
  if (hero === "banner") {
    parts.push(`<rect x="24" y="20" width="592" height="150" rx="${radius}" fill="url(#band)"/>`);
    titleFill = c.accentFg;
  }
  if (hero === "split") parts.push(`<rect x="352" y="34" width="264" height="132" rx="${radius}" fill="url(#band)" opacity="0.85"/>`);
  const left = header === "classic" || hero === "split";
  if (left) {
    parts.push(`<rect x="40" y="52" width="44" height="44" rx="12" fill="${xml(c.accent)}"/>`);
    parts.push(`<text x="98" y="84" font-family="Segoe UI,Arial,sans-serif" font-size="26" font-weight="800" fill="${xml(titleFill)}">${name}</text>`);
    parts.push(`<rect x="98" y="104" width="150" height="10" rx="5" fill="${xml(hero === "banner" ? c.accentFg : c.muted)}" opacity="0.7"/>`);
    parts.push(`<rect x="98" y="126" width="120" height="22" rx="11" fill="${xml(c.card)}" stroke="${xml(c.border)}"/>`);
  } else {
    const small = header === "minimal";
    parts.push(`<rect x="${small ? 302 : 294}" y="${small ? 40 : 34}" width="${small ? 36 : 52}" height="${small ? 36 : 52}" rx="${small ? 10 : 15}" fill="${xml(c.accent)}"/>`);
    parts.push(`<text x="320" y="${small ? 110 : 122}" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="${small ? 24 : 30}" font-weight="800" fill="${xml(titleFill)}">${name}</text>`);
    parts.push(`<rect x="250" y="${small ? 124 : 138}" width="140" height="10" rx="5" fill="${xml(hero === "banner" ? c.accentFg : c.muted)}" opacity="0.7"/>`);
    parts.push(`<rect x="262" y="${small ? 142 : 156}" width="116" height="20" rx="10" fill="${xml(c.card)}" stroke="${xml(c.border)}"/>`);
  }
  const gap = 16;
  const width = (640 - 56 - gap * (columns - 1)) / columns;
  for (let index = 0; index < columns; index += 1) {
    const x = Math.round(28 + index * (width + gap));
    const w = Math.round(width);
    parts.push(`<rect x="${x}" y="196" width="${w}" height="180" rx="${radius}" fill="${xml(outlined ? c.bg : c.card)}" stroke="${xml(outlined ? c.accent2 : c.border)}"/>`);
    parts.push(`<rect x="${x + 12}" y="208" width="${w - 24}" height="70" rx="${Math.max(0, radius - 6)}" fill="${xml(c.accent)}" opacity="0.28"/>`);
    parts.push(`<rect x="${x + 12}" y="292" width="${Math.round((w - 24) * 0.7)}" height="11" rx="5" fill="${xml(c.fg)}"/>`);
    parts.push(`<rect x="${x + 12}" y="312" width="${Math.round((w - 24) * 0.4)}" height="11" rx="5" fill="${xml(c.accent2)}"/>`);
    parts.push(`<rect x="${x + 12}" y="338" width="${w - 24}" height="26" rx="${buttonRadius}" fill="${xml(c.accent)}"/>`);
  }
  parts.push("</svg>", "");
  return parts.join("\n");
}

async function loadChromium(explicit) {
  const candidates = [explicit, process.env.PLAYWRIGHT_MODULE, "playwright", "playwright-core"].filter(Boolean);
  for (const candidate of candidates) {
    const specifier = isAbsolute(candidate) ? pathToFileURL(candidate).href : candidate;
    try {
      const mod = await import(specifier);
      const chromium = mod.chromium ?? mod.default?.chromium;
      if (chromium) return chromium;
    } catch {
      continue;
    }
  }
  throw new Error("Playwright was not found. Pass --playwright <path to playwright or playwright-core index.mjs> or set PLAYWRIGHT_MODULE.");
}

async function loadSharp() {
  try {
    const mod = await import("sharp");
    return mod.default ?? mod;
  } catch {
    return null;
  }
}

async function optimise(sharp, buffer) {
  if (!sharp) return buffer;
  let best = await sharp(buffer).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
  if (best.length > 600 * 1024) {
    const quantised = await sharp(buffer).png({ palette: true, quality: 92, effort: 10, compressionLevel: 9, dither: 0.6 }).toBuffer();
    if (quantised.length < best.length) best = quantised;
  }
  return best;
}

async function themeSlugs(dir, only) {
  if (only.length) return only;
  const entries = await readdir(dir, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory() && SLUG_RE.test(entry.name)).map((entry) => entry.name).sort();
}

async function hideChrome(page) {
  await page.evaluate(() => {
    const store = document.querySelector(".qs-store");
    if (!store) return;
    for (const element of document.body.querySelectorAll("*")) {
      if (store.contains(element) || element.contains(store)) continue;
      const position = getComputedStyle(element).position;
      if (position === "fixed" || position === "sticky") element.style.setProperty("display", "none", "important");
    }
  });
}

async function scrollToSection(page, selectors) {
  await page.evaluate((list) => {
    const target = list.map((selector) => document.querySelector(selector)).find(Boolean);
    const sticky = document.querySelector('.qs-store[data-sticky="true"] .qs-header');
    const offset = sticky ? sticky.getBoundingClientRect().height + 16 : 24;
    const top = target ? target.getBoundingClientRect().top + window.scrollY - offset : 0;
    window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: "instant" });
  }, selectors);
}

async function openAllItems(page) {
  const picker = page.locator(".qs-modes .qs-mode-card");
  if (await picker.count()) {
    await picker.last().click();
    await page.locator(".qs-grid .qs-card").first().waitFor();
  }
}

async function addFirstItem(page) {
  const button = page.locator(".qs-grid .qs-card").first().locator(".qs-btn");
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await button.click();
    try {
      await page.locator(".qs-fab").waitFor({ timeout: 1500 });
      return;
    } catch {
      continue;
    }
  }
  throw new Error("the cart did not open; is the page hydrated?");
}

async function prepare(page, url) {
  const response = await page.goto(url, { waitUntil: "networkidle" });
  if (!response || response.status() !== 200) throw new Error(`${url} answered ${response ? response.status() : "nothing"}; start quickshop with next dev and THEME_PREVIEW_DIR`);
  const failure = page.locator("[data-capture-error]");
  if (await failure.count()) throw new Error(`theme is invalid: ${(await failure.innerText()).replace(/\s+/g, " ").slice(0, 400)}`);
  await page.locator(".qs-store").waitFor();
  await page.waitForFunction(() => {
    const root = document.querySelector(".qs-store");
    return Boolean(root) && Object.keys(root).some((key) => key.startsWith("__reactFiber"));
  });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await hideChrome(page);
  await page.mouse.move(0, 0);
}

const SCENE_STEPS = {
  hero: async (page) => {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  },
  catalog: async (page) => {
    await openAllItems(page);
    await scrollToSection(page, [".qs-section-products"]);
    const card = page.locator(".qs-grid .qs-card").first();
    const box = await card.boundingBox();
    if (box) await page.mouse.move(Math.round(box.x + box.width / 2), Math.round(box.y + 24));
  },
  motd: async (page) => {
    await scrollToSection(page, [".qs-section-motd", ".qs-modes", ".qs-tabs", ".qs-section-products"]);
  },
  checkout: async (page) => {
    await openAllItems(page);
    await scrollToSection(page, [".qs-section-products"]);
    await addFirstItem(page);
    await page.locator(".qs-fab").click();
    await page.locator(".qs-drawer .qs-btn").click();
    const nickname = page.locator(".qs-modal .qs-input").first();
    await nickname.fill("Steve");
    await page.mouse.move(0, 0);
  },
  mobile: async (page) => {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  },
  cover: async (page) => {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  },
};

async function readOptional(path) {
  try {
    return await readFile(path);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

export async function diskPreviewState(themesDir, slug) {
  const dir = join(themesDir, slug);
  const themeJson = await readFile(join(dir, "theme.json"), "utf8");
  const css = await readOptional(join(dir, "style.css"));
  const definition = JSON.parse(themeJson);
  const paletteIds = paletteIdsOf(definition);
  const sourceHash = themeSourceHash({ themeJson, styleCss: css ? css.toString("utf8") : null });
  const manifestBytes = await readOptional(join(dir, "previews", MANIFEST_FILE));
  const manifest = manifestBytes ? parseManifest(manifestBytes.toString("utf8")) : null;
  const files = new Map();
  for (const spec of requiredPreviewFiles(paletteIds)) {
    const bytes = await readOptional(join(dir, "previews", spec.file));
    files.set(spec.file, bytes ? describePng(new Uint8Array(bytes)) : null);
  }
  const hasLegacyPreviews = Boolean(await readOptional(join(dir, "previews", "01.png")));
  const check = checkManifest(manifestBytes && !manifest ? { invalid: true } : manifest, { slug, sourceHash, paletteIds, files, hasLegacyPreviews });
  return { definition, paletteIds, sourceHash, status: check.status, problems: check.problems };
}

async function renderPipeline(browser, options, themesDir, slug, sharp) {
  const before = await diskPreviewState(themesDir, slug);
  if (!options.force && before.status === "ready") return { slug, status: "ready", changed: false, sourceHash: before.sourceHash };
  const staging = await mkdtemp(join(tmpdir(), `qs-previews-${slug}-`));
  try {
    const files = new Map();
    const shots = [{ file: COVER_FILE, scene: COVER_SCENE, palette: null }];
    scenePlan().forEach((scene) => shots.push({ file: scene.file, scene, palette: null }));
    const hero = scenePlan([1])[0];
    for (const id of before.paletteIds) shots.push({ file: `${PALETTE_FOLDER}/${id}.png`, scene: hero, palette: id });
    await mkdir(join(staging, PALETTE_FOLDER), { recursive: true });
    for (const shot of shots) {
      const png = await optimise(sharp, await capture(browser, options, slug, shot.scene, shot.palette));
      const info = describePng(new Uint8Array(png));
      if (info.problem) throw new Error(`${shot.file} ${info.problem}`);
      files.set(shot.file, info);
      await writeFile(join(staging, shot.file), png);
      console.log(`${slug} ${shot.file} ${Math.round(png.length / 1024)} KB`);
    }
    const manifest = buildManifest({
      slug,
      version: before.definition?.meta?.version ?? null,
      paletteIds: before.paletteIds,
      sourceHash: before.sourceHash,
      generatedAt: new Date(),
      renderer: options.renderer,
      files,
    });
    const verdict = checkManifest(manifest, { slug, sourceHash: before.sourceHash, paletteIds: before.paletteIds, files });
    if (verdict.status !== "ready") throw new Error(`generated previews failed the check: ${verdict.problems.map((problem) => problem.message).join("; ")}`);
    const target = join(themesDir, slug, "previews");
    await mkdir(target, { recursive: true });
    for (const name of await readdir(target).catch(() => [])) {
      if (/^0[1-9]\.png$/.test(name) || name === COVER_FILE || name === MANIFEST_FILE) await rm(join(target, name), { force: true });
    }
    await rm(join(target, PALETTE_FOLDER), { recursive: true, force: true });
    await mkdir(join(target, PALETTE_FOLDER), { recursive: true });
    for (const shot of shots) await writeFile(join(target, shot.file), await readFile(join(staging, shot.file)));
    if (!before.paletteIds.length) await rm(join(target, PALETTE_FOLDER), { recursive: true, force: true });
    await writeFile(join(target, MANIFEST_FILE), `${JSON.stringify(manifest, null, 2)}\n`);
    const after = await diskPreviewState(themesDir, slug);
    if (after.status !== "ready") throw new Error(`written previews failed the check: ${after.problems.map((problem) => problem.message).join("; ")}`);
    return { slug, status: "ready", changed: true, previous: before.status, sourceHash: before.sourceHash, files: shots.length };
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

async function capture(browser, options, slug, scene, palette = null) {
  const context = await browser.newContext({
    viewport: scene.viewport,
    deviceScaleFactor: scene.scale,
    reducedMotion: "reduce",
    colorScheme: "light",
    locale: "en-US",
    timezoneId: "UTC",
    isMobile: scene.id === "mobile",
    hasTouch: scene.id === "mobile",
    serviceWorkers: "block",
  });
  const base = new URL(options.base);
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === base.origin) return route.continue();
    if (url.hostname === TOP_BUYER_HOST) {
      const name = decodeURIComponent(url.pathname.split("/")[2] ?? "player");
      return route.fulfill({ status: 200, contentType: "image/png", body: headPng(name) });
    }
    return route.abort();
  });
  await context.addInitScript(() => {
    try {
      window.localStorage.setItem("qs-cookie-consent", "1");
    } catch {
      return;
    }
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(FIXED_TIME));
  try {
    await prepare(page, captureUrl(options.base, slug, palette));
    await SCENE_STEPS[scene.id](page);
    await page.waitForTimeout(150);
    await hideChrome(page);
    return await page.screenshot({ type: "png", animations: "disabled", caret: "hide", scale: "device" });
  } finally {
    await context.close();
  }
}

export async function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    console.log(USAGE);
    return;
  }
  const themesDir = resolve(options.themes);
  if (!(await stat(themesDir).catch(() => null))?.isDirectory()) throw new Error(`${themesDir} is not a folder`);
  const chromium = await loadChromium(options.playwright);
  const sharp = await loadSharp();
  const slugs = await themeSlugs(themesDir, options.only);
  const browser = await chromium.launch({ headless: true, args: ["--disable-dev-shm-usage"] });
  const failures = [];
  if (options.pipeline) {
    const report = { generatedAt: new Date().toISOString(), renderer: options.renderer, themes: [] };
    try {
      for (const slug of slugs) {
        try {
          report.themes.push(await renderPipeline(browser, options, themesDir, slug, sharp));
        } catch (error) {
          failures.push(slug);
          report.themes.push({ slug, status: "failed", changed: false, error: String(error.message).slice(0, 500) });
          console.error(`${slug}: ${error.message}`);
        }
      }
    } finally {
      await browser.close();
    }
    if (options.report) await writeFile(resolve(options.report), `${JSON.stringify(report, null, 2)}\n`);
    if (failures.length) {
      process.exitCode = 1;
      console.error(`failed: ${failures.join(", ")}`);
    }
    return report;
  }
  try {
    for (const slug of slugs) {
      try {
        for (const scene of scenePlan(options.scenes)) {
          const raw = await capture(browser, options, slug, scene);
          const png = await optimise(sharp, raw);
          if (png.length > MAX_PREVIEW_PNG_BYTES) throw new Error(`${scene.file} is ${png.length} bytes, over the 1 MB limit`);
          const file = outputFile(themesDir, slug, scene.number);
          await mkdir(join(themesDir, slug, "previews"), { recursive: true });
          await writeFile(file, png);
          console.log(`${slug} ${scene.file} ${scene.id} ${Math.round(png.length / 1024)} KB`);
        }
        if (options.palettes) {
          const definition = JSON.parse(await readFile(join(themesDir, slug, "theme.json"), "utf8"));
          const hero = scenePlan([1])[0];
          for (const palette of palettePlan(definition)) {
            const png = await optimise(sharp, await capture(browser, options, slug, hero, palette));
            if (png.length > MAX_PREVIEW_PNG_BYTES) throw new Error(`${PALETTE_FOLDER}/${palette}.png is ${png.length} bytes, over the 1 MB limit`);
            await mkdir(join(themesDir, slug, "previews", PALETTE_FOLDER), { recursive: true });
            await writeFile(paletteOutputFile(themesDir, slug, palette), png);
            console.log(`${slug} ${PALETTE_FOLDER}/${palette}.png ${Math.round(png.length / 1024)} KB`);
          }
        }
        if (options.cover) {
          const definition = JSON.parse(await readFile(join(themesDir, slug, "theme.json"), "utf8"));
          await writeFile(join(themesDir, slug, "preview.svg"), coverSvg(definition));
          console.log(`${slug} preview.svg`);
        }
      } catch (error) {
        failures.push(slug);
        console.error(`${slug}: ${error.message}`);
      }
    }
  } finally {
    await browser.close();
  }
  if (failures.length) {
    process.exitCode = 1;
    console.error(`failed: ${failures.join(", ")}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
