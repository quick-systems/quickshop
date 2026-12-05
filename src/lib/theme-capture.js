import { readFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";

import { legacyThemeCss } from "@/lib/theme-css";
import { convertV1, formatThemeErrors, THEME_SCHEMA_VERSION, validateTheme } from "@/lib/theme-schema";

const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const MAX_JSON_BYTES = 128 * 1024;
const MAX_CSS_BYTES = 64 * 1024;
const ON = new Set(["1", "true", "yes", "on"]);

export function captureThemesDir(env = process.env) {
  if (env.VERCEL || env.VERCEL_ENV || env.NODE_ENV === "production") return null;
  const dir = String(env.THEME_PREVIEW_DIR ?? "").trim();
  if (!dir || !isAbsolute(dir) || dir.length > 1024) return null;
  return dir;
}

export function validCaptureSlug(slug) {
  return typeof slug === "string" && SLUG_RE.test(slug);
}

export function stillFlag(value) {
  return ON.has(String(value ?? "").trim().toLowerCase());
}

async function readLimited(read, file, limit) {
  let text;
  try {
    text = await read(file, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return { missing: true };
    return { error: "could not be read" };
  }
  if (typeof text !== "string" || Buffer.byteLength(text) > limit) return { error: `is larger than ${limit} bytes` };
  return { text };
}

export async function loadCaptureTheme(dir, slug, { read = readFile } = {}) {
  if (!dir || !validCaptureSlug(slug)) return { ok: false, errors: ["unknown theme"] };
  const base = join(dir, slug);
  const json = await readLimited(read, join(base, "theme.json"), MAX_JSON_BYTES);
  if (json.missing) return { ok: false, errors: ["theme.json is missing"] };
  if (json.error) return { ok: false, errors: [`theme.json ${json.error}`] };
  const css = await readLimited(read, join(base, "style.css"), MAX_CSS_BYTES);
  if (css.error) return { ok: false, errors: [`style.css ${css.error}`] };
  let meta;
  try {
    meta = JSON.parse(json.text);
  } catch {
    return { ok: false, errors: ["theme.json is not valid JSON"] };
  }
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return { ok: false, errors: ["theme.json is not a JSON object"] };
  if (meta.schemaVersion === THEME_SCHEMA_VERSION) {
    if (css.text !== undefined && meta.customCss !== undefined) return { ok: false, errors: ["customCss is set in theme.json and style.css; keep only one"] };
    const result = validateTheme(css.text === undefined ? meta : { ...meta, customCss: css.text });
    return result.ok ? { ok: true, theme: result.theme } : { ok: false, errors: formatThemeErrors(result.errors) };
  }
  if (css.text === undefined) return { ok: false, errors: ["a version 1 theme needs style.css"] };
  const legacy = legacyThemeCss(css.text);
  if (!legacy.ok) return { ok: false, errors: legacy.errors.map((message) => `style.css: ${message}`) };
  const converted = convertV1({ ...meta, css: css.text }, { name: slug });
  if (converted.cssDropped) return { ok: false, errors: converted.notes };
  return { ok: true, theme: converted.theme };
}

export const STILL_CSS =
  "html{scroll-behavior:auto!important}.qs-store *,.qs-store *::before,.qs-store *::after{animation:none!important;transition:none!important;caret-color:transparent!important}";
