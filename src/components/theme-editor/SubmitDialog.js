"use client";

import Link from "next/link";
import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faGithub } from "@fortawesome/free-brands-svg-icons";
import { faArrowUpRightFromSquare, faCircleCheck, faPaperPlane, faTriangleExclamation, faXmark } from "@fortawesome/free-solid-svg-icons";

import Dialog from "@/components/Dialog";
import { iconButton, primaryButton, secondaryButton } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";
import { cssMessage } from "@/lib/css-message";
import { msg } from "@/lib/msg";

const primary = `${primaryButton} qs-press`;
const secondary = secondaryButton;
const actions = "mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end";

export default function SubmitDialog({ draft, theme, github, repo, onClose, onSubmitted }) {
  const t = useT();
  const [phase, setPhase] = useState("confirm");
  const [result, setResult] = useState(null);
  const [problem, setProblem] = useState(null);

  const connectHref = `/api/github/connect?returnTo=${encodeURIComponent(`/app/themes/editor/${draft.id}`)}`;
  const connected = Boolean(github?.connected);
  const login = github?.login ?? t("you");
  const repoName = repo || "quick-systems/quickshop-themes";
  const repoShort = repoName.split("/")[1] ?? repoName;

  const submit = async () => {
    setPhase("sending");
    setProblem(null);
    try {
      const res = await fetch(`/api/theme-drafts/${encodeURIComponent(draft.id)}/submit`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.submission) {
        setResult(data.submission);
        setPhase("done");
        onSubmitted(data.submission);
        return;
      }
      const errors = [...(Array.isArray(data.errors) ? data.errors : []), ...(Array.isArray(data.cssErrors) ? data.cssErrors : [])];
      setProblem({
        message: data.message || msg("The theme could not be submitted. Try again later."),
        reconnect: data.code === "github_reconnect" || data.code === "github_not_connected",
        errors: errors.slice(0, 6).map((error) => (error.path ? `${error.path}: ${t.api(error.message)}` : error.line ? t("CSS line {line}: {message}", { line: error.line, message: cssMessage(t, error.message) }) : t.api(error.message))),
      });
      setPhase("failed");
    } catch {
      setProblem({ message: msg("The theme could not be submitted. Check your connection and try again."), reconnect: false, errors: [] });
      setPhase("failed");
    }
  };

  return (
    <Dialog open onClose={onClose} busy={phase === "sending"} labelledBy="qs-submit-title" className="max-w-lg">
      <div className="flex items-start justify-between gap-4">
        <h2 id="qs-submit-title" className="text-lg font-bold text-white">
          {phase === "done" ? t("Submitted for review") : t("Submit for review")}
        </h2>
        {phase !== "sending" && (
          <button type="button" onClick={onClose} aria-label={t("Close")} className={`${iconButton} -mr-2 -mt-1.5`}>
            <FontAwesomeIcon icon={faXmark} />
          </button>
        )}
      </div>

      {!connected && phase === "confirm" && (
        <div className="mt-4">
          <p className="text-sm font-medium text-white/60">
            {github?.revoked
              ? t("GitHub access for {login} has expired or was revoked. Connect GitHub again to submit.", { login: github.login })
              : t("Themes are reviewed as pull requests on GitHub. Connect your GitHub account first.")}
          </p>
          <p className="mt-2 text-xs font-medium text-white/40">{t("quickshop asks only for the public_repo permission. You can disconnect at any time in your account settings.")}</p>
          <div className={actions}>
            <button type="button" onClick={onClose} className={secondary}>
              {t("Cancel")}
            </button>
            <a href={connectHref} className={primary}>
              <FontAwesomeIcon icon={faGithub} />
              {t("Connect GitHub")}
            </a>
          </div>
        </div>
      )}

      {connected && phase === "confirm" && (
        <div className="mt-4">
          <p className="text-sm font-medium text-white/60">
            {t("{name} version {version} is checked again and then sent to GitHub as {login}. This creates:", {
              name: <span className="font-bold text-white">{theme?.meta?.name || draft.name}</span>,
              version: theme?.meta?.version || "1.0.0",
              login: <span className="font-bold text-white">{login}</span>,
            })}
          </p>
          <ul className="mt-3 space-y-1.5 text-xs font-medium text-white/60">
            <li>
              {t("A fork {fork} in your GitHub account, if you do not have one yet", { fork: <span className="font-mono text-white/80">{login}/{repoShort}</span> })}
            </li>
            <li>
              {t("A branch {branch} with one commit", { branch: <span className="font-mono text-white/80">theme/{draft.slug}-...</span> })}
            </li>
            <li>
              {t("The files {theme}, {style} and {preview}", {
                theme: <span className="font-mono text-white/80">themes/{draft.slug}/theme.json</span>,
                style: <span className="font-mono text-white/80">style.css</span>,
                preview: <span className="font-mono text-white/80">preview.svg</span>,
              })}
            </li>
            <li>
              {t("A pull request to {repo}", { repo: <span className="font-mono text-white/80">{repoName}</span> })}
            </li>
          </ul>
          <p className="mt-3 text-xs font-medium text-white/40">
            {t("Once the pull request is open, the slug {slug} becomes yours: only you can submit changes to it. The draft is locked while it is in review. Publishing requires a review by the quickshop team; nothing is merged or published automatically.", { slug: draft.slug })}
          </p>
          <div className={actions}>
            <button type="button" onClick={onClose} className={secondary}>
              {t("Cancel")}
            </button>
            <button type="button" onClick={submit} className={primary}>
              <FontAwesomeIcon icon={faPaperPlane} className="text-xs" />
              {t("Submit")}
            </button>
          </div>
        </div>
      )}

      {phase === "sending" && (
        <div className="mt-6" role="status" aria-live="polite">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 block h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-white/15 border-t-purple-500 motion-reduce:animate-none" aria-hidden="true" />
            <p className="min-w-0 text-sm font-medium leading-relaxed text-white/60">{t("Checking the theme, preparing your fork and opening the pull request. This can take up to a minute.")}</p>
          </div>
          <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
            <div className="qs-indeterminate h-full w-1/3 rounded-full bg-purple-500" />
          </div>
        </div>
      )}

      {phase === "done" && result && (
        <div className="mt-4" role="status" aria-live="polite">
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-400">
            <FontAwesomeIcon icon={faCircleCheck} />
            {t("Pull request #{number} is open.", { number: result.prNumber })}
          </p>
          {result.warnings?.length > 0 && (
            <p className="mt-2 text-xs font-medium text-amber-400">{t("Note for the reviewers: {notes}", { notes: result.warnings.join(" ") })}</p>
          )}
          <div className={actions}>
            <Link href="/app/themes/submissions" className={secondary}>
              {t("My submissions")}
            </Link>
            {result.prUrl && (
              <a href={result.prUrl} target="_blank" rel="noopener noreferrer" className={primary}>
                {t("View pull request")}
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" />
              </a>
            )}
          </div>
        </div>
      )}

      {phase === "failed" && problem && (
        <div className="mt-4" role="alert">
          <p className="flex items-start gap-2 text-sm font-medium text-red-400">
            <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5" />
            {t.api(problem.message)}
          </p>
          {problem.errors.length > 0 && (
            <ul className="mt-2 list-inside list-disc text-xs font-medium text-red-300/80">
              {problem.errors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          )}
          <div className={actions}>
            <button type="button" onClick={onClose} className={secondary}>
              {t("Close")}
            </button>
            {problem.reconnect ? (
              <a href={connectHref} className={primary}>
                <FontAwesomeIcon icon={faGithub} />
                {t("Connect GitHub")}
              </a>
            ) : (
              <button type="button" onClick={submit} className={primary}>
                {t("Try again")}
              </button>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
