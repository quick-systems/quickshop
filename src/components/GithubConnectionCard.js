"use client";

import { useCallback, useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faGithub } from "@fortawesome/free-brands-svg-icons";
import { faCircleCheck, faCircleExclamation, faLink, faRotate } from "@fortawesome/free-solid-svg-icons";

import { useToast } from "@/components/ToastContext";
import { GITHUB_RESULTS } from "@/lib/submission-status";

const button =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2 text-center text-sm font-bold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-purple-500/60 disabled:cursor-not-allowed disabled:opacity-50";

const since = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("en-GB", { dateStyle: "medium" });
};

export default function GithubConnectionCard({ returnTo = "/app/account" }) {
  const { toast } = useToast();
  const [status, setStatus] = useState(null);
  const [loadState, setLoadState] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/github/status", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) throw new Error("status");
        setStatus(data);
        setLoadState("ready");
      })
      .catch(() => {
        if (!active) return;
        setStatus(null);
        setLoadState("error");
      });
    return () => {
      active = false;
    };
  }, [version]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("github");
    if (!result) return;
    const info = GITHUB_RESULTS[result] ?? GITHUB_RESULTS.error;
    toast(info.title, info.text, { type: info.type });
    url.searchParams.delete("github");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [toast]);

  const reload = useCallback(() => {
    setLoadState("loading");
    setVersion((value) => value + 1);
  }, []);

  const disconnect = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/github/disconnect", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast("Could not disconnect GitHub", data.message || "Please try again.", { type: "error" });
      } else {
        toast("GitHub disconnected", data.revoked ? "quickshop's access was removed from your GitHub account." : "The saved access was deleted. You can also remove quickshop under GitHub settings, Applications.", { type: "success" });
        setVersion((value) => value + 1);
      }
    } catch {
      toast("Could not disconnect GitHub", "Please try again.", { type: "error" });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const shell = (children) => (
    <section aria-labelledby="qs-github-title" className="flex flex-col rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="qs-github-title" className="flex items-center gap-2 text-lg font-bold text-white">
            <FontAwesomeIcon icon={faGithub} className="text-base" />
            GitHub
          </h2>
          <p className="mt-2 max-w-xl text-sm font-medium text-white/40">
            Connect GitHub to submit your themes for review. quickshop asks only for the public_repo permission, uses it to fork the themes repository and open a pull request, and never merges anything.
          </p>
        </div>
      </div>
      {children}
    </section>
  );

  if (loadState === "loading") {
    return shell(
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" aria-hidden="true">
        <div className="skeleton h-12 w-full rounded-xl sm:w-72" />
        <div className="skeleton h-9 w-full rounded-xl sm:w-36" />
      </div>
    );
  }

  if (loadState === "error") {
    return shell(
      <div role="alert" className="mt-5 flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-red-300">The GitHub connection status could not be loaded.</p>
        <button type="button" onClick={reload} className={`${button} border-white/10 bg-white/5 text-white/80 hover:text-white`}>
          <FontAwesomeIcon icon={faRotate} className="text-xs" /> Try again
        </button>
      </div>
    );
  }

  const github = status?.github;
  if (!status || (!status.enabled && !github?.login)) return null;

  const connectHref = `/api/github/connect?returnTo=${encodeURIComponent(returnTo)}`;
  const connectedSince = github?.connectedAt ? since(github.connectedAt) : null;

  return shell(
    <>
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="status"
          aria-live="polite"
          className={`flex min-w-0 items-center gap-3 rounded-xl border px-4 py-3 ${
            github?.connected ? "border-emerald-500/25 bg-emerald-500/[0.05]" : github?.revoked ? "border-amber-500/25 bg-amber-500/[0.05]" : "border-white/10 bg-white/[0.03]"
          }`}
        >
          <FontAwesomeIcon
            icon={github?.connected ? faCircleCheck : github?.revoked ? faCircleExclamation : faLink}
            className={`shrink-0 text-sm ${github?.connected ? "text-emerald-400" : github?.revoked ? "text-amber-400" : "text-white/30"}`}
          />
          <div className="min-w-0 text-sm font-medium">
            {github?.connected && (
              <>
                <p className="truncate text-white">
                  Connected as <span className="font-bold">{github.login}</span>
                </p>
                <p className="text-xs text-white/40">
                  {github.scopes?.length ? `Permission: ${github.scopes.join(", ")}` : "Permission: public_repo"}
                  {connectedSince ? `, since ${connectedSince}` : ""}
                </p>
              </>
            )}
            {github?.revoked && <p className="text-amber-200">Access for {github.login} expired or was revoked. Connect again to keep submitting.</p>}
            {!github?.login && <p className="text-white/50">Not connected</p>}
            {!status.configured && status.enabled && <p className="mt-0.5 text-xs text-white/35">GitHub connection is not configured on this server yet.</p>}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          {status.enabled && status.configured && !github?.connected && (
            <a href={connectHref} className={`${button} border-purple-500/40 bg-purple text-white hover:bg-purple-500`}>
              <FontAwesomeIcon icon={faGithub} className="text-sm" />
              {github?.revoked ? "Reconnect GitHub" : "Connect GitHub"}
            </a>
          )}
          {github?.login && !confirming && (
            <button type="button" onClick={() => setConfirming(true)} disabled={busy} className={`${button} border-white/10 bg-white/5 text-white/80 hover:border-red-500/40 hover:text-red-300`}>
              Disconnect
            </button>
          )}
        </div>
      </div>
      {confirming && (
        <div className="qs-fade mt-4 rounded-xl border border-red-500/20 bg-red-500/5 p-4" role="alertdialog" aria-labelledby="qs-github-confirm">
          <p id="qs-github-confirm" className="text-sm font-medium text-white/75">
            Disconnect GitHub? The saved access is deleted and quickshop asks GitHub to remove its authorisation. Submitted pull requests stay open on GitHub.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={disconnect} disabled={busy} className={`${button} border-red-500/30 bg-red-500/10 text-red-300 hover:border-red-500/60`}>
              {busy ? "Disconnecting..." : "Disconnect GitHub"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={busy} className={`${button} border-white/10 bg-white/5 text-white/70 hover:text-white`}>
              Keep connected
            </button>
          </div>
        </div>
      )}
    </>
  );
}
