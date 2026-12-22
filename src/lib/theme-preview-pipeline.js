import { PALETTE_FOLDER } from "@/lib/theme-previews";
import { COVER_FILE, MANIFEST_FILE, checkManifest, describePng, paletteIdsOf, parseManifest, requiredPreviewFiles, themeSourceHash } from "@/lib/theme-preview-manifest";

const CATALOG_FILES = new Set(["README.md", "THEMES.md"]);

export const PREVIEW_BRANCH = /^previews\/run-\d{1,20}-\d{1,4}$/;
export const RUN_URL = /^https:\/\/github\.com\/[A-Za-z0-9-]+\/[A-Za-z0-9._-]+\/actions\/runs\/\d{1,20}$/;
export const DISPATCH_EVENT = "regenerate-previews";

const SLUG = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const SHA = /^[0-9a-f]{40}$/;
const RAW_BASE = "https://raw.githubusercontent.com";
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_TEXT_BYTES = 256 * 1024;

const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export function rawFetcher({ repo, commit, fetchImpl = (...args) => fetch(...args), timeoutMs = 15000 }) {
  if (!SHA.test(String(commit))) throw new TypeError("invalid commit");
  const base = `${RAW_BASE}/${repo}/${commit}`;
  async function get(path, limit) {
    let res;
    try {
      res = await fetchImpl(`${base}/${path}`, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
    } catch {
      throw Object.assign(new Error(`${path} could not be fetched`), { code: "network" });
    }
    if (res.status === 404) return null;
    if (res.status !== 200) throw Object.assign(new Error(`${path} could not be fetched (${res.status})`), { code: "upstream" });
    const declared = Number(res.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > limit) return { tooLarge: true };
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength > limit) return { tooLarge: true };
    return { bytes };
  }
  return {
    base,
    url: (path) => `${base}/${path}`,
    async text(path) {
      const got = await get(path, MAX_TEXT_BYTES);
      if (!got || got.tooLarge) return null;
      try {
        return new TextDecoder("utf-8", { fatal: true }).decode(got.bytes);
      } catch {
        return null;
      }
    },
    async bytes(path) {
      const got = await get(path, MAX_FILE_BYTES);
      if (!got) return null;
      if (got.tooLarge) return { tooLarge: true };
      return got.bytes;
    },
  };
}

export async function inspectPreviews(fetcher, slug, { themeJson = undefined, styleCss = undefined } = {}) {
  if (!SLUG.test(String(slug))) throw new TypeError("invalid slug");
  const dir = `themes/${slug}`;
  const json = themeJson === undefined ? await fetcher.text(`${dir}/theme.json`) : themeJson;
  if (json === null) return { status: "missing", problems: [{ file: "theme.json", message: "theme.json is not in the repository" }], ready: false };
  let definition = null;
  try {
    definition = JSON.parse(json);
  } catch {
    return { status: "invalid", problems: [{ file: "theme.json", message: "theme.json is not valid JSON" }], ready: false };
  }
  const css = styleCss === undefined ? await fetcher.text(`${dir}/style.css`) : styleCss;
  const paletteIds = paletteIdsOf(definition);
  const sourceHash = themeSourceHash({ themeJson: json, styleCss: css });
  const manifestText = await fetcher.text(`${dir}/previews/${MANIFEST_FILE}`);
  const manifest = manifestText ? parseManifest(manifestText) : null;
  const files = new Map();
  await Promise.all(
    requiredPreviewFiles(paletteIds).map(async (spec) => {
      const bytes = manifest ? await fetcher.bytes(`${dir}/previews/${spec.file}`) : undefined;
      if (bytes === undefined) return;
      if (bytes === null) files.set(spec.file, null);
      else if (bytes.tooLarge) files.set(spec.file, { problem: "is larger than 1 MB" });
      else files.set(spec.file, describePng(bytes));
    })
  );
  const legacy = manifest ? false : Boolean(await fetcher.bytes(`${dir}/previews/01.png`).catch(() => null));
  const check = checkManifest(manifestText && !manifest ? { invalid: true } : manifest, { slug, sourceHash, paletteIds, files, hasLegacyPreviews: legacy });
  const ready = check.status === "ready";
  const url = (file) => fetcher.url(`${dir}/previews/${file}`);
  return {
    status: check.status,
    ready,
    problems: check.problems,
    sourceHash,
    paletteIds,
    generatedAt: manifest?.generatedAt ?? null,
    cover: ready ? url(COVER_FILE) : null,
    previews: ready
      ? check.entries.filter((entry) => entry.kind === "screenshot").map((entry) => ({ scene: entry.scene, file: entry.file, url: url(entry.file), width: entry.width, height: entry.height, device: entry.device }))
      : [],
    paletteCovers: ready
      ? check.entries.filter((entry) => entry.kind === "palette").map((entry) => ({ palette: entry.palette, file: entry.file.slice(PALETTE_FOLDER.length + 1), url: url(entry.file), width: entry.width, height: entry.height }))
      : [],
  };
}

export function previewColumns(inspected, now = new Date()) {
  return {
    previewStatus: inspected.status,
    previewSourceHash: inspected.sourceHash ?? null,
    previewGeneratedAt: inspected.generatedAt ? new Date(inspected.generatedAt) : null,
    previewCheckedAt: now,
    previewError: inspected.ready ? null : (inspected.problems?.[0]?.message ?? null)?.slice(0, 500) ?? null,
  };
}

export async function inspectAtMain({ reader, repo, slug }) {
  const commit = await reader.branchHead(repo, "main");
  return { commit, ...(await inspectPreviews(rawFetcher({ repo, commit }), slug)) };
}

export function parseReport(body) {
  if (!isPlain(body)) return { error: "Body must be a JSON object" };
  const branch = body.branch ?? null;
  if (branch !== null && (typeof branch !== "string" || !PREVIEW_BRANCH.test(branch))) return { error: "Invalid branch" };
  const headSha = body.headSha ?? null;
  if (branch && (typeof headSha !== "string" || !SHA.test(headSha))) return { error: "Invalid head sha" };
  const runUrl = typeof body.runUrl === "string" && RUN_URL.test(body.runUrl) ? body.runUrl : null;
  const themes = [];
  for (const item of Array.isArray(body.themes) ? body.themes.slice(0, 200) : []) {
    if (!isPlain(item) || !SLUG.test(String(item.slug))) continue;
    const status = ["ready", "failed"].includes(item.status) ? item.status : "failed";
    themes.push({ slug: item.slug, status, changed: item.changed === true, error: typeof item.error === "string" ? item.error.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 500) : null, sourceHash: typeof item.sourceHash === "string" && /^[0-9a-f]{64}$/.test(item.sourceHash) ? item.sourceHash : null });
  }
  return { report: { branch, headSha, runUrl, themes, renderOk: body.renderOk === true, validateOk: body.validateOk === true } };
}

// The files a preview pull request may change: the previews of the themes it was opened for, plus the
// catalog files. Checked when the report arrives and again on the exact head that gets merged.
function filesOutsidePreviews(files, slugs) {
  const allowed = new Set(slugs);
  return files.filter((file) => {
    if (CATALOG_FILES.has(file.filename) && file.status !== "removed" && !file.previous) return false;
    const match = /^themes\/([a-z0-9][a-z0-9_-]{0,63})\/previews\/(cover\.png|manifest\.json|0[1-5]\.png|palettes\/[a-z0-9][a-z0-9-]{0,23}\.png)$/.exec(file.filename);
    return !match || !allowed.has(match[1]) || (file.previous && !file.previous.startsWith(`themes/${match[1]}/previews/`));
  });
}

function previewEvent(prisma, slug, action, detail) {
  return prisma.themeEvent.create({ data: { submissionId: null, draftId: null, themeId: slug, actorId: null, actorKind: "system", action, detail } });
}

export async function acceptReport({ prisma, report, writer, reader, repo, now = new Date() }) {
  const failed = report.themes.filter((item) => item.status === "failed");
  const changed = report.themes.filter((item) => item.status === "ready" && item.changed);
  for (const item of failed) {
    await prisma.theme.updateMany({ where: { id: item.slug }, data: { previewError: item.error ?? "Preview generation failed", previewCheckedAt: now } });
    await previewEvent(prisma, item.slug, "preview_failed", { error: item.error, runUrl: report.runUrl });
  }
  const slugs = [...new Set([...changed, ...failed].map((item) => item.slug))];
  const base = { slugs, runUrl: report.runUrl, branch: report.branch, headSha: report.headSha, sourceHashes: Object.fromEntries(changed.map((item) => [item.slug, item.sourceHash])), trigger: "workflow", updatedAt: now };
  if (!report.branch) {
    const run = await prisma.themePreviewRun.create({ data: { ...base, status: failed.length || !report.renderOk || !report.validateOk ? "failed" : "noop", error: failed[0]?.error ?? (report.validateOk ? null : "Validation of the generated previews failed") } });
    return { ok: true, status: 200, run };
  }
  if (!writer) return { ok: false, status: 503, message: "The GitHub App is not configured, so the previews cannot be proposed" };
  const fail = async (message) => {
    const run = await prisma.themePreviewRun.create({ data: { ...base, status: "failed", error: message } });
    for (const item of changed) await previewEvent(prisma, item.slug, "preview_failed", { error: message, runUrl: report.runUrl });
    return { ok: false, status: 409, message, run };
  };
  const branchSha = await writer.branchSha(report.branch);
  if (branchSha !== report.headSha) return fail("The preview branch does not point at the reported commit");
  const main = await writer.branchHead("main");
  const diff = await writer.compareFiles(main, report.headSha);
  if (diff.truncated || !diff.files.length) return fail("The preview branch has no reviewable changes");
  const catalog = diff.files.filter((file) => CATALOG_FILES.has(file.filename) && file.status !== "removed" && !file.previous);
  if (!changed.length && !catalog.length) return fail("The branch was pushed but the report lists no changed theme");
  const outside = filesOutsidePreviews(diff.files, changed.map((item) => item.slug));
  if (outside.length) return fail(`The preview branch changes files outside the previews: ${outside.slice(0, 3).map((file) => file.filename).join(", ")}`);
  for (const item of changed) {
    const inspected = await inspectPreviews(rawFetcher({ repo, commit: report.headSha }), item.slug);
    if (!inspected.ready) return fail(`${item.slug}: ${inspected.problems[0]?.message ?? "previews are not complete"}`);
  }
  const open = await writer.openPulls(report.branch);
  const pull =
    open[0] ??
    (await writer.createPull({
      title: (changed.length ? `Update theme previews: ${changed.map((item) => item.slug).join(", ")}` : "Update the theme catalog").slice(0, 200),
      head: report.branch,
      body: `Rendered by the quickshop renderer in ${report.runUrl ?? "the preview workflow"}. Only themes/<slug>/previews/ files${catalog.length ? ", README.md and THEMES.md" : ""} change. quickshop merges this after validate passes.`,
    }));
  const run = await prisma.themePreviewRun.create({ data: { ...base, status: "pr_open", prNumber: pull.number, prUrl: typeof pull.html_url === "string" ? pull.html_url : null } });
  for (const item of changed) await previewEvent(prisma, item.slug, "preview_pr_opened", { prNumber: pull.number, runUrl: report.runUrl });
  return { ok: true, status: 201, run };
}

export async function advancePreviewRun({ prisma, run, writer, now = new Date(), publishPending = null }) {
  const pull = await writer.getPull(run.prNumber);
  if (pull?.head?.ref !== run.branch) return { ok: false, status: 409, message: "The pull request does not belong to this preview run" };
  let merged = pull.merged === true || Boolean(pull.merged_at);
  if (!merged) {
    if (pull.state !== "open") {
      await prisma.themePreviewRun.update({ where: { id: run.id }, data: { status: "failed", error: "The preview pull request was closed without merging", updatedAt: now } });
      return { ok: false, status: 409, message: "The preview pull request was closed" };
    }
    const runs = (await writer.checkRuns(pull.head.sha)).filter((item) => item?.name === "validate");
    if (!runs.length || runs.some((item) => item.status !== "completed")) return { ok: true, status: 202, waiting: "checks" };
    if (runs.some((item) => item.conclusion !== "success")) {
      await prisma.themePreviewRun.update({ where: { id: run.id }, data: { status: "failed", error: "GitHub Actions validate failed on the preview pull request", updatedAt: now } });
      return { ok: false, status: 409, message: "validate failed" };
    }
    if (pull.mergeable === null || pull.mergeable === undefined) return { ok: true, status: 202, waiting: "mergeable" };
    const main = await writer.branchHead("main");
    const compared = await writer.compare(main, pull.head.sha);
    if (pull.mergeable === false || compared.behindBy > 0) {
      await writer.updateBranch(run.prNumber, pull.head.sha);
      return { ok: true, status: 202, waiting: "update_branch" };
    }
    // The head may have moved since the report (update-branch merges main into it, and anyone who can push
    // to the branch could add a commit), so the squash about to land is checked again: main to this exact
    // head may only touch this run's previews and the catalog. merge() pins the same sha, so a push after
    // this check makes GitHub refuse the merge instead of landing unchecked files.
    if (pull.head.sha !== run.headSha) {
      const diff = await writer.compareFiles(main, pull.head.sha);
      const outside = diff.truncated ? diff.files : filesOutsidePreviews(diff.files, Object.keys(run.sourceHashes ?? {}));
      if (diff.truncated || !diff.files.length || outside.length) {
        const message = diff.truncated || !diff.files.length ? "The preview pull request has no reviewable changes" : `The preview pull request now changes files outside the previews: ${outside.slice(0, 3).map((file) => file.filename).join(", ")}`;
        await prisma.themePreviewRun.update({ where: { id: run.id }, data: { status: "failed", error: message, updatedAt: now } });
        return { ok: false, status: 409, message };
      }
    }
    try {
      await writer.merge(run.prNumber, { sha: pull.head.sha, title: `Update theme previews (#${run.prNumber})` });
    } catch (error) {
      const again = await writer.getPull(run.prNumber).catch(() => null);
      if (!(again && (again.merged === true || again.merged_at))) {
        await prisma.themePreviewRun.update({ where: { id: run.id }, data: { error: String(error?.message ?? "merge failed").slice(0, 300), updatedAt: now } });
        return { ok: false, status: 502, message: String(error?.message ?? "merge failed").slice(0, 300) };
      }
    }
    merged = true;
  }
  const after = await writer.getPull(run.prNumber);
  const sha = SHA.test(String(after?.merge_commit_sha)) ? after.merge_commit_sha : null;
  await prisma.themePreviewRun.update({ where: { id: run.id }, data: { status: "merged", mergeCommitSha: sha, error: null, updatedAt: now } });
  for (const slug of run.slugs ?? []) await previewEvent(prisma, slug, "preview_merged", { prNumber: run.prNumber, mergeCommitSha: sha });
  if (run.branch) await writer.deleteBranch(run.branch).catch(() => {});
  const published = publishPending ? await publishPending(run.slugs ?? []) : [];
  return { ok: true, status: 200, merged: true, published };
}
