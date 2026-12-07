import { prisma } from "@/lib/prisma";
import { legacyThemeCss } from "@/lib/theme-css";
import { inspectPreviews, previewColumns, rawFetcher } from "@/lib/theme-preview-pipeline";
import { checkPreviewPng, MAX_PREVIEW_PNG_BYTES, PALETTE_FOLDER, paletteFilesFromTree, previewFilesFromTree, sceneForFile } from "@/lib/theme-previews";
import { convertV1, formatThemeErrors, storedThemeData, THEME_SCHEMA_VERSION, validateTheme } from "@/lib/theme-schema";

const REPO = "quick-systems/quickshop-themes";
const BRANCH = "main";
const SHA_RE = /^[0-9a-f]{40}$/;
const THEME_ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const MAX_PREVIEW_BYTES = 512 * 1024;
const PREVIEWS = ["preview.svg", "preview.png"];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const MAX_THEME_FILE_BYTES = 256 * 1024;
const MAX_LISTING_BYTES = 4 * 1024 * 1024;

const PRO_THEME_IDS = new Set(
  (process.env.PRO_THEME_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

function githubHeaders() {
  const headers = { Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return headers;
}

async function resolveCommit() {
  const pinned = String(process.env.THEMES_COMMIT ?? "").trim().toLowerCase();
  if (pinned) {
    if (!SHA_RE.test(pinned)) throw new Error("THEMES_COMMIT must be a full 40 character commit sha");
    return pinned;
  }

  const res = await fetch(`https://api.github.com/repos/${REPO}/commits/${BRANCH}`, {
    headers: githubHeaders(),
    next: { revalidate: 0 },
  });
  if (!res.ok) throw new Error(`GitHub commit lookup failed: ${res.status}`);
  const commit = await res.json();
  const sha = String(commit?.sha ?? "").toLowerCase();
  if (!SHA_RE.test(sha)) throw new Error("GitHub returned no commit sha");
  return sha;
}

export async function readCapped(res, max) {
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > max) {
    await res.body?.cancel().catch(() => {});
    return null;
  }
  if (!res.body) {
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.byteLength > max ? null : bytes;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function readText(res, max) {
  const bytes = await readCapped(res, max);
  if (!bytes) return { tooLarge: true };
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { invalid: true };
  }
}

async function readJson(res, max) {
  const read = await readText(res, max);
  if (read.text === undefined) return { error: read.tooLarge ? "too large" : "not UTF-8" };
  try {
    return { value: JSON.parse(read.text) };
  } catch {
    return { error: "not JSON" };
  }
}

export function isSafeSvg(text) {
  if (typeof text !== "string" || !text.trim()) return false;
  const start = text.trimStart();
  if (!/^(<\?xml[^>]*\?>\s*)?<svg[\s>]/i.test(start)) return false;
  if (/<!(doctype|entity)|<script|<foreignobject|<iframe|<object|<embed|<use[\s>]|\son[a-z]+\s*=|javascript:|data:|@import|url\s*\(\s*["']?\s*(https?:|\/\/)/i.test(text)) return false;
  if (/\s(xlink:)?href\s*=\s*["']\s*(?!#)/i.test(text)) return false;
  return /<\/svg>\s*$/i.test(text.trim());
}

export function isPng(bytes) {
  return bytes.byteLength > PNG.length && PNG.every((value, index) => bytes[index] === value);
}

async function readPreview(raw, id) {
  for (const file of PREVIEWS) {
    let res;
    try {
      res = await fetch(`${raw}/themes/${id}/${file}`, { redirect: "manual", next: { revalidate: 0 } });
    } catch {
      continue;
    }
    if (res.status === 404) continue;
    if (res.status !== 200) return { url: null, problem: `${file} could not be fetched (${res.status})` };
    const bytes = await readCapped(res, MAX_PREVIEW_BYTES);
    if (!bytes) return { url: null, problem: `${file} is larger than 512 KB` };
    if (file.endsWith(".png")) {
      if (!isPng(bytes)) return { url: null, problem: "preview.png is not a PNG image" };
    } else {
      let text;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        return { url: null, problem: "preview.svg is not UTF-8 text" };
      }
      if (!isSafeSvg(text)) return { url: null, problem: "preview.svg is not a plain SVG image" };
    }
    return { url: `${raw}/themes/${id}/${file}`, problem: null };
  }
  return { url: null, problem: null };
}

async function listTree(commit) {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${commit}?recursive=1`, {
      headers: githubHeaders(),
      next: { revalidate: 0 },
    });
    if (!res.ok) return { tree: null, problem: `GitHub tree listing failed: ${res.status}` };
    const read = await readJson(res, MAX_LISTING_BYTES);
    if (read.error) return { tree: null, problem: `GitHub tree listing is ${read.error}` };
    const body = read.value;
    if (!Array.isArray(body?.tree)) return { tree: null, problem: "GitHub tree listing returned no tree" };
    return { tree: body.tree, problem: body.truncated === true ? "GitHub tree listing was truncated" : null };
  } catch {
    return { tree: null, problem: "GitHub tree listing failed" };
  }
}

async function readOnePreview(raw, id, name) {
  const url = `${raw}/themes/${id}/previews/${name}`;
  let res;
  try {
    res = await fetch(url, { redirect: "manual", next: { revalidate: 0 } });
  } catch {
    return { problem: `previews/${name} could not be fetched` };
  }
  if (res.status !== 200) return { problem: `previews/${name} could not be fetched (${res.status})` };
  const bytes = await readCapped(res, MAX_PREVIEW_PNG_BYTES);
  if (!bytes) return { problem: `previews/${name} is larger than 1 MB` };
  const checked = checkPreviewPng(bytes, `previews/${name}`);
  if (!checked.ok) return { problem: checked.problem };
  return { preview: { scene: sceneForFile(name).id, file: name, url, width: checked.size.width, height: checked.size.height } };
}

async function readPreviews(raw, id, tree) {
  const listed = previewFilesFromTree(tree, id);
  if (listed.problem) return { previews: [], problem: listed.problem };
  if (!listed.files.length) return { previews: [], problem: null };
  const results = await Promise.all(listed.files.map((name) => readOnePreview(raw, id, name)));
  const failed = results.find((result) => result.problem);
  if (failed) return { previews: [], problem: failed.problem };
  return { previews: results.map((result) => result.preview), problem: null };
}

async function readPaletteCover(raw, id, entry) {
  const path = `previews/${PALETTE_FOLDER}/${entry.file}`;
  const url = `${raw}/themes/${id}/${path}`;
  let res;
  try {
    res = await fetch(url, { redirect: "manual", next: { revalidate: 0 } });
  } catch {
    return { problem: `${path} could not be fetched` };
  }
  if (res.status !== 200) return { problem: `${path} could not be fetched (${res.status})` };
  const bytes = await readCapped(res, MAX_PREVIEW_PNG_BYTES);
  if (!bytes) return { problem: `${path} is larger than 1 MB` };
  const checked = checkPreviewPng(bytes, path);
  if (!checked.ok) return { problem: checked.problem };
  return { cover: { palette: entry.palette, file: entry.file, url, width: checked.size.width, height: checked.size.height } };
}

async function readPaletteCovers(raw, id, tree, theme) {
  const ids = Array.isArray(theme.palettes) ? theme.palettes.map((palette) => palette.id) : [];
  const listed = paletteFilesFromTree(tree, id, ids);
  const results = await Promise.all(listed.files.map((entry) => readPaletteCover(raw, id, entry)));
  return {
    covers: results.filter((result) => result.cover).map((result) => result.cover),
    problems: [...listed.problems, ...results.filter((result) => result.problem).map((result) => result.problem)],
  };
}

async function loadDefinition(id, meta, cssRes) {
  let fromFile = null;
  if (cssRes.ok) {
    const read = await readText(cssRes, MAX_THEME_FILE_BYTES);
    if (read.text === undefined) return { errors: [read.tooLarge ? "style.css is larger than 256 KB" : "style.css is not UTF-8 text"] };
    fromFile = read.text;
  }
  if (meta.schemaVersion === THEME_SCHEMA_VERSION) {
    if (fromFile !== null && meta.customCss !== undefined) {
      return { errors: ["customCss is set in theme.json and style.css; keep only one"] };
    }
    const result = validateTheme(fromFile === null ? meta : { ...meta, customCss: fromFile });
    return result.ok ? { theme: result.theme } : { errors: formatThemeErrors(result.errors) };
  }
  if (fromFile === null) return { skip: true };
  const css = fromFile;
  const legacy = legacyThemeCss(css);
  if (!legacy.ok) return { errors: legacy.errors.map((message) => `style.css: ${message}`) };
  const converted = convertV1({ ...meta, css }, { name: id });
  if (converted.cssDropped) return { errors: converted.notes };
  return { theme: converted.theme };
}

const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function withAdminMeta(fields, known) {
  const adminMeta = isPlainObject(known?.data) && isPlainObject(known.data.adminMeta) ? known.data.adminMeta : null;
  if (!adminMeta) return fields;
  const meta = {};
  if (typeof adminMeta.name === "string" && adminMeta.name) meta.name = adminMeta.name;
  if (typeof adminMeta.description === "string") meta.description = adminMeta.description;
  if (Array.isArray(adminMeta.tags)) meta.tags = adminMeta.tags.filter((tag) => typeof tag === "string").slice(0, 8);
  const data = { ...fields.data, adminMeta };
  if (isPlainObject(data.definition)) data.definition = { ...data.definition, meta: { ...data.definition.meta, ...meta } };
  if (meta.description !== undefined) data.description = meta.description || null;
  if (meta.tags) data.tags = meta.tags;
  return { ...fields, name: meta.name ?? fields.name, data };
}

const RETIRABLE = new Set(["published", "retired"]);

async function retireMissing(kept) {
  const missing = await prisma.theme.findMany({
    where: { source: "github", id: { notIn: kept.length ? kept : ["__none__"] } },
    select: { id: true, data: true, status: true },
  });
  const retired = [];
  for (const theme of missing) {
    const data = theme.data && typeof theme.data === "object" && !Array.isArray(theme.data) ? theme.data : {};
    const status = theme.status ?? "published";
    if (!RETIRABLE.has(status)) {
      if (data.removedFromRepo !== true) {
        await prisma.theme.update({ where: { id: theme.id }, data: { data: { ...data, removedFromRepo: true } } });
      }
      continue;
    }
    retired.push(theme.id);
    if (data.retired === true) continue;
    await prisma.theme.update({
      where: { id: theme.id },
      data: { data: { ...data, retired: true, retiredAt: new Date().toISOString() }, status: "retired" },
    });
  }
  return retired;
}

export async function syncThemes() {
  const commit = await resolveCommit();
  const raw = `https://raw.githubusercontent.com/${REPO}/${commit}`;

  const listRes = await fetch(`https://api.github.com/repos/${REPO}/contents/themes?ref=${commit}`, {
    headers: githubHeaders(),
    next: { revalidate: 0 },
  });
  if (!listRes.ok) throw new Error(`GitHub listing failed: ${listRes.status}`);

  const listed = await readJson(listRes, MAX_LISTING_BYTES);
  if (listed.error) throw new Error(`GitHub listing is ${listed.error}`);
  const entries = listed.value;
  const dirs = (Array.isArray(entries) ? entries : []).filter(
    (e) => e?.type === "dir" && typeof e.name === "string" && THEME_ID_RE.test(e.name)
  );

  const existing = dirs.length
    ? await prisma.theme.findMany({
        where: { id: { in: dirs.map((dir) => dir.name) } },
        select: { id: true, source: true, data: true, premiumManaged: true, status: true, proOnly: true },
      })
    : [];
  const known = new Map(existing.map((theme) => [theme.id, theme]));
  const foreign = new Set(existing.filter((theme) => theme.source !== "github" && theme.source !== "internal").map((theme) => theme.id));
  const claimed = dirs.length
    ? await prisma.themeSlug.findMany({
        where: { slug: { in: dirs.map((dir) => dir.name) }, ownerId: { not: null } },
        select: { slug: true },
      })
    : [];
  const community = new Set(claimed.map((row) => row.slug));

  const listing = dirs.length ? await listTree(commit) : { tree: null, problem: null };
  if (listing.problem) console.error(`theme previews: ${listing.problem}`);

  const results = [];
  const rejected = [];
  const collided = [];
  const awaitingReview = [];
  const replaced = [];
  const palettes = {};
  const problems = {};
  for (const dir of dirs) {
    const id = dir.name;
    if (community.has(id)) {
      awaitingReview.push(id);
      continue;
    }
    if (foreign.has(id)) {
      console.error(`theme ${id} was not synced: that id belongs to a theme that did not come from the repository`);
      collided.push(id);
      continue;
    }
    try {
      const [metaRes, cssRes] = await Promise.all([
        fetch(`${raw}/themes/${id}/theme.json`, { next: { revalidate: 0 } }),
        fetch(`${raw}/themes/${id}/style.css`, { next: { revalidate: 0 } }),
      ]);
      if (!metaRes.ok) continue;

      const metaRead = await readJson(metaRes, MAX_THEME_FILE_BYTES);
      const meta = metaRead.error ? null : metaRead.value;
      if (metaRead.error === "too large") {
        console.error(`theme ${id} was not synced: theme.json is larger than 256 KB`);
        rejected.push(id);
        problems[id] = ["theme.json is larger than 256 KB"];
        continue;
      }
      if (!meta || typeof meta !== "object" || Array.isArray(meta)) {
        console.error(`theme ${id} was not synced: theme.json is not a JSON object`);
        rejected.push(id);
        problems[id] = ["theme.json is not a JSON object"];
        continue;
      }

      const loaded = await loadDefinition(id, meta, cssRes);
      if (loaded.skip) continue;
      if (loaded.errors) {
        console.error(`theme ${id} was not synced: ${loaded.errors.slice(0, 5).join("; ")}`);
        rejected.push(id);
        problems[id] = loaded.errors.slice(0, 20);
        continue;
      }

      const shots = await readPreviews(raw, id, listing.tree);
      const preview = shots.previews.length ? { url: shots.previews[0].url, problem: null } : await readPreview(raw, id);
      const theme = loaded.theme;
      const covers = await readPaletteCovers(raw, id, listing.tree, theme);
      const previewProblems = [shots.problem, preview.problem, ...covers.problems].filter(Boolean);
      if (previewProblems.length) {
        console.error(`theme ${id} preview ignored: ${previewProblems.join("; ")}`);
        problems[id] = previewProblems;
      }

      const previous = known.get(id);
      let inspected = null;
      try {
        inspected = await inspectPreviews(rawFetcher({ repo: REPO, commit }), id);
      } catch (error) {
        console.error(`theme ${id} previews could not be inspected: ${error.message}`);
      }
      const columns = inspected ? previewColumns(inspected) : {};
      if (inspected && !inspected.ready && inspected.status !== "legacy") {
        problems[id] = [...(problems[id] ?? []), ...inspected.problems.slice(0, 5).map((problem) => problem.message)];
      }
      const fields = withAdminMeta(
        {
          name: theme.meta.name || id,
          author: theme.meta.author ?? null,
          image: inspected?.ready ? inspected.cover : preview.url,
          ...columns,
          data: storedThemeData(theme, { commit, previews: shots.previews, paletteCovers: covers.covers }),
          source: "github",
          syncedAt: new Date(),
          version: theme.meta.version ?? null,
        },
        previous
      );
      const premium = PRO_THEME_IDS.has(id) || (Array.isArray(theme.meta?.tags) && theme.meta.tags.includes("premium"));
      const update = previous?.premiumManaged ? { ...fields } : { ...fields, proOnly: premium || previous?.proOnly === true };
      if (previous?.status === "retired") update.status = "published";

      await prisma.theme.upsert({ where: { id }, update, create: { id, ...fields, proOnly: premium } });
      results.push(id);
      if (previous?.source === "internal") replaced.push(id);
      palettes[id] = {
        ids: ["default", ...(Array.isArray(theme.palettes) ? theme.palettes.map((palette) => palette.id) : [])],
        covers: covers.covers.map((cover) => cover.palette),
      };
    } catch (error) {
      console.error(`theme ${id} failed to sync:`, error.message);
    }
  }

  const retired = await retireMissing([...results, ...rejected, ...awaitingReview]);

  return { synced: results, rejected, collided, awaitingReview, replaced, retired, palettes, problems, commit };
}
