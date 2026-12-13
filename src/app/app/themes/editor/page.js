"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faEye, faLock, faPaintbrush, faPaperPlane, faPen, faPlus, faTrash } from "@fortawesome/free-solid-svg-icons";

import ConfirmDialog from "@/components/ConfirmDialog";
import ScrollRail from "@/components/dash/ScrollRail";
import { PreviewImage } from "@/components/PreviewGallery";
import { useToast } from "@/components/ToastContext";
import { Badge, EmptyState, ErrorState, PageHeader, RedirectingNotice, focusRing, inputBase, pageClass, panelClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import { STATUS_LABELS } from "@/lib/submission-status";
import { coverPreview } from "@/lib/theme-catalog";

const STATUS_TONES = { draft: "free", submitted: "info", in_review: "warning", approved: "success", merging: "success", merged: "success", merge_failed: "warning", publishing: "success", publish_failed: "success", rejected: "danger", published: "pro", withdrawn: "muted" };

const updated = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
};

function BaseOption({ id, name, theme, checked, disabled, onChange, hint }) {
  const cover = theme ? coverPreview(theme) : null;
  return (
    <label
      className={`group relative flex w-40 shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-xl border has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-purple-500/60 sm:w-44 ${
        checked ? "border-purple-500 bg-purple-500/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"
      } ${disabled ? "cursor-not-allowed opacity-50 transition-colors duration-200" : "qs-press"}`}
    >
      <span
        aria-hidden="true"
        className={`absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-purple-500 text-[9px] text-white shadow-md transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${
          checked ? "scale-100 opacity-100" : "scale-50 opacity-0"
        }`}
      >
        <FontAwesomeIcon icon={faCheck} />
      </span>
      <input type="radio" name="qs-draft-base" value={id} checked={checked} disabled={disabled} onChange={() => onChange(id)} className="sr-only" />
      {theme ? (
        <PreviewImage item={cover} alt="" sizes="176px" frameClassName="border-b border-white/10" />
      ) : (
        <div className="flex aspect-[16/10] w-full items-center justify-center border-b border-white/10 bg-[radial-gradient(circle_at_top,rgba(168,85,247,0.25),transparent_70%)]">
          <FontAwesomeIcon icon={faPaintbrush} className="text-lg text-purple-300" />
        </div>
      )}
      <span className="flex items-center justify-between gap-2 px-3 py-2">
        <span className="truncate text-xs font-bold text-white">{name}</span>
        {hint}
      </span>
    </label>
  );
}

export default function ThemeDrafts() {
  const router = useRouter();
  const { status } = useSession();
  const { toast } = useToast();

  const [drafts, setDrafts] = useState([]);
  const [limit, setLimit] = useState(20);
  const [bases, setBases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState("");
  const [base, setBase] = useState("");
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") signIn("discord", { callbackUrl: "/app/themes/editor" });
  }, [status]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    Promise.all([fetch("/api/theme-drafts", { cache: "no-store" }), fetch("/api/themes", { cache: "no-store" })])
      .then(async ([draftsRes, themesRes]) => {
        const draftsData = await draftsRes.json().catch(() => ({}));
        const themesData = await themesRes.json().catch(() => ({}));
        if (!active) return;
        if (!draftsRes.ok || !Array.isArray(draftsData.drafts)) throw new Error("drafts");
        setDrafts(draftsData.drafts);
        if (Number.isInteger(draftsData.limit)) setLimit(draftsData.limit);
        setBases(Array.isArray(themesData.themes) ? themesData.themes.filter((theme) => !theme.retired) : []);
        setError(null);
      })
      .catch(() => active && setError("Your drafts could not be loaded. Check your connection and try again."))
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

  const baseMap = useMemo(() => new Map(bases.map((theme) => [theme.id, theme])), [bases]);
  const orderedBases = useMemo(() => [...bases].sort((a, b) => Number(a.locked) - Number(b.locked) || a.name.localeCompare(b.name)), [bases]);

  const create = async (event) => {
    event.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/theme-drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || undefined, baseThemeId: base || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.draft) {
        toast("Could not create the draft", data.message || "Please try again.", { type: "error" });
        setCreating(false);
        return;
      }
      router.push(`/app/themes/editor/${data.draft.id}`);
    } catch {
      toast("Could not create the draft", "Please try again.", { type: "error" });
      setCreating(false);
    }
  };

  const remove = async () => {
    const draft = removing;
    if (!draft || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/theme-drafts/${encodeURIComponent(draft.id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: deleteReason.trim() || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast("Could not delete the theme", data.message || "Please try again.", { type: "error" });
      } else if (data.outcome === "requested") {
        setDrafts((list) => list.map((item) => (item.id === draft.id ? { ...item, deletion: data.request } : item)));
        toast("Deletion requested", `${draft.name} is on GitHub or in the store, so a theme admin removes it everywhere. You will see the status here.`, { type: "success" });
      } else {
        setDrafts((list) => list.filter((item) => item.id !== draft.id));
        toast("Theme deleted", data.closedPulls?.length ? `${draft.name} was deleted and its pull request closed.` : `${draft.name} was deleted.`, { type: "success" });
      }
    } catch {
      toast("Could not delete the draft", "Please try again.", { type: "error" });
    }
    setDeleting(false);
    setRemoving(null);
    setDeleteReason("");
  };

  if (status !== "authenticated") return <RedirectingNotice status={status} />;

  const full = drafts.length >= limit;
  const selected = baseMap.get(base);
  const usage = limit > 0 ? Math.min(100, Math.round((drafts.length / limit) * 100)) : 0;

  return (
    <div className={pageClass}>
      <div className="mx-auto w-full max-w-6xl">
        <PageHeader
          back={{ href: "/app/themes", label: "Theme store" }}
          eyebrow="THEME EDITOR"
          title="Your theme drafts"
          description="Design a storefront theme with a live preview. Drafts are private to you and never change a live shop."
          actions={
            <Link href="/app/themes/submissions" className={secondaryButton}>
              <FontAwesomeIcon icon={faPaperPlane} className="text-xs" />
              My submissions
            </Link>
          }
        />

        <form onSubmit={create} className={`qs-rise ${panelClass} mt-8 p-5 sm:p-6`} style={{ "--i": 1 }} aria-labelledby="qs-new-draft">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="qs-new-draft" className="text-lg font-bold text-white">
                Start a new draft
              </h2>
              <p className="mt-1 text-xs font-medium text-white/40">Pick a starting point. You can change every setting later.</p>
            </div>
            <div className="w-40 text-right">
              <p className="text-[11px] font-bold text-white/50">
                {drafts.length} of {limit} drafts
              </p>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/5" role="progressbar" aria-label="Drafts used" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={drafts.length}>
                <div className={`qs-fill h-full w-full origin-left rounded-full ${full ? "bg-amber-400" : "bg-purple-500"}`} style={{ transform: `scaleX(${usage / 100})` }} />
              </div>
            </div>
          </div>

          <fieldset className="mt-5 min-w-0">
            <legend className="mb-2 text-xs font-bold text-white/60">Start from</legend>
            <ScrollRail label="Starting themes">
              {loading ? (
                Array.from({ length: 6 }).map((_, index) => <div key={index} className="skeleton aspect-[16/12] w-40 shrink-0 rounded-xl sm:w-44" />)
              ) : (
                <>
                  <BaseOption id="" name="Blank" theme={null} checked={base === ""} onChange={setBase} hint={<span className="text-[10px] font-medium text-white/35">Defaults</span>} />
                  {orderedBases.map((theme) => (
                    <BaseOption
                      key={theme.id}
                      id={theme.id}
                      name={theme.name}
                      theme={theme}
                      checked={base === theme.id}
                      disabled={theme.locked}
                      onChange={setBase}
                      hint={theme.proOnly ? <Badge tone={theme.locked ? "locked" : "pro"}>{theme.locked ? <FontAwesomeIcon icon={faLock} className="text-[8px]" /> : null}Pro</Badge> : null}
                    />
                  ))}
                </>
              )}
            </ScrollRail>
            {bases.some((theme) => theme.locked) && (
              <p className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-white/35">
                <FontAwesomeIcon icon={faLock} className="text-[9px]" /> Pro themes can be used as a starting point on quickshop Pro.
              </p>
            )}
          </fieldset>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="qs-draft-name" className="mb-1.5 block text-xs font-bold text-white/60">
                Name
              </label>
              <input id="qs-draft-name" value={name} maxLength={100} placeholder={selected ? `${selected.name} copy` : "My theme"} onChange={(event) => setName(event.target.value)} className={inputBase} />
            </div>
            <button type="submit" disabled={creating || full || loading || Boolean(selected?.locked)} className={`${primaryButton} qs-press h-[38px] px-5`}>
              {creating ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faPlus} className="text-xs" />}
              {creating ? "Creating..." : "Create draft"}
            </button>
          </div>
          {full && <p className="mt-3 text-xs font-medium text-amber-300/80">You have used all {limit} drafts. Delete one to start another.</p>}
        </form>

        <div className="mt-10 flex items-end justify-between gap-3">
          <h2 className="text-lg font-bold text-white">Drafts</h2>
          {!loading && !error && drafts.length > 0 && <p className="text-xs font-medium text-white/35">Newest changes first</p>}
        </div>

        <div className="mt-4">
          {error ? (
            <ErrorState title="Drafts are not available right now" text={error} onRetry={retry} retrying={loading} />
          ) : loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className={`${panelClass} overflow-hidden`}>
                  <div className="skeleton aspect-[16/10] w-full rounded-none" />
                  <div className="p-5">
                    <div className="skeleton h-4 w-32" />
                    <div className="skeleton mt-2 h-3 w-24" />
                    <div className="skeleton mt-5 h-9 w-full rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : drafts.length === 0 ? (
            <EmptyState icon={faPaintbrush} title="No drafts yet" text="Pick a starting point above and create your first draft. Nothing goes live until it is reviewed." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[...drafts]
                .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
                .map((draft, index) => {
                  const baseTheme = draft.baseThemeId ? baseMap.get(draft.baseThemeId) : null;
                  return (
                    <article key={draft.id} className={`qs-rise group flex flex-col overflow-hidden ${panelClass} transition-colors duration-200 hover:border-purple-500/40`} style={{ "--i": Math.min(index, 12) }}>
                      <Link href={`/app/themes/editor/${draft.id}`} tabIndex={-1} aria-hidden="true" className="relative block">
                        {baseTheme ? (
                          <PreviewImage item={coverPreview(baseTheme)} alt="" sizes="(min-width: 1024px) 30vw, 100vw" frameClassName="border-b border-white/10" />
                        ) : (
                          <span className="flex aspect-[16/10] w-full items-center justify-center border-b border-white/10 bg-[radial-gradient(circle_at_top,rgba(168,85,247,0.18),transparent_70%)] text-xs font-bold text-white/40">
                            {draft.baseThemeId ? "Base theme not available" : "Blank start"}
                          </span>
                        )}
                      </Link>
                      <div className="flex flex-1 flex-col p-5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 truncate font-bold text-white">{draft.name}</p>
                          {draft.deletion ? (
                            <Badge tone={draft.deletion.status === "failed" ? "danger" : "warning"}>{draft.deletion.status === "running" ? "Deleting" : "Deletion requested"}</Badge>
                          ) : (
                            <Badge tone={STATUS_TONES[draft.status] ?? "free"}>{STATUS_LABELS[draft.status] ?? draft.status}</Badge>
                          )}
                        </div>
                        <p className="mt-1 truncate font-mono text-xs text-white/30">{draft.slug}</p>
                        <p className="mt-3 text-xs font-medium text-white/40">
                          Updated {updated(draft.updatedAt)}
                          {baseTheme ? ` from ${baseTheme.name}` : ""}
                        </p>
                        <div className="mt-auto flex gap-2 pt-5">
                          <Link href={`/app/themes/editor/${draft.id}`} className={`${draft.editable ? primaryButton : secondaryButton} flex-1`}>
                            <FontAwesomeIcon icon={draft.editable ? faPen : faEye} className="text-xs" />
                            {draft.editable ? "Edit" : "View"}
                          </Link>
                          {!draft.deletion && (
                            <button
                              type="button"
                              onClick={() => setRemoving(draft)}
                              aria-label={`Delete ${draft.name}`}
                              title="Delete draft"
                              className={`cursor-pointer rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-bold text-white/50 transition-colors duration-200 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-300 ${focusRing}`}
                            >
                              <FontAwesomeIcon icon={faTrash} className="text-xs" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog open={Boolean(removing)} title="Delete this theme?" confirmLabel="Delete" danger busy={deleting} onConfirm={remove} onCancel={() => !deleting && setRemoving(null)}>
        <p>
          <span className="font-bold text-white">{removing?.name}</span> will be deleted for good. If it was never sent for review it goes right away and its slug is freed. If it is on GitHub or in the store, a theme admin removes it everywhere and you see the status here.
        </p>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-bold text-white/60">Reason (optional, shown to the theme admin)</span>
          <textarea value={deleteReason} onChange={(event) => setDeleteReason(event.target.value)} maxLength={500} rows={2} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-purple-500/60" />
        </label>
      </ConfirmDialog>
    </div>
  );
}
