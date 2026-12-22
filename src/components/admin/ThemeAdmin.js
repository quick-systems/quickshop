"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { signIn } from "next-auth/react";

import ConfirmDialog from "@/components/ConfirmDialog";
import PreviewGallery, { PreviewImage } from "@/components/PreviewGallery";
import { Badge, PageHeader, SearchField, chipClass, dangerButton, focusRing, inputBase, labelClass, panelClass, primaryButton, secondaryButton, smallButton } from "@/components/dash/ui";
import { coverPreview, galleryScenes } from "@/lib/gallery";
import {
  ADMIN_PAGE_SIZE,
  ADMIN_SUBMISSION_SORTS,
  ADMIN_THEME_SORTS,
  countByStatus,
  filterAdminSubmissions,
  filterAdminThemes,
  OPEN_REVIEW_STATUSES,
  paginate,
  sortAdminSubmissions,
  sortAdminThemes,
  themeActionConfirm,
} from "@/lib/theme-admin-view";

const BRANDS = {
  quickshop: "QUICKSHOP ADMIN",
  quickpay: "QUICKPAY ADMIN",
};

const REVIEW_LABELS = {
  submitted: "Submitted",
  in_review: "In review",
  approved: "Approved",
  merging: "Merging",
  merged: "Merged",
  merge_failed: "Merge failed",
  publishing: "Publishing",
  publish_failed: "Publish failed",
  waiting_previews: "Waiting for previews",
  rejected: "Rejected",
  published: "Published",
  withdrawn: "Withdrawn",
  error: "Error",
};

const REVIEW_TONES = {
  submitted: "info",
  in_review: "warning",
  approved: "success",
  merging: "info",
  merged: "success",
  merge_failed: "danger",
  publishing: "info",
  publish_failed: "danger",
  waiting_previews: "info",
  rejected: "danger",
  published: "pro",
  withdrawn: "muted",
  error: "danger",
  hidden: "warning",
  retired: "muted",
};

const THEME_LABELS = { published: "Published", hidden: "Hidden", withdrawn: "Withdrawn", retired: "Retired" };
const PR_LABELS = { open: "Open", closed: "Closed", merged: "Merged" };
const CHECK_LABELS = {
  match: "Merged files match the approved snapshot",
  mismatch: "Merged files differ from the approved snapshot",
  missing: "Theme files are missing in the merged commit",
  invalid: "Merged files do not pass validation",
  not_merged: "Not merged yet",
  error: "Merged files could not be read",
};

const CHECK_RUN_LABELS = {
  success: { text: "GitHub Actions validate passed", tone: "text-emerald-400" },
  failure: { text: "GitHub Actions validate failed", tone: "text-red-400" },
  pending: { text: "GitHub Actions validate is running", tone: "text-amber-400" },
  missing: { text: "GitHub Actions validate has not run on this commit yet", tone: "text-amber-400" },
  unknown: { text: "GitHub Actions status could not be read", tone: "text-white/40" },
};
const MERGE_STATES = ["merging", "merged", "publishing", "publish_failed", "published"];

// Merged and waiting for the themes repository to render the preview images; the pipeline publishes it by itself.
const waitingForPreviews = (submission) => submission.status === "merged" && submission.operation?.result === "waiting";
const reviewStatus = (submission) => (waitingForPreviews(submission) ? "waiting_previews" : submission.status);

function syncState(submission) {
  if (submission.status === "published") return { text: `Live in quickshop since ${when(submission.publishedAt)}`, tone: "text-emerald-400" };
  if (waitingForPreviews(submission)) return { text: "Merged. Waiting for the preview images, then it goes live by itself.", tone: "text-sky-400" };
  if (submission.status === "publishing") return { text: "Merged. Publishing to quickshop...", tone: "text-sky-400" };
  if (submission.status === "merged") return { text: "Merged. Not live in quickshop yet.", tone: "text-amber-400" };
  if (submission.status === "publish_failed") return { text: "Merged, but not live in quickshop. Retry publish when the cause is fixed.", tone: "text-red-400" };
  if (submission.status === "merging") return { text: "Merging on GitHub...", tone: "text-sky-400" };
  return { text: "Not merged", tone: "text-white/40" };
}

function AppStatus() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    try {
      const data = await call("/api/admin/theme-app");
      setState(data.app);
    } catch (err) {
      setState({ ok: false, config: { ok: false, problems: [{ code: "request", message: err.message }] }, access: null });
    } finally {
      setBusy(false);
    }
  }
  const problems = state ? [...(state.config?.problems ?? []).map((problem) => problem.message), ...(state.access && !state.access.ok ? [state.access.message] : [])] : [];
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
      <button type="button" onClick={check} disabled={busy} className={smallButton}>
        {busy ? <Spinner /> : null}
        {busy ? "Checking GitHub App..." : "Check GitHub App"}
      </button>
      {state ? (
        <span role="status" className={state.ok ? "font-medium text-emerald-400" : "font-medium text-red-300"}>
          {state.ok ? `GitHub App ready: authenticated and allowed on ${state.access?.repository}` : `GitHub App not ready: ${problems.join(". ")}`}
        </span>
      ) : null}
    </div>
  );
}

function Spinner() {
  return <span className="loader-sm" aria-hidden="true" />;
}

const when = (value) =>
  value
    ? new Date(value).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "-";

const button = smallButton;
const dangerSmall = smallButton.replace("hover:border-purple-500/40 hover:text-white", "hover:border-red-500/40 hover:text-red-300");
const activeSmall = smallButton.replace("border-white/10 bg-white/5", "border-purple-500/60 bg-purple-500/15").replace("text-white/80", "text-white");
const selectBase = `cursor-pointer rounded-xl border border-white/10 bg-white/5 pl-3 pr-9 font-bold text-white/70 transition-[color,background-color,border-color,box-shadow] duration-200 hover:border-white/25 focus:border-purple-500/60 focus-visible:ring-2 focus-visible:ring-purple-500/30 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
const select = `${selectBase} py-2.5 text-sm`;
const selectSmall = `${selectBase} py-1.5 text-xs`;
const quietLink = `rounded font-bold text-white/50 underline-offset-2 transition-colors duration-200 hover:text-white hover:underline ${focusRing}`;
const tableBox = `${panelClass} overflow-auto`;
const th = "sticky top-0 z-[1] border-b border-white/10 bg-[#0d0d0f] px-4 py-3 font-normal";
const td = "px-4 py-3 align-top";
const errorBox = "rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300";

function StatusBadge({ status, label }) {
  return <Badge tone={REVIEW_TONES[status] ?? "free"}>{label ?? status}</Badge>;
}

async function call(url, body) {
  const init = body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const problems = Array.isArray(data.problems) ? data.problems.map((problem) => problem.message).filter(Boolean) : [];
    const message = typeof data.message === "string" ? data.message : `Request failed (${res.status})`;
    throw new Error([message, ...problems.slice(1)].join(". "));
  }
  return data;
}

function Confirm({ request, busy, onConfirm, onCancel }) {
  return (
    <ConfirmDialog open={Boolean(request)} title={request?.title} confirmLabel={request?.confirm} danger={Boolean(request?.danger)} busy={busy} onConfirm={onConfirm} onCancel={onCancel}>
      {request?.text}
    </ConfirmDialog>
  );
}

function Pager({ view, onPage, noun }) {
  if (view.total <= ADMIN_PAGE_SIZE) return null;
  return (
    <nav aria-label={`${noun} pages`} className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-white/40">
      <span>
        {view.from} to {view.to} of {view.total}
      </span>
      <span className="flex items-center gap-2">
        <button type="button" disabled={view.page <= 1} onClick={() => onPage(view.page - 1)} className={button}>
          Previous
        </button>
        <span className="font-mono text-white/50">
          {view.page} / {view.pages}
        </span>
        <button type="button" disabled={view.page >= view.pages} onClick={() => onPage(view.page + 1)} className={button}>
          Next
        </button>
      </span>
    </nav>
  );
}

function TableSkeleton({ rows = 5 }) {
  return (
    <div className={`mt-4 overflow-hidden ${panelClass}`} aria-hidden="true">
      <div className="h-10 border-b border-white/10" />
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 border-t border-white/5 px-4 py-3">
          <div className="skeleton h-10 w-16 rounded-lg" />
          <div className="flex-1">
            <div className="skeleton h-3 w-40" />
            <div className="skeleton mt-2 h-2.5 w-24" />
          </div>
          <div className="skeleton h-5 w-20 rounded-full" />
          <div className="skeleton h-7 w-24 rounded-xl" />
        </div>
      ))}
    </div>
  );
}

function Empty({ text, action }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <p className="max-w-md text-sm font-medium text-white/40">{text}</p>
      {action}
    </div>
  );
}

export function ThemeAdminGate({ status, brand = "quickshop" }) {
  const label = BRANDS[brand] ?? BRANDS.quickshop;
  const signedOut = status === 401;
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className={`qs-rise w-full max-w-md p-6 sm:p-8 ${panelClass}`}>
        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">{label}</p>
        <h1 className="mt-3 text-2xl font-black text-white sm:text-3xl">Themes</h1>
        <p className="mt-2 text-sm font-medium text-white/45">
          {signedOut
            ? "Theme management needs a signed-in Discord account with the themes_admin role."
            : "Your Discord account does not have the themes_admin role, so theme management is not available."}
        </p>
        <p className="mt-2 text-xs font-medium text-white/30">The admin stats password does not grant access to this section.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {signedOut ? (
            <button type="button" onClick={() => signIn("discord", { callbackUrl: "/admin/themes" })} className={`${primaryButton} qs-press`}>
              Sign in with Discord
            </button>
          ) : null}
          <a href="/admin" className={secondaryButton}>
            Back to admin
          </a>
        </div>
      </div>
    </div>
  );
}

function SubmissionDetail({ id, previewBase, onChanged, onClose }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [reason, setReason] = useState("");
  const [version, setVersion] = useState(0);
  const [pending, setPending] = useState(null);
  const panel = useRef(null);

  useEffect(() => {
    let cancelled = false;
    call(`/api/admin/theme-submissions/${encodeURIComponent(id)}`)
      .then((data) => {
        if (!cancelled) {
          setDetail(data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id, version]);

  // While the theme waits for its preview images, check again every 20 seconds so the panel turns Published by itself.
  const watching = Boolean(detail?.submission && waitingForPreviews(detail.submission));
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  });
  useEffect(() => {
    if (!watching) return undefined;
    const timer = setInterval(() => {
      setVersion((value) => value + 1);
      changed.current?.();
    }, 20000);
    return () => clearInterval(timer);
  }, [watching]);

  useEffect(() => {
    panel.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, [id]);

  async function act(action, extra = {}) {
    setBusy(action);
    setError("");
    try {
      await call(`/api/admin/theme-submissions/${encodeURIComponent(id)}`, { action, ...extra });
      setReason("");
      setVersion((value) => value + 1);
      onChanged();
    } catch (err) {
      setError(err.message);
      setVersion((value) => value + 1);
      onChanged();
    } finally {
      setBusy("");
      setPending(null);
    }
  }

  if (!detail) {
    return (
      <div ref={panel} className={`mt-6 scroll-mt-6 p-5 text-sm text-white/40 sm:p-6 ${panelClass}`}>
        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-medium text-red-400">{error}</span>
            <span className="flex gap-2">
              <button type="button" onClick={() => setVersion((value) => value + 1)} className={button}>
                Try again
              </button>
              <button type="button" onClick={onClose} className={button}>
                Close
              </button>
            </span>
          </div>
        ) : (
          <div aria-busy="true">
            <div className="skeleton h-5 w-48" />
            <div className="skeleton mt-2 h-3 w-64" />
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              <div className="skeleton h-40 rounded-xl" />
              <div className="skeleton h-40 rounded-xl" />
            </div>
          </div>
        )}
      </div>
    );
  }

  const { submission, diff, readiness, events, validationNow, approveMerge } = detail;
  const status = submission.status;
  const previewUrl = `${previewBase}${detail.previewPath}`;
  const check = submission.contentCheck;
  const operation = submission.operation;
  const checks = approveMerge?.checks ? CHECK_RUN_LABELS[approveMerge.checks] ?? CHECK_RUN_LABELS.unknown : null;
  const sync = syncState(submission);
  const canMerge = Boolean(approveMerge?.available && approveMerge.configured && approveMerge.headSha && approveMerge.snapshotHash && validationNow.ok && !submission.headChanged);
  const mergeBlocker = !approveMerge?.available
    ? null
    : !approveMerge.configured
      ? `Approve & Merge needs the GitHub App: ${approveMerge.configProblems?.length ? approveMerge.configProblems.join(". ") : "check THEME_GITHUB_APP_ID, THEME_GITHUB_APP_INSTALLATION_ID and THEME_GITHUB_APP_PRIVATE_KEY in Vercel"}.`
      : submission.headChanged
        ? "The pull request changed after it was submitted. Refresh from GitHub and review the new commits."
        : !validationNow.ok
          ? "The snapshot does not pass validation."
          : null;
  const canRetryPublish = Boolean(detail.retryPublish && (["merged", "publish_failed", "publishing"].includes(status) || submission.prState === "merged"));
  const author = submission.author?.discordUsername || submission.author?.name || submission.author?.id;

  const ask = (request) => setPending(request);
  const confirmPending = () => {
    if (!pending) return;
    act(pending.action, pending.extra);
  };

  return (
    <div ref={panel} className={`qs-fade mt-6 scroll-mt-6 p-5 sm:p-6 ${panelClass}`} aria-labelledby={`submission-${submission.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p id={`submission-${submission.id}`} className="truncate text-lg font-bold text-white">
            {submission.name}
          </p>
          <p className="mt-1 font-mono text-xs text-white/35">
            {submission.slug} {submission.version}, submission {submission.id}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={reviewStatus(submission)} label={REVIEW_LABELS[reviewStatus(submission)]} />
          <button type="button" onClick={onClose} className={button}>
            Close
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className={`qs-error-in mt-4 ${errorBox}`}>
          {error}
        </p>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 p-4">
          <p className={labelClass}>REVIEW</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              disabled={Boolean(busy) || !canMerge}
              aria-busy={busy === "approve_merge"}
              onClick={() =>
                ask({
                  action: "approve_merge",
                  extra: { headSha: approveMerge.headSha, snapshotHash: approveMerge.snapshotHash },
                  title: `Approve & Merge ${submission.name}?`,
                  text: `This approves pull request #${submission.prNumber} at commit ${approveMerge.headSha?.slice(0, 7) ?? ""}, squash merges it into main after GitHub checks pass, and publishes the theme to every shop owner. It stops if anything changed since you opened it.`,
                  confirm: "Approve & Merge",
                  danger: false,
                })
              }
              className={`${primaryButton} qs-press`}
            >
              {busy === "approve_merge" ? <Spinner /> : null}
              {busy === "approve_merge" ? "Merging and publishing..." : "Approve & Merge"}
            </button>
            {status === "submitted" ? (
              <button disabled={Boolean(busy)} onClick={() => act("start_review")} className={secondaryButton}>
                {busy === "start_review" ? "Marking..." : "Mark in review"}
              </button>
            ) : null}
          </div>
          {mergeBlocker ? <p className="mt-2 text-xs font-medium text-amber-400">{mergeBlocker}</p> : null}
          <label className="mt-3 block">
            <span className="sr-only">Reason for rejecting</span>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Reason for rejecting (shown to the author)"
              className={inputBase}
            />
          </label>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              disabled={Boolean(busy) || !["submitted", "in_review", "approved", "merge_failed"].includes(status) || reason.trim().length < 3}
              onClick={() =>
                ask({
                  action: "reject",
                  extra: { reason },
                  title: `Reject ${submission.name}?`,
                  text: "The author sees your reason and the draft becomes editable again. The pull request stays on GitHub.",
                  confirm: "Reject submission",
                  danger: true,
                })
              }
              className={dangerButton}
            >
              Reject with reason
            </button>
            <span className="font-mono text-[10px] text-white/30">{reason.length}/1000</span>
          </div>
          {submission.reviewNote ? <p className="mt-3 whitespace-pre-line text-xs font-medium text-red-300">Rejection reason: {submission.reviewNote}</p> : null}
          {!validationNow.ok ? (
            <ul className="mt-3 list-disc pl-5 text-xs text-red-300">
              {validationNow.errors.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs font-medium text-emerald-300">Validation passes with the current rules.</p>
          )}
        </div>

        <div className="rounded-xl border border-white/10 p-4">
          <p className={labelClass}>GITHUB AND PUBLISHING</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="text-white/35">Author</dt>
            <dd className="min-w-0 truncate text-white/70">
              {author}
              {submission.githubLogin ? ` (GitHub ${submission.githubLogin})` : ""}
            </dd>
            <dt className="text-white/35">Pull request</dt>
            <dd className="min-w-0 truncate text-white/70">
              {submission.prNumber ? `#${submission.prNumber}` : "none"}, {PR_LABELS[submission.prState] ?? "unknown"}
              {submission.headSha ? `, commit ${submission.headSha.slice(0, 7)}` : ""}
            </dd>
            <dt className="text-white/35">Checks</dt>
            <dd className={`min-w-0 ${checks ? checks.tone : "text-white/40"}`}>{checks ? checks.text : operation?.checks === "success" ? "GitHub Actions validate passed" : "Not checked now"}</dd>
            <dt className="text-white/35">Quickshop</dt>
            <dd className={`min-w-0 ${sync.tone}`}>{sync.text}</dd>
            {submission.mergeCommitSha ? (
              <>
                <dt className="text-white/35">Merge commit</dt>
                <dd className="min-w-0 font-mono text-white/70">{submission.mergeCommitSha.slice(0, 12)}</dd>
              </>
            ) : null}
          </dl>
          {operation && operation.result === "waiting" && status === "merged" ? (
            <p role="status" className="mt-3 flex items-start gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-200">
              <span className="loader mt-0.5 shrink-0 scale-50" aria-hidden="true" />
              <span>
                {operation.message} {watching ? "This page checks again every 20 seconds." : null}
              </span>
            </p>
          ) : null}
          {operation && operation.result === "failed" ? (
            <p role="status" className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300">
              {operation.kind === "merge" ? "Approve & Merge stopped" : "Publish stopped"}
              {operation.finishedAt ? ` (${when(operation.finishedAt)})` : ""}: {operation.message}
            </p>
          ) : null}
          {MERGE_STATES.includes(status) && operation?.review && operation.review !== "approved" && operation.review !== "skipped" ? (
            <p className="mt-2 text-xs text-white/40">The GitHub approval review could not be added ({operation.review}); the merge itself followed every required check.</p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            {submission.prUrl ? (
              <a href={submission.prUrl} target="_blank" rel="noopener noreferrer" className={button}>
                Pull request #{submission.prNumber}
              </a>
            ) : null}
            <button disabled={Boolean(busy) || !submission.prNumber} onClick={() => act("refresh")} className={button}>
              {busy === "refresh" ? "Refreshing..." : "Refresh from GitHub"}
            </button>
            {canRetryPublish ? (
              <button disabled={Boolean(busy)} aria-busy={busy === "publish"} onClick={() => act("publish")} className={button}>
                {busy === "publish" ? <Spinner /> : null}
                {busy === "publish" ? "Publishing..." : status === "publish_failed" ? "Retry publish" : "Publish merged theme"}
              </button>
            ) : null}
          </div>
          {submission.prMergedAt || submission.lastSyncAt ? (
            <p className="mt-3 text-xs text-white/40">
              {submission.prMergedAt ? `Merged ${when(submission.prMergedAt)}` : ""}
              {submission.prMergedAt && submission.lastSyncAt ? ", " : ""}
              {submission.lastSyncAt ? `checked on GitHub ${when(submission.lastSyncAt)}` : ""}
            </p>
          ) : null}
          {submission.headChanged ? <p className="mt-2 text-xs font-medium text-amber-400">The pull request changed after it was submitted.</p> : null}
          {submission.validation.outsideFiles.length ? (
            <p className="mt-2 text-xs font-medium text-red-400">The pull request changes files outside themes/{submission.slug}/: {submission.validation.outsideFiles.join(", ")}</p>
          ) : null}
          {submission.validation.warnings.map((warning) => (
            <p key={warning} className="mt-2 text-xs font-medium text-amber-400">{warning}</p>
          ))}
          {submission.validation.nearestPremium ? (
            <p className="mt-2 text-xs text-white/50">
              Closest premium theme: {submission.validation.nearestPremium.name} ({Math.round(submission.validation.nearestPremium.tokens * 100)}% of its design tokens and{" "}
              {Math.round(submission.validation.nearestPremium.css * 100)}% of its CSS declarations match). Compare it in the theme list before approving.
            </p>
          ) : null}
          {submission.lastError && operation?.result !== "failed" ? <p className="mt-2 text-xs font-medium text-red-400">{submission.lastError}</p> : null}
          {check ? (
            <div className="mt-3 text-xs">
              <p className={check.status === "match" ? "font-semibold text-emerald-400" : "font-semibold text-amber-400"}>
                {CHECK_LABELS[check.status] ?? check.status}
                {check.commit ? ` (commit ${check.commit.slice(0, 12)})` : ""}
              </p>
              {check.mismatches.length ? <p className="mt-1 text-white/50">Differs in: {check.mismatches.join(", ")}</p> : null}
              {check.status !== "match" && check.errors.length ? <p className="mt-1 text-white/40">{check.errors.join(" ")}</p> : null}
            </div>
          ) : null}
          {readiness.problems.length && ["merged", "publish_failed"].includes(status) ? (
            <ul className="mt-3 list-disc pl-5 text-xs text-white/40">
              {readiness.problems.map((problem) => (
                <li key={problem.code}>
                  {problem.message}
                  {problem.mismatches?.length ? `: ${problem.mismatches.join(", ")}` : ""}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-4">
          <p className={labelClass}>PREVIEW (SUBMISSION SNAPSHOT)</p>
          <a href={previewUrl} target="_blank" rel="noopener noreferrer" className={`text-xs ${quietLink}`}>
            Open in a new tab
          </a>
        </div>
        {previewBase ? null : (
          <iframe title="Submission preview" src={previewUrl} loading="lazy" className="mt-3 h-[480px] w-full rounded-xl border border-white/10 bg-black" />
        )}
      </div>

      <div className="mt-6">
        <p className={labelClass}>
          CHANGES {diff.previous ? `AGAINST PUBLISHED ${diff.previous.version ?? ""}`.trim() : "(NEW THEME, NO PUBLISHED VERSION)"}
        </p>
        {diff.changes.length ? (
          <div className="mt-3 max-h-80 overflow-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className={labelClass}>
                <tr>
                  <th className={th}>FIELD</th>
                  <th className={th}>BEFORE</th>
                  <th className={th}>AFTER</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {diff.changes.map((change) => (
                  <tr key={change.path}>
                    <td className={`${td} font-mono text-white/60`}>{change.path}</td>
                    <td className={`${td} break-all text-red-300/80`}>{change.before ?? "-"}</td>
                    <td className={`${td} break-all text-emerald-300/80`}>{change.after ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2 text-xs text-white/30">No field changes.</p>
        )}
        {diff.css ? (
          <div className="mt-3 rounded-xl border border-white/10 p-3 font-mono text-[11px]">
            <p className="text-white/40">
              customCss {diff.css.beforeBytes} to {diff.css.afterBytes} bytes
            </p>
            {diff.css.removed.map((line) => (
              <p key={`r${line}`} className="break-all text-red-300/80">
                - {line}
              </p>
            ))}
            {diff.css.added.map((line) => (
              <p key={`a${line}`} className="break-all text-emerald-300/80">
                + {line}
              </p>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-6">
        <p className={labelClass}>HISTORY</p>
        <ol className="mt-3 border-l border-white/10 pl-4 text-xs text-white/50">
          {events.map((event) => (
            <li key={event.id} className="relative pb-3 last:pb-0">
              <span aria-hidden="true" className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-white/30" />
              <span className="font-mono text-white/30">{when(event.createdAt)}</span> {event.action.replace(/_/g, " ")} by {event.actor ?? event.actorKind}
              {event.detail?.reason ? `: ${event.detail.reason}` : ""}
            </li>
          ))}
          {!events.length ? <li>No events yet.</li> : null}
        </ol>
      </div>

      <Confirm request={pending} busy={Boolean(busy)} onConfirm={confirmPending} onCancel={() => setPending(null)} />
    </div>
  );
}

function ThemeRow({ theme, onChanged, onError, onConfirm }) {
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [previewNote, setPreviewNote] = useState("");
  async function previewAction(action) {
    setBusy(true);
    setPreviewNote("");
    try {
      const data = await call(`/api/admin/themes/${encodeURIComponent(theme.id)}/previews`, { action });
      setPreviewNote(
        action === "validate"
          ? `Checked on GitHub: ${PREVIEW_LABELS[data.preview.status] ?? data.preview.status}${data.preview.problems?.length ? `. ${data.preview.problems[0].message}` : ""}`
          : "The preview workflow was started. New previews arrive as a pull request that merges by itself after validate."
      );
      onChanged();
    } catch (err) {
      setPreviewNote(err.message);
    }
    setBusy(false);
  }
  const [removal, setRemoval] = useState({ reason: "", confirm: "", busy: false, error: "" });
  const [history, setHistory] = useState(null);
  const [gallery, setGallery] = useState(false);
  const [meta, setMeta] = useState({ name: theme.name, description: theme.description, tags: theme.tags.join(", ") });
  const cover = coverPreview(theme);
  const scenes = galleryScenes(theme);

  async function act(body) {
    setBusy(true);
    onError("");
    try {
      await call(`/api/admin/themes/${encodeURIComponent(theme.id)}`, body);
      setEditing(false);
      setHistory(null);
      onChanged();
    } catch (err) {
      onError(`${theme.name}: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  const guarded = (body) => {
    const request = themeActionConfirm(theme, body);
    if (!request) return act(body);
    onConfirm({ ...request, run: () => act(body) });
  };

  async function toggleHistory() {
    if (history) return setHistory(null);
    try {
      const data = await call(`/api/admin/themes/${encodeURIComponent(theme.id)}`);
      setHistory(data.events ?? []);
    } catch (err) {
      onError(err.message);
    }
  }

  const tags = meta.tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  return (
    <>
      <tr className={busy ? "opacity-60 transition-opacity" : "transition-colors duration-150 hover:bg-white/[0.02]"}>
        <td className={td}>
          <div className="flex max-w-[16rem] items-start gap-3">
            <button
              type="button"
              onClick={() => setGallery(!gallery)}
              disabled={!scenes.length}
              aria-expanded={gallery}
              aria-label={scenes.length ? `${gallery ? "Hide" : "Show"} ${scenes.length} previews of ${theme.name}` : `${theme.name} has no previews`}
              className={`relative w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-white/10 transition-colors duration-200 hover:border-purple-500/40 disabled:cursor-default ${focusRing}`}
            >
              <PreviewImage item={cover} alt="" eager={false} sizes="80px" />
              {scenes.length > 1 ? <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 font-mono text-[9px] text-white/80">{scenes.length}</span> : null}
            </button>
            <div className="min-w-0">
              <p className="font-semibold text-white">{theme.name}</p>
              <p className="font-mono text-[11px] text-white/30">{theme.id}</p>
              {theme.tags.length ? <p className="mt-1 truncate text-[10px] text-white/30">{theme.tags.map((tag) => `#${tag}`).join(" ")}</p> : null}
              <p className={`mt-1 text-[10px] font-semibold ${PREVIEW_TONES[theme.preview?.status] ?? "text-white/35"}`}>
                Previews {PREVIEW_LABELS[theme.preview?.status] ?? "not checked"}
                {theme.preview?.generatedAt ? `, made ${when(theme.preview.generatedAt)}` : ""}
              </p>
              {theme.preview?.error ? <p className="mt-0.5 max-w-[16rem] text-[10px] text-red-300">{theme.preview.error}</p> : null}
              {previewNote ? <p className="mt-0.5 max-w-[16rem] text-[10px] text-white/50" role="status">{previewNote}</p> : null}
            </div>
          </div>
        </td>
        <td className={`${td} text-white/50`}>{theme.author ?? "-"}</td>
        <td className={`${td} font-mono text-white/50`}>{theme.version ?? "-"}</td>
        <td className={`${td} whitespace-nowrap text-white/40`}>{when(theme.addedAt)}</td>
        <td className={td}>
          <StatusBadge status={theme.status} label={THEME_LABELS[theme.status]} />
        </td>
        <td className={`${td} text-right font-mono tabular-nums text-white/60`}>{theme.shops}</td>
        <td className={td}>
          <button
            disabled={busy}
            onClick={() => guarded({ action: "set_premium", proOnly: !theme.proOnly })}
            aria-label={`${theme.proOnly ? "Pro only" : "Free"}, change premium for ${theme.name}`}
            className={theme.proOnly ? activeSmall : button}
          >
            {theme.proOnly ? "Pro only" : "Free"}
          </button>
        </td>
        <td className={td}>
          <select
            value={theme.visibility}
            disabled={busy}
            aria-label={`Visibility of ${theme.name}`}
            onChange={(event) => guarded({ action: "set_visibility", visibility: event.target.value })}
            className={selectSmall}
          >
            <option value="public">Public</option>
            <option value="unlisted">Unlisted</option>
            <option value="hidden">Hidden</option>
          </select>
        </td>
        <td className={td}>
          <div className="flex flex-wrap gap-1.5">
            {theme.status === "published" ? (
              <button disabled={busy} onClick={() => guarded({ action: "hide" })} className={button}>
                Hide
              </button>
            ) : null}
            {["published", "hidden"].includes(theme.status) ? (
              <button disabled={busy} onClick={() => guarded({ action: "withdraw" })} className={dangerSmall}>
                Withdraw
              </button>
            ) : null}
            {["hidden", "withdrawn"].includes(theme.status) ? (
              <button disabled={busy} onClick={() => guarded({ action: "restore" })} className={button}>
                Restore
              </button>
            ) : null}
            <button disabled={busy} aria-expanded={editing} onClick={() => setEditing(!editing)} className={button}>
              Edit
            </button>
            <button aria-expanded={Boolean(history)} onClick={toggleHistory} className={button}>
              History
            </button>
            <button disabled={busy} onClick={() => previewAction("validate")} className={button}>
              Validate assets
            </button>
            <button disabled={busy} onClick={() => previewAction("regenerate")} className={button}>
              Regenerate preview
            </button>
            <button disabled={busy} aria-expanded={removing} onClick={() => setRemoving(!removing)} className={dangerSmall}>
              Delete
            </button>
          </div>
        </td>
      </tr>
      {gallery && scenes.length ? (
        <tr>
          <td colSpan={9} className="px-4 pb-5">
            <div className="max-w-xl rounded-xl border border-white/10 p-4">
              <PreviewGallery scenes={scenes} name={theme.name} />
            </div>
          </td>
        </tr>
      ) : null}
      {removing ? (
        <tr>
          <td colSpan={9} className="px-4 pb-4">
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                setRemoval((state) => ({ ...state, busy: true, error: "" }));
                try {
                  await call(`/api/admin/themes/${encodeURIComponent(theme.id)}/delete`, { reason: removal.reason, confirm: removal.confirm });
                  setRemoving(false);
                  setRemoval({ reason: "", confirm: "", busy: false, error: "" });
                  onChanged();
                } catch (err) {
                  setRemoval((state) => ({ ...state, busy: false, error: err.message }));
                }
              }}
              className="flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.04] p-4"
            >
              <p className="text-sm font-bold text-white">Delete {theme.name} everywhere</p>
              <p className="text-xs text-white/55">
                Opens a pull request that removes themes/{theme.id}/ (screenshots, palette previews and manifest included), merges it after validate passes, removes the theme from the store{theme.shops ? `, switches ${theme.shops} shop${theme.shops === 1 ? "" : "s"} to the default theme` : ""} and releases the slug. Follow it in Deletion requests.
              </p>
              <input aria-label="Reason" value={removal.reason} onChange={(event) => setRemoval({ ...removal, reason: event.target.value })} maxLength={500} placeholder="Reason (kept in the audit log)" className={inputBase} />
              <input aria-label={`Type ${theme.id} to confirm`} value={removal.confirm} onChange={(event) => setRemoval({ ...removal, confirm: event.target.value })} placeholder={`Type ${theme.id} to confirm`} className={`${inputBase} font-mono`} />
              {removal.error ? <p role="alert" className="qs-error-in text-xs font-medium text-red-400">{removal.error}</p> : null}
              <div className="flex gap-2">
                <button type="submit" disabled={removal.busy || removal.confirm !== theme.id || removal.reason.trim().length < 3} className={dangerButton}>
                  {removal.busy ? "Starting..." : "Delete theme"}
                </button>
                <button type="button" onClick={() => setRemoving(false)} className={secondaryButton}>
                  Cancel
                </button>
              </div>
            </form>
          </td>
        </tr>
      ) : null}
      {editing ? (
        <tr>
          <td colSpan={9} className="px-4 pb-4">
            <div className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 md:grid-cols-3">
              <label className="block text-xs font-bold text-white/60">
                Name
                <input value={meta.name} maxLength={100} onChange={(event) => setMeta({ ...meta, name: event.target.value })} placeholder="Name" className={`mt-1.5 ${inputBase}`} />
              </label>
              <label className="block text-xs font-bold text-white/60">
                Description
                <input
                  value={meta.description}
                  maxLength={500}
                  onChange={(event) => setMeta({ ...meta, description: event.target.value })}
                  placeholder="Description"
                  className={`mt-1.5 ${inputBase}`}
                />
              </label>
              <label className="block text-xs font-bold text-white/60">
                Tags
                <input value={meta.tags} onChange={(event) => setMeta({ ...meta, tags: event.target.value })} placeholder="tags, comma, separated" className={`mt-1.5 ${inputBase}`} />
              </label>
              <div className="flex gap-2 md:col-span-3">
                <button disabled={busy} onClick={() => act({ action: "edit_metadata", name: meta.name, description: meta.description, tags })} className={button}>
                  {busy ? "Saving..." : "Save metadata"}
                </button>
                <button disabled={busy} onClick={() => setEditing(false)} className={button}>
                  Cancel
                </button>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
      {history ? (
        <tr>
          <td colSpan={9} className="px-4 pb-4">
            <ol className="space-y-1 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs text-white/50">
              {history.map((event) => (
                <li key={event.id}>
                  <span className="font-mono text-white/30">{when(event.createdAt)}</span> {event.action.replace(/_/g, " ")} by {event.actor ?? event.actorKind}
                </li>
              ))}
              {!history.length ? <li>No events yet.</li> : null}
            </ol>
          </td>
        </tr>
      ) : null}
    </>
  );
}

const PREVIEW_LABELS = { ready: "ready", stale: "out of date", incomplete: "incomplete", invalid: "broken", missing: "missing", legacy: "without manifest" };
const PREVIEW_TONES = { ready: "text-emerald-400", stale: "text-amber-400", incomplete: "text-red-300", invalid: "text-red-300", missing: "text-red-300", legacy: "text-white/45" };

function PreviewRuns({ runs }) {
  if (!runs?.length) return null;
  return (
    <div className="mt-8">
      <p className={labelClass}>PREVIEW WORKFLOW</p>
      <ul className="mt-3 flex flex-col gap-1.5 text-xs text-white/55">
        {runs.map((run) => (
          <li key={run.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-white/10 bg-[#0d0d0f] px-4 py-3">
            <span className="whitespace-nowrap text-white/35">{when(run.createdAt)}</span>
            <span className={run.status === "failed" ? "font-bold text-red-300" : run.status === "merged" ? "font-bold text-emerald-400" : "font-bold text-white/70"}>{run.status.replace("_", " ")}</span>
            <span className="font-mono">{run.slugs?.length ? run.slugs.join(", ") : "no changes"}</span>
            {run.prUrl ? (
              <a href={run.prUrl} target="_blank" rel="noopener noreferrer" className={quietLink}>
                PR #{run.prNumber}
              </a>
            ) : null}
            {run.runUrl ? (
              <a href={run.runUrl} target="_blank" rel="noopener noreferrer" className={quietLink}>
                workflow log
              </a>
            ) : null}
            {run.error ? <span className="basis-full text-red-300">{run.error}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

const DELETION_LABELS = { pending: "Waiting for a decision", running: "Deleting", failed: "Failed", rejected: "Rejected", completed: "Deleted" };
const STAGE_LABELS = { requested: "Not started on GitHub", pr_open: "Deletion pull request open", merged: "Merged, checking the repository", verified: "Removed from GitHub, cleaning up", done: "Done" };

function DeletionRequests({ onChanged }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [notes, setNotes] = useState({});
  const [open, setOpen] = useState(null);

  const load = useCallback(() => {
    return call("/api/admin/theme-deletions")
      .then((data) => {
        setRows(data.requests ?? []);
        setError("");
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const running = (rows ?? []).some((row) => row.status === "running");
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(load, 6000);
    return () => clearInterval(timer);
  }, [running, load]);

  const act = async (row, action) => {
    setBusy(`${row.id}:${action}`);
    setError("");
    try {
      await call(`/api/admin/theme-deletions/${encodeURIComponent(row.id)}`, { action, note: notes[row.id] ?? "" });
      onChanged?.();
    } catch (err) {
      setError(err.message);
    }
    await load();
    setBusy("");
  };

  return (
    <div className="mt-6">
      {error ? (
        <p role="alert" className={`qs-error-in mb-3 ${errorBox}`}>
          {error}
        </p>
      ) : null}
      {rows === null && !error ? <TableSkeleton rows={3} /> : null}
      {rows?.length === 0 ? (
        <div className={`mt-4 ${panelClass}`}>
          <Empty text="No deletion requests. Authors request one by deleting a theme that is on GitHub or in the store." />
        </div>
      ) : null}
      <ul className="flex flex-col gap-3">
        {(rows ?? []).map((row) => {
          const pending = row.status === "pending";
          const retry = row.status === "failed" || row.status === "running";
          return (
            <li key={row.id} className="rounded-xl border border-white/10 bg-[#0d0d0f] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white">
                    {row.theme?.name ?? row.slug} <span className="font-mono text-xs font-medium text-white/40">{row.slug}</span>
                  </p>
                  <p className="mt-1 text-xs text-white/45">
                    {row.author ? `Requested by ${row.author.discordUsername || row.author.name || row.author.id}` : "Requested by a theme admin"} on {when(row.createdAt)}
                    {row.theme ? `, theme ${row.theme.status}${row.theme.visibility !== "public" ? ` (${row.theme.visibility})` : ""}` : ", not in the store"}
                    {row.shops ? `, used by ${row.shops} shop${row.shops === 1 ? "" : "s"} (they switch to the default theme)` : ""}
                  </p>
                </div>
                <StatusBadge status={row.status === "completed" ? "published" : row.status === "failed" ? "error" : row.status === "rejected" ? "rejected" : "in_review"} label={DELETION_LABELS[row.status]} />
              </div>
              <p className="mt-2 text-xs text-white/55">
                {STAGE_LABELS[row.stage] ?? row.stage}
                {row.prUrl ? (
                  <>
                    {" · "}
                    <a href={row.prUrl} target="_blank" rel="noopener noreferrer" className={quietLink}>
                      Pull request #{row.prNumber}
                    </a>
                  </>
                ) : null}
                {row.mergeCommitSha ? ` · merge ${row.mergeCommitSha.slice(0, 7)}` : ""}
                {row.attempts ? ` · ${row.attempts} failed attempt${row.attempts === 1 ? "" : "s"}` : ""}
              </p>
              {row.reason ? <p className="mt-2 whitespace-pre-line text-xs text-white/70">Reason: {row.reason}</p> : null}
              {row.decisionNote ? <p className="mt-1 whitespace-pre-line text-xs text-white/50">Admin note: {row.decisionNote}</p> : null}
              {row.error ? <p className="mt-2 text-xs font-medium text-red-300">{row.error}</p> : null}
              {pending || retry ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {pending ? (
                    <input
                      aria-label={`Note for ${row.slug}`}
                      value={notes[row.id] ?? ""}
                      onChange={(event) => setNotes({ ...notes, [row.id]: event.target.value })}
                      maxLength={500}
                      placeholder="Note (required to reject)"
                      className={`${inputBase} max-w-xs`}
                    />
                  ) : null}
                  {pending ? (
                    <button disabled={Boolean(busy)} onClick={() => act(row, "approve")} className={button}>
                      {busy === `${row.id}:approve` ? "Starting..." : "Approve deletion"}
                    </button>
                  ) : null}
                  {pending ? (
                    <button disabled={Boolean(busy) || (notes[row.id] ?? "").trim().length < 1} onClick={() => act(row, "reject")} className={dangerSmall}>
                      {busy === `${row.id}:reject` ? "Rejecting..." : "Reject"}
                    </button>
                  ) : null}
                  {retry ? (
                    <button disabled={Boolean(busy)} onClick={() => act(row, "retry")} className={button}>
                      {busy === `${row.id}:retry` ? "Working..." : row.status === "failed" ? "Retry deletion" : "Continue now"}
                    </button>
                  ) : null}
                </div>
              ) : null}
              <button type="button" aria-expanded={open === row.id} onClick={() => setOpen(open === row.id ? null : row.id)} className={`mt-3 text-xs ${quietLink}`}>
                {open === row.id ? "Hide history" : "History"}
              </button>
              {open === row.id ? (
                <ol className="mt-2 flex flex-col gap-1 border-l border-white/10 pl-3 text-xs text-white/50">
                  {row.history.length ? row.history.map((item, index) => (
                    <li key={`${item.action}-${index}`}>
                      {when(item.at)} · {item.action.replace(/_/g, " ")} ({item.actorKind}){item.code ? ` · ${item.code}` : ""}
                    </li>
                  )) : <li>No steps yet.</li>}
                </ol>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-white/35">
        Approving opens a pull request that removes the theme folder, waits for GitHub Actions validate, merges it, checks the repository, removes the theme from the store and releases the slug. Nothing is marked deleted before every step succeeded; a failed step keeps the slug reserved and can be retried.
      </p>
    </div>
  );
}

function SlugClaims() {
  const [slugs, setSlugs] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [form, setForm] = useState({ slug: "", action: "transfer_slug", toUserId: "", reason: "" });

  useEffect(() => {
    let alive = true;
    call("/api/admin/theme-slugs")
      .then((data) => alive && setSlugs(data.slugs ?? []))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (busy || !form.slug) return;
    setBusy(form.slug);
    setError("");
    try {
      const body = { action: form.action, reason: form.reason };
      if (form.action === "transfer_slug") body.toUserId = form.toUserId.trim();
      const data = await call(`/api/admin/theme-slugs/${encodeURIComponent(form.slug)}`, body);
      setSlugs(data.slugs ?? []);
      setForm({ slug: "", action: "transfer_slug", toUserId: "", reason: "" });
    } catch (err) {
      setError(err.message);
    }
    setBusy("");
  };

  return (
    <div className="mt-6">
      {error ? <p role="alert" className={`qs-error-in mb-3 ${errorBox}`}>{error}</p> : null}
      <form onSubmit={submit} className={`grid gap-3 p-4 sm:p-5 md:grid-cols-4 ${panelClass}`}>
        <select aria-label="Slug" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} className={select}>
          <option value="">Pick a claimed slug</option>
          {(slugs ?? []).map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.slug} ({item.owner ?? item.ownerId})
            </option>
          ))}
        </select>
        <input aria-label="New owner user id" value={form.toUserId} onChange={(event) => setForm({ ...form, toUserId: event.target.value })} placeholder="New owner user id" maxLength={64} className={`${inputBase} py-2.5 md:col-span-2`} />
        <input aria-label="Reason" value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} placeholder="Reason (kept in the audit log)" maxLength={1000} className={`${inputBase} py-2.5`} />
        <button type="submit" disabled={Boolean(busy) || !form.slug || form.reason.trim().length < 3} className={`${primaryButton} qs-press md:col-span-4 md:justify-self-start`}>
          {busy ? "Working..." : "Transfer slug"}
        </button>
      </form>
      <p className="mt-3 text-xs text-white/40">
        Slugs are released automatically: when an author deletes a draft that never reached GitHub, and when an approved deletion has removed the theme from GitHub, the store and the database. A slug with an open submission or deletion cannot be transferred. Every change is written to the audit log.
      </p>
      {slugs === null && !error ? <TableSkeleton rows={3} /> : null}
      {slugs?.length === 0 ? (
        <div className={`mt-4 ${panelClass}`}>
          <Empty text="No slugs are claimed by theme authors yet." />
        </div>
      ) : null}
    </div>
  );
}

function Toolbar({ children }) {
  return <div className={`mt-4 flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-center ${panelClass}`}>{children}</div>;
}

function Search({ value, onChange, placeholder }) {
  return <SearchField label={placeholder} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="min-w-0 flex-1 sm:min-w-[220px]" />;
}

function Choice({ label, value, onChange, options }) {
  return (
    <label className="flex items-center justify-between gap-2 text-xs font-bold text-white/60">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={select}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function ThemeAdmin({ brand = "quickshop", previewBase = "" }) {
  const label = BRANDS[brand] ?? BRANDS.quickshop;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("submissions");
  const [selected, setSelected] = useState(null);
  const [version, setVersion] = useState(0);
  const [loadedAt, setLoadedAt] = useState(null);
  const [subFilter, setSubFilter] = useState({ query: "", status: "open", sort: "newest", page: 1 });
  const [themeFilter, setThemeFilter] = useState({ query: "", status: "all", premium: "all", visibility: "all", sort: "name", page: 1 });
  const [pending, setPending] = useState(null);
  const [pendingBusy, setPendingBusy] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    setVersion((value) => value + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    call("/api/admin/themes")
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError("");
          setLoadedAt(new Date());
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const submissions = useMemo(() => data?.submissions ?? [], [data]);
  const themes = useMemo(() => data?.themes ?? [], [data]);
  const reviewCounts = useMemo(() => countByStatus(submissions), [submissions]);
  const openCount = OPEN_REVIEW_STATUSES.reduce((sum, key) => sum + (reviewCounts[key] ?? 0), 0);

  const subView = useMemo(
    () => paginate(sortAdminSubmissions(filterAdminSubmissions(submissions, subFilter), subFilter.sort), subFilter.page),
    [submissions, subFilter]
  );
  const themeView = useMemo(() => paginate(sortAdminThemes(filterAdminThemes(themes, themeFilter), themeFilter.sort), themeFilter.page), [themes, themeFilter]);

  const updateSub = (patch) => setSubFilter((current) => ({ ...current, page: 1, ...patch }));
  const updateTheme = (patch) => setThemeFilter((current) => ({ ...current, page: 1, ...patch }));
  const subFiltered = subFilter.query || subFilter.status !== "open";
  const themeFiltered = themeFilter.query || themeFilter.status !== "all" || themeFilter.premium !== "all" || themeFilter.visibility !== "all";

  const runPending = async () => {
    if (!pending) return;
    setPendingBusy(true);
    await pending.run();
    setPendingBusy(false);
    setPending(null);
  };

  const statusOptions = [
    { value: "open", label: `Needs action (${openCount})` },
    { value: "all", label: `All (${submissions.length})` },
    ...Object.keys(REVIEW_LABELS).map((key) => ({ value: key, label: `${REVIEW_LABELS[key]} (${reviewCounts[key] ?? 0})` })),
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-10 sm:px-6">
      <PageHeader
        back={{ href: "/admin", label: "Admin panel" }}
        eyebrow={label}
        title={brand === "quickpay" ? "Quickshop themes" : "Themes"}
        description={
          data?.admin ? `Signed in as ${data.admin.name ?? "admin"} (${data.admin.source === "env" ? "bootstrap allowlist" : "themes_admin role"}). Every action is logged with your account.` : null
        }
        actions={
          <>
            {loadedAt ? (
              <span className="hidden text-xs font-medium text-white/35 sm:inline" aria-live="polite">
                {loading ? "Refreshing..." : `Updated ${loadedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`}
              </span>
            ) : null}
            <a href="/admin" className={secondaryButton}>
              Admin panel
            </a>
            <button type="button" onClick={load} disabled={loading} className={secondaryButton}>
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </>
        }
      />
      <AppStatus />

      {error ? (
        <div role="alert" className="qs-error-in mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3">
          <p className="text-sm font-medium text-red-300">{error}</p>
          <button type="button" onClick={load} disabled={loading} className={button}>
            Try again
          </button>
        </div>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Theme admin sections">
        {[
          ["submissions", "Submissions", openCount ? `${openCount} open` : `${submissions.length}`],
          ["themes", "Themes", `${themes.length}`],
          ["deletions", "Deletion requests", ""],
          ["slugs", "Slugs", ""],
        ].map(([key, name, count]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={chipClass(tab === key)}
          >
            {name}
            {count ? <span className="text-white/40">{count}</span> : null}
          </button>
        ))}
      </div>

      {!data && loading ? <TableSkeleton /> : null}

      {data && tab === "submissions" ? (
        <>
          <Toolbar>
            <Search value={subFilter.query} onChange={(query) => updateSub({ query })} placeholder="Search name, slug, author or repo" />
            <Choice label="Status" value={subFilter.status} onChange={(status) => updateSub({ status })} options={statusOptions} />
            <Choice label="Sort" value={subFilter.sort} onChange={(sort) => updateSub({ sort })} options={ADMIN_SUBMISSION_SORTS} />
          </Toolbar>
          {!subView.items.length ? (
            <div className={`mt-3 ${panelClass}`}>
              {submissions.length ? (
                <Empty
                  text={subFilter.status === "open" && !subFilter.query ? "Nothing waits for review. Every submission is handled." : "No submissions match these filters."}
                  action={
                    subFiltered || subFilter.status === "open" ? (
                      <button onClick={() => updateSub({ query: "", status: "all" })} className={button}>
                        Show all submissions
                      </button>
                    ) : null
                  }
                />
              ) : (
                <Empty text="No submissions yet. They appear here when authors submit themes from the editor." />
              )}
            </div>
          ) : (
            <div className={`mt-3 max-h-[70vh] ${tableBox}`}>
              <table className="w-full min-w-[1100px] text-left text-xs">
                <thead className={labelClass}>
                  <tr>
                    <th className={th}>THEME</th>
                    <th className={th}>AUTHOR</th>
                    <th className={th}>REPO</th>
                    <th className={th}>PR</th>
                    <th className={th}>VALIDATION</th>
                    <th className={th}>REVIEW</th>
                    <th className={th}>PR STATE</th>
                    <th className={th}>MERGE</th>
                    <th className={th}>SUBMITTED</th>
                    <th className={th}>ERROR</th>
                    <th className={th}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {subView.items.map((item) => (
                    <tr key={item.id} className={selected === item.id ? "bg-white/[0.04]" : "transition-colors duration-150 hover:bg-white/[0.02]"}>
                      <td className={td}>
                        <p className="font-semibold text-white">{item.name}</p>
                        <p className="font-mono text-[11px] text-white/30">
                          {item.slug} {item.version}
                        </p>
                      </td>
                      <td className={`${td} text-white/60`}>
                        {item.author.discordUsername || item.author.name || item.author.id}
                        {item.githubLogin ? <span className="block text-white/30">GitHub {item.githubLogin}</span> : null}
                      </td>
                      <td className={`${td} font-mono text-white/40`}>{item.repo ?? "-"}</td>
                      <td className={td}>
                        {item.prUrl ? (
                          <a href={item.prUrl} target="_blank" rel="noopener noreferrer" className={quietLink}>
                            #{item.prNumber}
                          </a>
                        ) : (
                          <span className="text-white/30">-</span>
                        )}
                      </td>
                      <td className={`${td} text-white/50`}>
                        {item.validation.ok ? <span className="text-emerald-300">Passed</span> : "Not validated"}
                        {item.validation.warnings.length ? <span className="block text-amber-400">{item.validation.warnings.length} warning(s)</span> : null}
                      </td>
                      <td className={td}>
                        <StatusBadge status={reviewStatus(item)} label={REVIEW_LABELS[reviewStatus(item)]} />
                      </td>
                      <td className={`${td} text-white/50`}>{PR_LABELS[item.prState] ?? "-"}</td>
                      <td className={`${td} text-white/50`}>{item.prMergedAt ? `Merged ${when(item.prMergedAt)}` : "Not merged"}</td>
                      <td className={`${td} whitespace-nowrap text-white/40`}>{when(item.createdAt)}</td>
                      <td className={`${td} max-w-[200px] text-red-400`}>{item.lastError ?? ""}</td>
                      <td className={td}>
                        <button onClick={() => setSelected(selected === item.id ? null : item.id)} aria-expanded={selected === item.id} className={selected === item.id ? activeSmall : button}>
                          {selected === item.id ? "Close" : "Open"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager view={subView} onPage={(page) => setSubFilter((current) => ({ ...current, page }))} noun="Submission" />
          {selected ? <SubmissionDetail key={selected} id={selected} previewBase={previewBase} onChanged={load} onClose={() => setSelected(null)} /> : null}
        </>
      ) : null}

      {data && tab === "themes" ? (
        <>
          <Toolbar>
            <Search value={themeFilter.query} onChange={(query) => updateTheme({ query })} placeholder="Search name, id, author or tag" />
            <Choice
              label="Status"
              value={themeFilter.status}
              onChange={(status) => updateTheme({ status })}
              options={[{ value: "all", label: "All" }, ...Object.entries(THEME_LABELS).map(([value, label]) => ({ value, label }))]}
            />
            <Choice
              label="Plan"
              value={themeFilter.premium}
              onChange={(premium) => updateTheme({ premium })}
              options={[
                { value: "all", label: "All" },
                { value: "free", label: "Free" },
                { value: "pro", label: "Pro only" },
              ]}
            />
            <Choice
              label="Visibility"
              value={themeFilter.visibility}
              onChange={(visibility) => updateTheme({ visibility })}
              options={[
                { value: "all", label: "All" },
                { value: "public", label: "Public" },
                { value: "unlisted", label: "Unlisted" },
                { value: "hidden", label: "Hidden" },
              ]}
            />
            <Choice label="Sort" value={themeFilter.sort} onChange={(sort) => updateTheme({ sort })} options={ADMIN_THEME_SORTS} />
          </Toolbar>
          {!themeView.items.length ? (
            <div className={`mt-3 ${panelClass}`}>
              {themes.length ? (
                <Empty
                  text="No themes match these filters."
                  action={
                    themeFiltered ? (
                      <button onClick={() => updateTheme({ query: "", status: "all", premium: "all", visibility: "all" })} className={button}>
                        Clear filters
                      </button>
                    ) : null
                  }
                />
              ) : (
                <Empty text="No themes yet. Run a theme sync or publish an approved submission." />
              )}
            </div>
          ) : (
            <div className={`mt-3 max-h-[75vh] ${tableBox}`}>
              <table className="w-full min-w-[1180px] text-left text-xs">
                <thead className={labelClass}>
                  <tr>
                    <th className={th}>NAME</th>
                    <th className={th}>AUTHOR</th>
                    <th className={th}>VERSION</th>
                    <th className={th}>ADDED</th>
                    <th className={th}>STATUS</th>
                    <th className={`${th} text-right`}>SHOPS</th>
                    <th className={th}>PREMIUM</th>
                    <th className={th}>VISIBILITY</th>
                    <th className={th}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {themeView.items.map((theme) => (
                    <ThemeRow
                      key={`${theme.id}:${theme.status}:${theme.visibility}:${theme.proOnly}:${theme.name}`}
                      theme={theme}
                      onChanged={load}
                      onError={setError}
                      onConfirm={setPending}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager view={themeView} onPage={(page) => setThemeFilter((current) => ({ ...current, page }))} noun="Theme" />
          <PreviewRuns runs={data.previewRuns} />
        </>
      ) : null}

      {data && tab === "slugs" ? <SlugClaims /> : null}
      {data && tab === "deletions" ? <DeletionRequests onChanged={load} /> : null}

      <p className="mt-10 text-xs font-medium text-white/30">
        Hidden and withdrawn themes keep working for shops that already use them; they are only removed from the catalogue. Premium is enforced on the server when a theme is chosen and when a storefront renders.
      </p>

      <Confirm request={pending} busy={pendingBusy} onConfirm={runPending} onCancel={() => !pendingBusy && setPending(null)} />
    </div>
  );
}
