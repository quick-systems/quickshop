"use client";

import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faCheck, faCodePullRequest, faPaperPlane, faPen, faRotate, faTriangleExclamation, faXmark } from "@fortawesome/free-solid-svg-icons";

import { useToast } from "@/components/ToastContext";
import { useT } from "@/components/i18n/I18nProvider";
import { Badge, EmptyState, ErrorState, PageHeader, RedirectingNotice, pageClass, panelClass, primaryButton, smallButton } from "@/components/dash/ui";
import { msg } from "@/lib/msg";
import { PR_STATE_LABELS, STATUS_LABELS, statusHint, submissionTimeline } from "@/lib/submission-status";

// Status names, timeline steps and hints from submission-status, shown through t().
const STATUS_TEXT = new Set([
  msg("Draft"),
  msg("Submitted"),
  msg("In review"),
  msg("Approved"),
  msg("Merging"),
  msg("Merged"),
  msg("Publishing"),
  msg("Rejected"),
  msg("Published"),
  msg("Withdrawn"),
  msg("Error"),
  msg("Changes requested"),
  msg("PR open"),
  msg("PR closed"),
  msg("PR merged"),
  msg("Waiting for a reviewer to pick it up."),
  msg("A reviewer is checking the theme."),
  msg("Approved. It goes live once the pull request is merged and published."),
  msg("Approved. The pull request is being merged."),
  msg("Approved and merged. It goes live in a moment."),
  msg("Approved and merged. It is being published."),
  msg("Live in the theme store."),
  msg("The reviewer asked for changes. Your draft is editable again."),
  msg("This submission was withdrawn and will not be reviewed."),
  msg("Something went wrong with this submission. Refresh the status or submit again."),
]);
const statusText = (t, text) => (text && STATUS_TEXT.has(text) ? t(text) : text);

const STATUS_TONES = { submitted: "info", in_review: "warning", approved: "success", merging: "success", merged: "success", merge_failed: "warning", publishing: "success", publish_failed: "success", rejected: "danger", published: "pro", withdrawn: "muted", error: "danger" };

const when = (t, value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : t.date(date, { dateStyle: "medium", timeStyle: "short" });
};

const DOT = {
  done: "border-emerald-400 bg-emerald-400 text-black",
  current: "border-amber-400 bg-amber-400/15 text-amber-300",
  upcoming: "border-white/15 bg-transparent text-white/25",
  failed: "border-red-400 bg-red-400 text-black",
  stopped: "border-white/30 bg-white/10 text-white/50",
};

function Timeline({ item }) {
  const t = useT();
  const steps = submissionTimeline(item);
  return (
    <ol className="mt-5 grid gap-3 sm:flex sm:items-start sm:gap-0" aria-label={t("Review progress")}>
      {steps.map((step, index) => (
        <li key={step.key} className="relative flex items-start gap-3 sm:flex-1 sm:flex-col sm:items-center sm:gap-2 sm:text-center">
          {index > 0 && (
            <span
              aria-hidden="true"
              className={`absolute hidden h-px sm:left-[-50%] sm:right-[50%] sm:top-3 sm:block ${step.state === "upcoming" ? "bg-white/10" : step.state === "failed" ? "bg-red-400/50" : "bg-emerald-400/50"}`}
            />
          )}
          <span className={`relative z-[1] flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-black ${DOT[step.state]} ${step.state === "current" ? "motion-safe:animate-pulse" : ""}`}>
            {step.state === "done" ? <FontAwesomeIcon icon={faCheck} /> : step.state === "failed" ? <FontAwesomeIcon icon={faXmark} /> : index + 1}
          </span>
          <span className="min-w-0">
            <span className={`block text-xs font-bold ${step.state === "upcoming" ? "text-white/35" : step.state === "failed" ? "text-red-300" : "text-white"}`}>
              {statusText(t, step.label)}
              <span className="sr-only">{step.state === "done" ? t(", done") : step.state === "current" ? t(", current step") : step.state === "failed" ? t(", stopped here") : ""}</span>
            </span>
            {step.at && <span className="mt-0.5 block text-[11px] font-medium text-white/35">{when(t, step.at)}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function ThemeSubmissions() {
  const t = useT();
  const { status } = useSession();
  const { toast } = useToast();
  const [submissions, setSubmissions] = useState([]);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(null);
  const [requesting, setRequesting] = useState(null);

  useEffect(() => {
    if (status === "unauthenticated") signIn("discord", { callbackUrl: "/app/themes/submissions" });
  }, [status]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    fetch("/api/theme-submissions", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok || !Array.isArray(data.submissions)) throw new Error("list");
        setSubmissions(data.submissions);
        setEnabled(Boolean(data.enabled));
        setError(null);
      })
      .catch(() => active && setError(msg("Your submissions could not be loaded. Check your connection and try again.")))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [status, attempt]);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  const requestDeletion = async (item) => {
    const reason = window.prompt(t("Why should {name} be deleted? (optional)", { name: item.name }), "");
    if (reason === null) return;
    setRequesting(item.id);
    try {
      const res = await fetch(`/api/theme-submissions/${encodeURIComponent(item.id)}/deletion`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: reason.trim() || null }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) toast(t("Could not request deletion"), t.api(data.message, "Please try again."), { type: "error" });
      else {
        setSubmissions((list) => list.map((row) => (row.slug === item.slug ? { ...row, deletion: data.request } : row)));
        toast(t("Deletion requested"), t("A theme admin removes the theme from GitHub and the store."), { type: "success" });
      }
    } catch {
      toast(t("Could not request deletion"), t("Please try again."), { type: "error" });
    }
    setRequesting(null);
  };

  const refresh = async (item) => {
    setRefreshing(item.id);
    try {
      const res = await fetch(`/api/theme-submissions/${encodeURIComponent(item.id)}/refresh`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.submission) {
        setSubmissions((list) => list.map((entry) => (entry.id === item.id ? data.submission : entry)));
        toast(
          t("Status updated"),
          data.submission.status === item.status ? t("No change since the last check.") : t("Now: {status}.", { status: statusText(t, STATUS_LABELS[data.submission.status] ?? data.submission.status) }),
          { type: "success" },
        );
      } else {
        toast(t("Could not refresh"), t.api(data.message, "Please try again later."), { type: "error" });
      }
    } catch {
      toast(t("Could not refresh"), t("Please try again later."), { type: "error" });
    } finally {
      setRefreshing(null);
    }
  };

  if (status !== "authenticated") return <RedirectingNotice status={status} />;

  return (
    <div className={pageClass}>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <PageHeader
          back={{ href: "/app/themes/editor", label: t("Theme drafts") }}
          eyebrow={t("THEME EDITOR")}
          title={t("My submissions")}
          description={t("Themes you sent for review. Each submission is a pull request on GitHub. The quickshop team reviews it and decides about publishing.")}
        />

        <div className="mt-4 flex flex-col gap-4">
          {error ? (
            <ErrorState title={t("Submissions are not available right now")} text={t(error)} onRetry={retry} retrying={loading} />
          ) : loading ? (
            Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className={`${panelClass} p-5 sm:p-6`} aria-hidden="true">
                <div className="skeleton h-4 w-40" />
                <div className="skeleton mt-2 h-3 w-24" />
                <div className="skeleton mt-6 h-6 w-full" />
                <div className="skeleton mt-5 h-8 w-64 rounded-xl" />
              </div>
            ))
          ) : submissions.length === 0 ? (
            <EmptyState
              icon={faPaperPlane}
              title={t("No submissions yet")}
              text={t("Open a draft in the theme editor and use Submit for review when it is ready.")}
              action={
                <Link href="/app/themes/editor" className={`${primaryButton} qs-press`}>
                  {t("Go to your drafts")}
                </Link>
              }
            />
          ) : (
            submissions.map((item, index) => (
              <article key={item.id} className={`qs-rise ${panelClass} p-5 sm:p-6`} style={{ "--i": Math.min(index, 12) }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-bold text-white">{item.name}</h2>
                    <p className="mt-1 truncate font-mono text-xs text-white/30">
                      {item.slug} {item.version}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={STATUS_TONES[item.status] ?? "free"}>{statusText(t, STATUS_LABELS[item.status] ?? item.status)}</Badge>
                    {item.prState && (
                      <Badge tone="muted">
                        <FontAwesomeIcon icon={faCodePullRequest} className="text-[8px]" />
                        {statusText(t, PR_STATE_LABELS[item.prState] ?? item.prState)}
                      </Badge>
                    )}
                  </div>
                </div>

                <Timeline item={item} />

                {statusHint(item.status) && <p className="mt-4 text-sm font-medium text-white/55">{statusText(t, statusHint(item.status))}</p>}
                <p className="mt-1 text-xs font-medium text-white/30">{item.lastSyncAt ? t("Last checked {when}", { when: when(t, item.lastSyncAt) }) : t("Not checked against GitHub yet")}</p>

                {item.lastError && (
                  <p className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-xs font-medium text-red-300">
                    <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5" />
                    {t.api(item.lastError)}
                  </p>
                )}
                {item.reviewNote && (
                  <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3">
                    <p className="font-mono text-[10px] tracking-[0.14em] text-red-400/80">{t("REVIEWER FEEDBACK")}</p>
                    <p className="mt-1 whitespace-pre-line text-sm font-medium text-white/75">{item.reviewNote}</p>
                    <p className="mt-2 text-xs font-medium text-white/40">{t("Your draft is unlocked again. Fix it in the editor and submit a new version.")}</p>
                  </div>
                )}
                {item.deletion && ["pending", "running", "failed"].includes(item.deletion.status) ? (
                  <p role="status" className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-200">
                    {t("Deletion requested.")}{" "}
                    {item.deletion.status === "pending" ? t("Waiting for a theme admin.") : item.deletion.status === "running" ? t("Removing it from GitHub and the store.") : t("The removal stopped and a theme admin will retry it.")}{" "}
                    {t("The theme is hidden from the store meanwhile.")}
                  </p>
                ) : null}
                {item.deletion?.status === "rejected" ? <p className="mt-3 text-xs font-medium text-white/50">{item.deletion.decisionNote ? t("Your deletion request was declined: {note}", { note: item.deletion.decisionNote }) : t("Your deletion request was declined.")}</p> : null}
                {item.deletion?.status === "completed" ? <p className="mt-3 text-xs font-medium text-white/50">{t("This theme was deleted from GitHub and the store, and its slug was released.")}</p> : null}
                {item.headChanged && <p className="mt-3 text-xs font-medium text-amber-300">{t("The pull request changed after it was submitted. The reviewers check the new version again.")}</p>}
                {item.warnings.length > 0 && <p className="mt-3 text-xs font-medium text-amber-300/90">{t("Note for the reviewers: {warnings}", { warnings: item.warnings.join(" ") })}</p>}

                <div className="mt-5 flex flex-wrap gap-2 border-t border-white/5 pt-4">
                  {item.draftId && (
                    <Link href={`/app/themes/editor/${item.draftId}`} className={smallButton}>
                      <FontAwesomeIcon icon={faPen} className="text-[10px]" />
                      {item.status === "rejected" ? t("Fix the draft") : t("Open draft")}
                    </Link>
                  )}
                  {item.prUrl && (
                    <a href={item.prUrl} target="_blank" rel="noopener noreferrer" className={smallButton}>
                      {t("Pull request #{number}", { number: item.prNumber })}
                      <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-[10px]" />
                    </a>
                  )}
                  {["published", "merged", "publish_failed"].includes(item.status) && !(item.deletion && ["pending", "running", "failed", "completed"].includes(item.deletion.status)) && (
                    <button type="button" onClick={() => requestDeletion(item)} disabled={requesting === item.id} className={smallButton}>
                      {requesting === item.id ? t("Requesting...") : t("Request deletion")}
                    </button>
                  )}
                  {enabled && item.prNumber && (
                    <button type="button" onClick={() => refresh(item)} disabled={refreshing === item.id} className={smallButton}>
                      <FontAwesomeIcon icon={faRotate} className={`text-[10px] ${refreshing === item.id ? "animate-spin motion-reduce:animate-none" : ""}`} />
                      {refreshing === item.id ? t("Checking...") : t("Refresh status")}
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
