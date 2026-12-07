import { randomBytes } from "node:crypto";

import { validRepoName } from "@/lib/github";
import { parseColor } from "@/lib/color-contrast";
import { STATUS_LABELS } from "@/lib/submission-status";
import { checkCustomCss } from "@/lib/theme-css";
import { reviewTheme } from "@/lib/theme-drafts";
import { defaults, themeFromData } from "@/lib/theme-schema";

export const DEFAULT_SUBMISSIONS_REPO = "quick-systems/quickshop-themes";
export const SUBMISSION_STATUSES = ["submitted", "in_review", "approved", "merging", "merged", "merge_failed", "publishing", "publish_failed", "rejected", "published", "withdrawn", "error"];
export const LIVE_STATUSES = ["submitted", "in_review", "approved", "merging", "merged", "merge_failed", "publishing", "publish_failed", "published"];
export const PR_STATES = ["open", "closed", "merged"];
export const RESERVED_SLUGS = ["aurora", "midnight", "sakura", "daylight", "neon", "blocky", "ink", "kingdom", "cyber", "grove", "lagoon", "nebula", "obsidian", "raster", "deco", "fjord", "holo", "concrete", "confetti", "contour", "prism", "forge", "realm", "editor", "submissions"];
export const STALE_LOCK_MS = 10 * 60 * 1000;

export const SUBMISSION_SELECT = {
  id: true,
  draftId: true,
  ownerId: true,
  slug: true,
  version: true,
  status: true,
  validation: true,
  snapshot: true,
  prNumber: true,
  prUrl: true,
  prState: true,
  prMergedAt: true,
  headSha: true,
  branch: true,
  forkFullName: true,
  lastSyncAt: true,
  lastError: true,
  reviewNote: true,
  createdAt: true,
  updatedAt: true,
};

const SUBMISSION_ID = /^[a-z0-9]{8,40}$/;
const SHA = /^[0-9a-f]{40}$/;
const BRANCH = /^[A-Za-z0-9._-]{1,100}$/;
const PR_URL = /^https:\/\/github\.com\/[A-Za-z0-9-]+\/[A-Za-z0-9._-]+\/pull\/\d{1,10}$/;

const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export function newSubmissionId() {
  return randomBytes(12).toString("hex");
}

export function validSubmissionId(id) {
  return typeof id === "string" && SUBMISSION_ID.test(id);
}

export function submissionsRepo(env = process.env) {
  const value = String(env.THEME_SUBMISSIONS_REPO ?? "").trim() || DEFAULT_SUBMISSIONS_REPO;
  return validRepoName(value) ? value : null;
}

export function branchName(slug, submissionId) {
  return `theme/${slug}-${submissionId.slice(-8)}`;
}

export function reservedSlug(slug) {
  return RESERVED_SLUGS.includes(slug);
}

export function reviewForSubmission(data) {
  const review = reviewTheme(data);
  if (!review.ok) {
    return { ok: false, errors: review.errors, cssErrors: review.cssErrors, tooLarge: Boolean(review.tooLarge) };
  }
  const css = checkCustomCss(review.theme.customCss ?? "");
  if (!css.ok) {
    return { ok: false, errors: [], cssErrors: css.issues ?? [], tooLarge: false };
  }
  const theme = JSON.parse(JSON.stringify(review.theme));
  theme.customCss = css.css;
  return { ok: true, theme };
}

function flatten(value, prefix = "", out = new Map()) {
  if (isPlain(value)) {
    for (const [key, item] of Object.entries(value)) flatten(item, prefix ? `${prefix}.${key}` : key, out);
  } else {
    out.set(prefix, typeof value === "string" ? value.replace(/\s+/g, "").toLowerCase() : JSON.stringify(value));
  }
  return out;
}

const HEX_COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;
const COLOR_CLOSE = 6;

function lab(color) {
  const [r, g, b] = color.slice(0, 3).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const xyz = [(r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, r * 0.2126 + g * 0.7152 + b * 0.0722, (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883];
  const [fx, fy, fz] = xyz.map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116));
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz), color[3] ?? 1];
}

export function colorDistance(a, b) {
  const left = parseColor(a);
  const right = parseColor(b);
  if (!left || !right) return null;
  const [l1, a1, b1, alpha1] = lab(left);
  const [l2, a2, b2, alpha2] = lab(right);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2) + Math.abs(alpha1 - alpha2) * 100;
}

function sameValue(a, b) {
  if (a === b) return true;
  if (typeof a !== "string" || typeof b !== "string") return false;
  const direct = colorDistance(a, b);
  if (direct !== null) return direct <= COLOR_CLOSE;
  const left = a.match(HEX_COLOR) ?? [];
  const right = b.match(HEX_COLOR) ?? [];
  if (!left.length || left.length !== right.length) return false;
  if (a.replace(HEX_COLOR, "#") !== b.replace(HEX_COLOR, "#")) return false;
  return left.every((color, index) => (colorDistance(color, right[index]) ?? Infinity) <= COLOR_CLOSE);
}

function declarations(css) {
  const out = new Map();
  for (const rule of String(css ?? "").replace(/\s+/g, " ").split("}")) {
    const open = rule.lastIndexOf("{");
    if (open < 0) continue;
    const selector = rule.slice(0, open).replace(/^.*\{/, "").trim().toLowerCase();
    for (const declaration of rule.slice(open + 1).split(";")) {
      const colon = declaration.indexOf(":");
      if (colon < 0) continue;
      const property = declaration.slice(0, colon).trim().toLowerCase();
      const value = declaration.slice(colon + 1).trim().toLowerCase();
      if (selector && property) out.set(`${selector}|${property}`, value);
    }
  }
  return out;
}

function tokenSimilarity(mine, theirs, base) {
  const signature = [...theirs.keys()].filter((key) => theirs.get(key) !== base.get(key));
  if (!signature.length) return { score: 0, signature: 0, exact: false };
  const same = signature.filter((key) => sameValue(mine.get(key), theirs.get(key))).length;
  const exact = [...theirs.keys()].every((key) => mine.get(key) === theirs.get(key));
  return { score: same / signature.length, signature: signature.length, exact };
}

function cssSimilarity(a, b) {
  const mine = declarations(a);
  const theirs = declarations(b);
  if (!mine.size || !theirs.size) return { score: 0, exact: false };
  let shared = 0;
  for (const [key, value] of theirs) if (mine.has(key) && sameValue(mine.get(key), value)) shared++;
  const exact = shared === theirs.size && mine.size === theirs.size;
  return { score: shared / theirs.size, exact };
}

export function premiumSimilarity(theme, proThemes, { baseThemeId = null } = {}) {
  const mine = flatten(theme?.tokens ?? {});
  const base = flatten(defaults.tokens);
  return (proThemes ?? [])
    .map((row) => {
      const pro = themeFromData(row?.data);
      const tokens = tokenSimilarity(mine, flatten(pro.tokens ?? {}), base);
      const css = cssSimilarity(theme?.customCss, pro.customCss);
      return {
        themeId: String(row.id),
        name: String(row?.name ?? row.id).slice(0, 100),
        base: Boolean(baseThemeId && row.id === baseThemeId),
        tokens: Math.round(tokens.score * 100) / 100,
        tokensExact: tokens.exact,
        tokenSignature: tokens.signature,
        css: Math.round(css.score * 100) / 100,
        cssExact: css.exact,
        score: Math.round(Math.max(tokens.signature >= 3 ? tokens.score : 0, css.score) * 100) / 100,
      };
    })
    .sort((a, b) => b.score - a.score || b.tokens - a.tokens);
}

export function nearestPremium(theme, proThemes, options = {}) {
  const [nearest] = premiumSimilarity(theme, proThemes, options);
  if (!nearest) return null;
  const { themeId, name, tokens, css, score } = nearest;
  return { themeId, name, tokens, css, score };
}

export function premiumCopyWarnings(theme, proThemes, options = {}) {
  const warnings = [];
  for (const match of premiumSimilarity(theme, proThemes, options)) {
    const reasons = [];
    if (match.base) reasons.push("started from this premium theme");
    if (match.tokensExact) reasons.push("design tokens are identical");
    else if (match.tokenSignature >= 3 && match.tokens >= 0.75) reasons.push(`design tokens are nearly identical (${Math.round(match.tokens * 100)}% within a small colour distance)`);
    if (match.cssExact) reasons.push("custom CSS is identical");
    else if (match.css >= 0.6) reasons.push(`custom CSS reuses ${Math.round(match.css * 100)}% of the premium declarations`);
    if (reasons.length) {
      warnings.push({
        code: "possible_premium_copy",
        themeId: match.themeId,
        message: `Possible copy of a premium theme (${match.name}): ${reasons.join(", ")}`,
        reasons,
        similarity: { tokens: match.tokens, css: match.css },
      });
    }
  }
  return warnings;
}

export function submissionTheme(theme, { login, submissionId }) {
  const copy = JSON.parse(JSON.stringify(theme));
  copy.meta = { ...copy.meta, author: String(login).slice(0, 100), submissionId };
  return copy;
}

export function validationSummary(theme, warnings, now = new Date(), nearest = null) {
  const css = theme.customCss ?? "";
  return {
    ok: true,
    schemaVersion: theme.schemaVersion,
    checkedAt: now.toISOString(),
    customCssBytes: new TextEncoder().encode(css).length,
    errors: [],
    warnings,
    nearestPremium: nearest,
  };
}

const xml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export function previewSvg(theme) {
  const colors = { ...defaults.tokens.colors, ...(theme?.tokens?.colors ?? {}) };
  const radius = Number(theme?.tokens?.radius?.card ?? 16);
  const buttonRadius = Number(theme?.tokens?.radius?.button ?? 12);
  const columns = [2, 3, 4].includes(theme?.layout?.products?.columns) ? theme.layout.products.columns : 3;
  const name = String(theme?.meta?.name ?? "Theme").slice(0, 40);
  const c = Object.fromEntries(Object.entries(colors).map(([key, value]) => [key, xml(value)]));
  const gap = 16;
  const width = (640 - 56 - gap * (columns - 1)) / columns;
  const cards = Array.from({ length: columns }, (_, index) => {
    const x = Math.round(28 + index * (width + gap));
    const w = Math.round(width);
    return [
      `<rect x="${x}" y="200" width="${w}" height="172" rx="${radius}" fill="${c.card}" stroke="${c.border}"/>`,
      `<rect x="${x + 14}" y="214" width="${w - 28}" height="70" rx="${Math.max(0, radius - 6)}" fill="${c.bg}"/>`,
      `<rect x="${x + 14}" y="298" width="${Math.round((w - 28) * 0.7)}" height="12" rx="6" fill="${c.fg}"/>`,
      `<rect x="${x + 14}" y="318" width="${Math.round((w - 28) * 0.45)}" height="8" rx="4" fill="${c.muted}"/>`,
      `<rect x="${x + 14}" y="338" width="${w - 28}" height="24" rx="${buttonRadius}" fill="${c.accent}"/>`,
    ].join("");
  }).join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400" fill="none">`,
    `<rect width="640" height="400" fill="${c.bg}"/>`,
    `<rect x="294" y="34" width="52" height="52" rx="15" fill="${c.accent}"/>`,
    `<text x="320" y="122" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="30" font-weight="800" fill="${c.fg}">${xml(name)}</text>`,
    `<text x="320" y="148" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="12" fill="${c.muted}">quickshop theme preview</text>`,
    `<rect x="250" y="160" width="140" height="24" rx="12" fill="${c.accent2}"/>`,
    cards,
    `</svg>`,
    "",
  ].join("\n");
}

export function themeFiles(theme, slug) {
  const definition = JSON.parse(JSON.stringify(theme));
  const css = definition.customCss ?? "";
  delete definition.customCss;
  return {
    [`themes/${slug}/theme.json`]: `${JSON.stringify(definition, null, 2)}\n`,
    [`themes/${slug}/style.css`]: css ? `${css}\n` : "",
    [`themes/${slug}/preview.svg`]: previewSvg(theme),
  };
}

const code = (value) => `\`${String(value ?? "").replace(/[`|\r\n\u0000-\u001f]/g, " ").trim() || "-"}\``;

export function pullTitle(theme, slug) {
  return `Theme submission: ${slug} ${theme.meta.version ?? "1.0.0"}`;
}

export function pullBody({ theme, slug, submissionId, login, validation }) {
  const warnings = validation.warnings ?? [];
  const lines = [
    "## quickshop theme submission",
    "",
    "| Field | Value |",
    "| --- | --- |",
    `| Theme name | ${code(theme.meta.name)} |`,
    `| Slug | ${code(slug)} |`,
    `| Version | ${code(theme.meta.version ?? "1.0.0")} |`,
    `| Author (GitHub) | ${code(login)} |`,
    `| Submission id | ${code(submissionId)} |`,
    "",
    "### Files",
    "",
    `- ${code(`themes/${slug}/theme.json`)}`,
    `- ${code(`themes/${slug}/style.css`)}`,
    `- ${code(`themes/${slug}/preview.svg`)}`,
    "",
    "### Validation",
    "",
    `- Schema: passed (format version ${validation.schemaVersion})`,
    `- Custom CSS: ${validation.customCssBytes ? `passed the safe CSS checker (${validation.customCssBytes} bytes after sanitising)` : "none"}`,
    `- Warnings: ${warnings.length ? "" : "none"}`,
    ...warnings.map((warning) => `  - ${code(warning.message)}`),
    "",
    "### Review",
    "",
    "Publishing requires review by the quickshop theme owners. Merging this pull request does not publish the theme on its own: quickshop publishes it only after the owner review and a sync at a pinned commit, and validates it again at that point.",
    "",
    "Generated by quickshop from a validated theme draft.",
    "",
  ];
  return lines.join("\n");
}

export function commitMessage(theme, slug, submissionId) {
  return `Add theme ${slug} ${theme.meta.version ?? "1.0.0"}\n\nquickshop submission ${submissionId}`;
}

export async function openPullRequest({ github, upstream, login, slug, submissionId, files, title, body, message, onStep = () => {} }) {
  onStep("repository");
  const repo = await github.getRepo(upstream);
  const baseBranch = typeof repo?.default_branch === "string" && BRANCH.test(repo.default_branch) ? repo.default_branch : "main";
  const baseSha = await github.getBranchSha(upstream, baseBranch);
  const baseTree = await github.getCommitTree(upstream, baseSha);

  onStep("fork");
  const fork = await github.createFork(upstream);
  const forkName = typeof fork?.full_name === "string" ? fork.full_name : "";
  const parent = String(fork?.parent?.full_name ?? fork?.source?.full_name ?? "").toLowerCase();
  if (!validRepoName(forkName) || fork?.fork !== true || parent !== upstream.toLowerCase()) {
    throw Object.assign(new Error("GitHub returned a repository that is not a fork of the themes repository"), { code: "bad_fork" });
  }
  const forkOwner = String(fork?.owner?.login ?? forkName.split("/")[0]);
  const forkBranch = typeof fork?.default_branch === "string" && BRANCH.test(fork.default_branch) ? fork.default_branch : baseBranch;
  await github.waitForBranch(forkName, forkBranch);

  onStep("commit");
  const tree = await github.createTree(forkName, baseTree, files);
  const headSha = await github.createCommit(forkName, { message, tree, parents: [baseSha] });
  const branch = branchName(slug, submissionId);
  await github.createBranch(forkName, branch, headSha);

  onStep("pull");
  const pull = await github.createPull(upstream, { title, head: `${forkOwner}:${branch}`, base: baseBranch, body });
  const prNumber = Number(pull?.number);
  if (!Number.isInteger(prNumber) || prNumber < 1) throw Object.assign(new Error("GitHub did not return a pull request number"), { code: "upstream" });
  const prUrl = typeof pull?.html_url === "string" && PR_URL.test(pull.html_url) ? pull.html_url : null;
  return { prNumber, prUrl, branch, headSha, forkFullName: forkName, baseSha, baseBranch, login };
}

export function pullState(pull) {
  const merged = pull?.merged === true || Boolean(pull?.merged_at);
  const prState = merged ? "merged" : pull?.state === "closed" ? "closed" : "open";
  const mergedDate = merged && pull?.merged_at ? new Date(pull.merged_at) : null;
  const headSha = SHA.test(String(pull?.head?.sha)) ? pull.head.sha : null;
  return { prState, prMergedAt: mergedDate && !Number.isNaN(mergedDate.getTime()) ? mergedDate : null, headSha };
}

export function publicSubmission(row) {
  const validation = isPlain(row.validation) ? row.validation : {};
  const snapshot = isPlain(row.snapshot) ? row.snapshot : {};
  return {
    id: row.id,
    draftId: row.draftId ?? null,
    name: typeof snapshot.meta?.name === "string" ? snapshot.meta.name : row.slug,
    slug: row.slug,
    version: row.version,
    status: row.status,
    statusLabel: STATUS_LABELS[row.status] ?? row.status,
    prNumber: row.prNumber ?? null,
    prUrl: typeof row.prUrl === "string" && PR_URL.test(row.prUrl) ? row.prUrl : null,
    prState: row.prState ?? null,
    prMergedAt: row.prMergedAt ?? null,
    branch: row.branch ?? null,
    forkFullName: row.forkFullName ?? null,
    headChanged: validation.headChanged === true,
    warnings: Array.isArray(validation.warnings) ? validation.warnings.map((warning) => String(warning?.message ?? "")).filter(Boolean) : [],
    lastSyncAt: row.lastSyncAt ?? null,
    lastError: row.lastError ?? null,
    reviewNote: row.status === "rejected" && typeof row.reviewNote === "string" ? row.reviewNote : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function failureMessage(error) {
  switch (error?.code) {
    case "unauthorized":
      return "GitHub no longer accepts the saved access. Connect GitHub again.";
    case "rate_limited":
      return "GitHub rate limit reached. Try again later.";
    case "fork_pending":
      return "Your fork of the themes repository is still being created. Try again in a minute.";
    case "bad_fork":
      return "GitHub returned a repository that is not a fork of the themes repository.";
    case "network":
      return "GitHub could not be reached. Try again later.";
    case "forbidden":
      return "GitHub refused the request. Check that the quickshop GitHub app still has access.";
    default:
      return "GitHub could not create the pull request. Try again later.";
  }
}

export function eventRow({ submissionId = null, draftId = null, themeId = null, actorId = null, actorKind = "user", action, detail = {} }) {
  return { submissionId, draftId, themeId, actorId, actorKind, action, detail };
}
