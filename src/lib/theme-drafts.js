import { checkCustomCss } from "@/lib/theme-css";
import { THEME_LIMITS, THEME_SCHEMA_VERSION, defaultTheme, themeFromData, validateTheme } from "@/lib/theme-schema";

export const DRAFT_LIMITS = {
  perUser: 20,
  bodyBytes: 160 * 1024,
  dataBytes: 128 * 1024,
  slugMin: 3,
  slugMax: 40,
};

export const DRAFT_STATUSES = ["draft", "submitted", "in_review", "approved", "rejected", "published", "withdrawn"];
export const EDITABLE_STATUSES = ["draft", "rejected"];

export const DRAFT_SUMMARY_SELECT = {
  id: true,
  slug: true,
  name: true,
  status: true,
  baseThemeId: true,
  createdAt: true,
  updatedAt: true,
};

export const DRAFT_SELECT = { ...DRAFT_SUMMARY_SELECT, ownerId: true, data: true };

const SLUG = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const ID = /^[a-z0-9]{8,40}$/i;

const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

const byteLength = (text) => new TextEncoder().encode(text).length;

export function validDraftId(id) {
  return typeof id === "string" && ID.test(id);
}

export function isEditable(draft) {
  return EDITABLE_STATUSES.includes(draft?.status);
}

export function slugify(value) {
  const slug = String(value ?? "")
    .replace(/[łŁ]/g, "l")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, DRAFT_LIMITS.slugMax)
    .replace(/-+$/g, "");
  return slug.length >= DRAFT_LIMITS.slugMin ? slug : "";
}

export function checkSlug(value) {
  if (typeof value !== "string") return { error: "slug must be a string" };
  const slug = value.trim();
  if (slug.length < DRAFT_LIMITS.slugMin || slug.length > DRAFT_LIMITS.slugMax) {
    return { error: `slug must be ${DRAFT_LIMITS.slugMin} to ${DRAFT_LIMITS.slugMax} characters` };
  }
  if (!SLUG.test(slug) || slug.includes("--")) {
    return { error: "slug may only use lowercase letters, digits and single hyphens, and must start and end with a letter or digit" };
  }
  return { slug };
}

export function checkDraftName(value) {
  if (typeof value !== "string") return { error: "name must be a string" };
  const name = value.trim();
  if (!name) return { error: "name must not be empty" };
  if (name.length > THEME_LIMITS.name) return { error: `name must be at most ${THEME_LIMITS.name} characters` };
  if (/[\u0000-\u001f\u007f<>]/.test(name)) return { error: "name contains characters that are not allowed" };
  return { name };
}

export async function readJson(request, maxBytes = DRAFT_LIMITS.bodyBytes) {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return { status: 413, message: "Request body is too large" };
  let text;
  try {
    text = await request.text();
  } catch {
    return { status: 400, message: "Invalid request body" };
  }
  if (byteLength(text) > maxBytes) return { status: 413, message: "Request body is too large" };
  try {
    const body = JSON.parse(text);
    if (!isPlain(body)) return { status: 400, message: "Request body must be a JSON object" };
    return { body };
  } catch {
    return { status: 400, message: "Invalid JSON" };
  }
}

export function draftSummary(row) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    status: row.status,
    baseThemeId: row.baseThemeId ?? null,
    editable: isEditable(row),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function draftTheme(row) {
  const data = isPlain(row?.data) ? row.data : null;
  if (!data) return defaultTheme();
  const checked = validateTheme(data);
  if (checked.ok) return checked.theme;
  return themeFromData({ schemaVersion: THEME_SCHEMA_VERSION, definition: data });
}

export function draftDetail(row) {
  return { ...draftSummary(row), theme: draftTheme(row) };
}

export function reviewTheme(input) {
  if (!isPlain(input)) {
    return { ok: false, theme: null, errors: [{ path: "", message: "theme must be a JSON object" }], cssErrors: [] };
  }
  const size = byteLength(JSON.stringify(input));
  if (size > DRAFT_LIMITS.dataBytes) {
    return { ok: false, theme: null, errors: [{ path: "", message: `theme must be at most ${DRAFT_LIMITS.dataBytes / 1024} KB` }], cssErrors: [], tooLarge: true };
  }
  const result = validateTheme(input);
  const errors = result.errors.filter((error) => error.path !== "customCss");
  let cssErrors = [];
  if (typeof input.customCss === "string" && input.customCss.length <= THEME_LIMITS.customCss) {
    cssErrors = checkCustomCss(input.customCss).issues ?? [];
  } else if (input.customCss !== undefined) {
    cssErrors = result.errors
      .filter((error) => error.path === "customCss")
      .map((error) => ({ message: error.message, offset: 0, line: 1, column: 1 }));
  }
  if (result.ok) return { ok: true, theme: result.theme, errors: [], cssErrors: [] };
  return { ok: false, theme: null, errors, cssErrors };
}

export function themeForBase(row, name) {
  const base = themeFromData(row?.data);
  const theme = JSON.parse(JSON.stringify(base));
  theme.meta = {
    ...theme.meta,
    name,
    author: "",
    version: "1.0.0",
  };
  return theme;
}

export function blankTheme(name) {
  const theme = defaultTheme();
  theme.meta = { ...theme.meta, name, author: "", version: "1.0.0", description: "", tags: [] };
  return theme;
}

export async function uniqueSlug(prisma, ownerId, wanted) {
  const base = wanted || "theme";
  const taken = new Set(
    (
      await prisma.themeDraft.findMany({
        where: { ownerId, slug: { startsWith: base } },
        select: { slug: true },
      })
    ).map((row) => row.slug)
  );
  if (!taken.has(base)) return base;
  for (let n = 2; n < 1000; n++) {
    const suffix = `-${n}`;
    const candidate = `${base.slice(0, DRAFT_LIMITS.slugMax - suffix.length).replace(/-+$/g, "")}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return null;
}
