"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faGithub } from "@fortawesome/free-brands-svg-icons";
import { faArrowUpRightFromSquare, faCircleCheck, faPaperPlane, faTriangleExclamation, faXmark } from "@fortawesome/free-solid-svg-icons";

const primary =
  "flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-purple px-4 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 disabled:cursor-not-allowed disabled:opacity-50";
const secondary =
  "flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500";

export default function SubmitDialog({ draft, theme, github, repo, onClose, onSubmitted }) {
  const [phase, setPhase] = useState("confirm");
  const [result, setResult] = useState(null);
  const [problem, setProblem] = useState(null);
  const dialog = useRef(null);

  useEffect(() => {
    dialog.current?.focus();
    const onKey = (event) => {
      if (event.key === "Escape" && phase !== "sending") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, phase]);

  const connectHref = `/api/github/connect?returnTo=${encodeURIComponent(`/app/themes/editor/${draft.id}`)}`;
  const connected = Boolean(github?.connected);
  const login = github?.login ?? "you";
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
        message: data.message || "The theme could not be submitted. Try again later.",
        reconnect: data.code === "github_reconnect" || data.code === "github_not_connected",
        errors: errors.slice(0, 6).map((error) => (error.path ? `${error.path}: ${error.message}` : error.line ? `CSS line ${error.line}: ${error.message}` : error.message)),
      });
      setPhase("failed");
    } catch {
      setProblem({ message: "The theme could not be submitted. Check your connection and try again.", reconnect: false, errors: [] });
      setPhase("failed");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => phase !== "sending" && onClose()}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qs-submit-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 shadow-2xl outline-none"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="qs-submit-title" className="text-lg font-bold text-white">
            {phase === "done" ? "Submitted for review" : "Submit for review"}
          </h2>
          {phase !== "sending" && (
            <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer text-white/40 transition-colors duration-200 hover:text-white">
              <FontAwesomeIcon icon={faXmark} />
            </button>
          )}
        </div>

        {!connected && phase === "confirm" && (
          <div className="mt-4">
            <p className="text-sm font-medium text-white/60">
              {github?.revoked
                ? `GitHub access for ${github.login} has expired or was revoked. Connect GitHub again to submit.`
                : "Themes are reviewed as pull requests on GitHub. Connect your GitHub account first."}
            </p>
            <p className="mt-2 text-xs font-medium text-white/40">quickshop asks only for the public_repo permission. You can disconnect at any time in your account settings.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={onClose} className={secondary}>
                Cancel
              </button>
              <a href={connectHref} className={primary}>
                <FontAwesomeIcon icon={faGithub} />
                Connect GitHub
              </a>
            </div>
          </div>
        )}

        {connected && phase === "confirm" && (
          <div className="mt-4">
            <p className="text-sm font-medium text-white/60">
              <span className="font-bold text-white">{theme?.meta?.name || draft.name}</span> version {theme?.meta?.version || "1.0.0"} is checked again and then sent to GitHub as{" "}
              <span className="font-bold text-white">{login}</span>. This creates:
            </p>
            <ul className="mt-3 space-y-1.5 text-xs font-medium text-white/60">
              <li>
                A fork <span className="font-mono text-white/80">{login}/{repoShort}</span> in your GitHub account, if you do not have one yet
              </li>
              <li>
                A branch <span className="font-mono text-white/80">theme/{draft.slug}-...</span> with one commit
              </li>
              <li>
                The files <span className="font-mono text-white/80">themes/{draft.slug}/theme.json</span>, <span className="font-mono text-white/80">style.css</span> and{" "}
                <span className="font-mono text-white/80">preview.svg</span>
              </li>
              <li>
                A pull request to <span className="font-mono text-white/80">{repoName}</span>
              </li>
            </ul>
            <p className="mt-3 text-xs font-medium text-white/40">
              Once the pull request is open, the slug {draft.slug} becomes yours: only you can submit changes to it. The draft is locked while it is in review. Publishing requires a review by the quickshop team; nothing is merged or published automatically.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={onClose} className={secondary}>
                Cancel
              </button>
              <button type="button" onClick={submit} className={primary}>
                <FontAwesomeIcon icon={faPaperPlane} className="text-xs" />
                Submit
              </button>
            </div>
          </div>
        )}

        {phase === "sending" && (
          <div className="mt-6" role="status" aria-live="polite">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 block h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-white/15 border-t-purple-500 motion-reduce:animate-none" aria-hidden="true" />
              <p className="min-w-0 text-sm font-medium leading-relaxed text-white/60">Checking the theme, preparing your fork and opening the pull request. This can take up to a minute.</p>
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
              Pull request #{result.prNumber} is open.
            </p>
            {result.warnings?.length > 0 && (
              <p className="mt-2 text-xs font-medium text-amber-400">Note for the reviewers: {result.warnings.join(" ")}</p>
            )}
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Link href="/app/themes/submissions" className={secondary}>
                My submissions
              </Link>
              {result.prUrl && (
                <a href={result.prUrl} target="_blank" rel="noopener noreferrer" className={primary}>
                  View pull request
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
              {problem.message}
            </p>
            {problem.errors.length > 0 && (
              <ul className="mt-2 list-inside list-disc text-xs font-medium text-red-300/80">
                {problem.errors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={onClose} className={secondary}>
                Close
              </button>
              {problem.reconnect ? (
                <a href={connectHref} className={primary}>
                  <FontAwesomeIcon icon={faGithub} />
                  Connect GitHub
                </a>
              ) : (
                <button type="button" onClick={submit} className={primary}>
                  Try again
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
