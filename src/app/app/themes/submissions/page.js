"use client";

import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faCheck, faCodePullRequest, faPaperPlane, faPen, faRotate, faTriangleExclamation, faXmark } from "@fortawesome/free-solid-svg-icons";

import { useToast } from "@/components/ToastContext";
import { Badge, EmptyState, ErrorState, PageHeader, RedirectingNotice, pageClass, panelClass, primaryButton, smallButton } from "@/components/dash/ui";
import { PR_STATE_LABELS, STATUS_LABELS, statusHint, submissionTimeline } from "@/lib/submission-status";

const STATUS_TONES = { submitted: "info", in_review: "warning", approved: "success", merging: "success", merged: "success", merge_failed: "warning", publishing: "success", publish_failed: "success", rejected: "danger", published: "pro", withdrawn: "muted", error: "danger" };

const when = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
};

const DOT = {
  done: "border-emerald-400 bg-emerald-400 text-black",
  current: "border-amber-400 bg-amber-400/15 text-amber-300",
  upcoming: "border-white/15 bg-transparent text-white/25",
  failed: "border-red-400 bg-red-400 text-black",
  stopped: "border-white/30 bg-white/10 text-white/50",
};

function Timeline({ item }) {
  const steps = submissionTimeline(item);
  return (
    <ol className="mt-5 grid gap-3 sm:flex sm:items-start sm:gap-0" aria-label="Review progress">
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
              {step.label}
              <span className="sr-only">{step.state === "done" ? ", done" : step.state === "current" ? ", current step" : step.state === "failed" ? ", stopped here" : ""}</span>
            </span>
            {step.at && <span className="mt-0.5 block text-[11px] font-medium text-white/35">{when(step.at)}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function ThemeSubmissions() {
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
      .catch(() => active && setError("Your submissions could not be loaded. Check your connection and try again."))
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
    const reason = window.prompt(`Why should ${item.name} be deleted? (optional)`, "");
    if (reason === null) return;
    setRequesting(item.id);
    try {
      const res = await fetch(`/api/theme-submissions/${encodeURIComponent(item.id)}/deletion`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: reason.trim() || null }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) toast("Could not request deletion", data.message || "Please try again.", { type: "error" });
      else {
        setSubmissions((list) => list.map((row) => (row.slug === item.slug ? { ...row, deletion: data.request } : row)));
        toast("Deletion requested", "A theme admin removes the theme from GitHub and the store.", { type: "success" });
      }
    } catch {
      toast("Could not request deletion", "Please try again.", { type: "error" });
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
        toast("Status updated", data.submission.status === item.status ? "No change since the last check." : `Now: ${STATUS_LABELS[data.submission.status] ?? data.submission.status}.`, { type: "success" });
      } else {
        toast("Could not refresh", data.message || "Please try again later.", { type: "error" });
      }
    } catch {
      toast("Could not refresh", "Please try again later.", { type: "error" });
    } finally {
      setRefreshing(null);
    }
  };

  if (status !== "authenticated") return <RedirectingNotice status={status} />;

  return (
    <div className={pageClass}>
      <div className="mx-auto w-full max-w-5xl">
        <PageHeader
          back={{ href: "/app/themes/editor", label: "Theme drafts" }}
          eyebrow="THEME EDITOR"
          title="My submissions"
          description="Themes you sent for review. Each submission is a pull request on GitHub. The quickshop team reviews it and decides about publishing."
        />

        <div className="mt-8 flex flex-col gap-4">
          {error ? (
            <ErrorState title="Submissions are not available right now" text={error} onRetry={retry} retrying={loading} />
          ) : loading ? (
            Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className={`${panelClass} p-5`} aria-hidden="true">
                <div className="skeleton h-4 w-40" />
                <div className="skeleton mt-2 h-3 w-24" />
                <div className="skeleton mt-6 h-6 w-full" />
                <div className="skeleton mt-5 h-8 w-64 rounded-xl" />
              </div>
            ))
          ) : submissions.length === 0 ? (
            <EmptyState
              icon={faPaperPlane}
              title="No submissions yet"
              text="Open a draft in the theme editor and use Submit for review when it is ready."
              action={
                <Link href="/app/themes/editor" className={primaryButton}>
                  Go to your drafts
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
                    <Badge tone={STATUS_TONES[item.status] ?? "free"}>{STATUS_LABELS[item.status] ?? item.status}</Badge>
                    {item.prState && (
                      <Badge tone="muted">
                        <FontAwesomeIcon icon={faCodePullRequest} className="text-[8px]" />
                        {PR_STATE_LABELS[item.prState] ?? item.prState}
                      </Badge>
                    )}
                  </div>
                </div>

                <Timeline item={item} />

                {statusHint(item.status) && <p className="mt-4 text-sm font-medium text-white/55">{statusHint(item.status)}</p>}
                <p className="mt-1 text-xs font-medium text-white/30">{item.lastSyncAt ? `Last checked ${when(item.lastSyncAt)}` : "Not checked against GitHub yet"}</p>

                {item.lastError && (
                  <p className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-xs font-medium text-red-300">
                    <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5" />
                    {item.lastError}
                  </p>
                )}
                {item.reviewNote && (
                  <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-red-400">Reviewer feedback</p>
                    <p className="mt-1 whitespace-pre-line text-sm font-medium text-white/75">{item.reviewNote}</p>
                    <p className="mt-2 text-xs font-medium text-white/40">Your draft is unlocked again. Fix it in the editor and submit a new version.</p>
                  </div>
                )}
                {item.deletion && ["pending", "running", "failed"].includes(item.deletion.status) ? (
                  <p role="status" className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/[0.07] px-3 py-2 text-xs font-medium text-amber-200">
                    Deletion requested. {item.deletion.status === "pending" ? "Waiting for a theme admin." : item.deletion.status === "running" ? "Removing it from GitHub and the store." : "The removal stopped and a theme admin will retry it."} The theme is hidden from the store meanwhile.
                  </p>
                ) : null}
                {item.deletion?.status === "rejected" ? <p className="mt-3 text-xs font-medium text-white/50">Your deletion request was declined{item.deletion.decisionNote ? `: ${item.deletion.decisionNote}` : "."}</p> : null}
                {item.deletion?.status === "completed" ? <p className="mt-3 text-xs font-medium text-white/50">This theme was deleted from GitHub and the store, and its slug was released.</p> : null}
                {item.headChanged && <p className="mt-3 text-xs font-medium text-amber-300">The pull request changed after it was submitted. The reviewers check the new version again.</p>}
                {item.warnings.length > 0 && <p className="mt-3 text-xs font-medium text-amber-300/90">Note for the reviewers: {item.warnings.join(" ")}</p>}

                <div className="mt-5 flex flex-wrap gap-2 border-t border-white/5 pt-4">
                  {item.draftId && (
                    <Link href={`/app/themes/editor/${item.draftId}`} className={smallButton}>
                      <FontAwesomeIcon icon={faPen} className="text-[10px]" />
                      {item.status === "rejected" ? "Fix the draft" : "Open draft"}
                    </Link>
                  )}
                  {item.prUrl && (
                    <a href={item.prUrl} target="_blank" rel="noopener noreferrer" className={smallButton}>
                      Pull request #{item.prNumber}
                      <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-[10px]" />
                    </a>
                  )}
                  {["published", "merged", "publish_failed"].includes(item.status) && !(item.deletion && ["pending", "running", "failed", "completed"].includes(item.deletion.status)) && (
                    <button type="button" onClick={() => requestDeletion(item)} disabled={requesting === item.id} className={`${smallButton} hover:border-red-500/40 hover:text-red-300`}>
                      {requesting === item.id ? "Requesting..." : "Request deletion"}
                    </button>
                  )}
                  {enabled && item.prNumber && (
                    <button type="button" onClick={() => refresh(item)} disabled={refreshing === item.id} className={smallButton}>
                      <FontAwesomeIcon icon={faRotate} className={`text-[10px] ${refreshing === item.id ? "animate-spin motion-reduce:animate-none" : ""}`} />
                      {refreshing === item.id ? "Checking..." : "Refresh status"}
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
