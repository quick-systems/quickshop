"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import { usePopup } from "@/components/PopUpContext";
import { useToast } from "@/components/ToastContext";
import { escapeHtml } from "@/lib/utils";
import { RowSkeleton } from "@/components/Skeleton";
import LogoUpload from "@/components/LogoUpload";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash, faLayerGroup, faPen, faNetworkWired, faPlus } from "@fortawesome/free-solid-svg-icons";
import { EmptyState, ErrorState, PageHeader, RedirectingNotice, fieldLabel, iconButton, iconDangerButton, inputBase, labelClass, pageClass, primaryButton, secondaryButton, shakeClass } from "@/components/dash/ui";

export default function Categories() {
  const { data: session, status } = useSession();
  const { id } = useParams();
  const { showPopup } = usePopup();
  const { toast } = useToast();

  const [categories, setCategories] = useState([]);
  const [loadedId, setLoadedId] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const loading = loadedId !== id;

  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [internalIp, setInternalIp] = useState("");
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [eName, setEName] = useState("");
  const [eIcon, setEIcon] = useState("");
  const [eIp, setEIp] = useState("");
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
  }, [status]);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.email) return;
    let active = true;
    fetch(`/api/shops/${id}/categories`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        if (d.error || !Array.isArray(d.categories)) throw new Error("categories");
        setCategories(d.categories);
        setLoadFailed(false);
      })
      .catch(() => {
        if (!active) return;
        setCategories([]);
        setLoadFailed(true);
      })
      .finally(() => { if (active) setLoadedId(id); });
    return () => { active = false; };
  }, [status, session?.user?.email, id, loadAttempt]);

  const retryLoad = () => {
    setLoadedId(null);
    setLoadAttempt((value) => value + 1);
  };

  const create = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/shops/${id}/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, icon, internalIp }),
      });
      const data = await res.json();
      if (data.error) {
        setError(data.message);
        setAttempt((value) => value + 1);
      } else {
        setCategories((prev) => [...prev, { ...data.category, fresh: true }]);
        setName("");
        setIcon("");
        setInternalIp("");
        toast("Mode added", `${data.category.name} is ready - assign products to it.`, { type: "success" });
      }
    } catch {
      setError("Could not add the mode.");
      setAttempt((value) => value + 1);
    }
    setBusy(false);
  };

  const startEdit = (c) => {
    setEditingId(c.id);
    setEName(c.name);
    setEIcon(c.icon || "");
    setEIp(c.internalIp || "");
  };

  const saveEdit = async (catId) => {
    if (savingId) return;
    setSavingId(catId);
    try {
      const res = await fetch(`/api/categories/${catId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: eName, icon: eIcon, internalIp: eIp }),
      });
      const data = await res.json();
      if (data.error) toast("Couldn't save mode", data.message || "", { type: "error" });
      else {
        setCategories((prev) => prev.map((c) => (c.id === catId ? { ...c, ...data.category } : c)));
        setEditingId(null);
        toast(
          "Mode saved",
          data.rerouted > 0
            ? `${data.rerouted} waiting order${data.rerouted === 1 ? " now goes" : "s now go"} to ${data.category.internalIp || "any server"}. Set serverInternalIp on that server to match.`
            : `${data.category.name} is up to date.`,
          { type: "success" }
        );
      }
    } catch {
      toast("Couldn't save mode", "", { type: "error" });
    }
    setSavingId(null);
  };

  const remove = (catId, label) => {
    const doDelete = async () => {
      try {
        const res = await fetch(`/api/categories/${catId}`, { method: "DELETE" });
        const data = await res.json().catch(() => ({}));
        if (data.error) toast("Couldn't delete mode", "", { type: "error" });
        else {
          setCategories((prev) => prev.filter((c) => c.id !== catId));
          toast("Mode deleted", `Products in ${label} moved to "All".`);
        }
      } catch {
        toast("Couldn't delete mode", "", { type: "error" });
      }
    };

    showPopup(
      "Delete this mode?",
      `<b>${escapeHtml(label)}</b> will be removed. Its products stay and fall back to "All". This cannot be undone.`,
      null,
      null,
      doDelete,
      "Delete mode",
      "Keep it",
      true
    );
  };

  const inputClass = `${inputBase} px-4 py-2.5`;

  if (status === "unauthenticated") return <RedirectingNotice status={status} />;

  return (
    <main className={pageClass}>
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader
          back={{ href: `/app/shop/${id}`, label: "Shop" }}
          eyebrow="SERVER MODES"
          title="Modes and servers"
          description={
            <>
              Running a BungeeCord, Waterfall or Velocity network with SkyBlock, BedWars and more? Add a mode per gamemode, give each its logo and the
              <b className="text-white/70"> internal network address</b> of that backend server. Orders route to the matching
              server automatically, and shoppers pick a mode on your store page. Changing a mode&apos;s address later moves
              its waiting orders to the new address.
            </>
          }
        />

        <form onSubmit={create} className="qs-rise mt-8 rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8" style={{ "--i": 1 }}>
          <p className={labelClass}>NEW MODE</p>
          <div className="mt-4">
            <LogoUpload value={icon} onChange={setIcon} kind="modes" shopId={id} onError={(m) => setError(m)} />
          </div>
          <div className={`mt-5 grid gap-3 sm:grid-cols-2 ${error ? shakeClass(attempt) : ""}`}>
            <label className="block">
              <span className={fieldLabel}>Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="SkyBlock"
                className={`mt-1.5 ${inputClass}`}
              />
            </label>
            <label className="block">
              <span className={fieldLabel}>Internal address</span>
              <input
                value={internalIp}
                onChange={(e) => setInternalIp(e.target.value)}
                placeholder="10.0.0.5:25565"
                spellCheck={false}
                className={`mt-1.5 ${inputClass} font-mono`}
              />
            </label>
          </div>
          {error && (
            <p key={attempt} role="alert" className="qs-error-in mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
              {error}
            </p>
          )}
          <div className="mt-5 flex justify-end">
            <button type="submit" disabled={busy} className={`${primaryButton} qs-press px-5 py-2.5`}>
              {busy ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />}
              Add mode
            </button>
          </div>
        </form>

        <div className="mt-6 grid gap-2">
          {loading ? (
            <><RowSkeleton /><RowSkeleton /></>
          ) : loadFailed ? (
            <ErrorState title="Modes could not be loaded" text="Check your connection and try again." onRetry={retryLoad} />
          ) : categories.length === 0 ? (
            <EmptyState icon={faLayerGroup} title="No modes yet" text="One shop with one server? You can skip this. Products then show in one list." />
          ) : (
            categories.map((c) => (
              <div key={c.id} className={`${c.fresh ? "qs-pop border-purple-500/50" : "qs-rise border-white/[0.08]"} rounded-xl border qs-surface p-4 transition-colors duration-200`}>
                {editingId === c.id ? (
                  <div>
                    <LogoUpload value={eIcon} onChange={setEIcon} kind="modes" shopId={id} onError={(m) => toast("Upload failed", m, { type: "error" })} />
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className={fieldLabel}>Name</span>
                        <input value={eName} onChange={(e) => setEName(e.target.value)} placeholder="Mode name" className={`mt-1.5 ${inputClass}`} />
                      </label>
                      <label className="block">
                        <span className={fieldLabel}>Internal address</span>
                        <input value={eIp} onChange={(e) => setEIp(e.target.value)} placeholder="10.0.0.5:25565" spellCheck={false} className={`mt-1.5 ${inputClass} font-mono`} />
                      </label>
                    </div>
                    <div className="mt-4 flex justify-end gap-2">
                      <button type="button" onClick={() => setEditingId(null)} className={secondaryButton}>
                        Cancel
                      </button>
                      <button type="button" onClick={() => saveEdit(c.id)} disabled={savingId === c.id} className={`${primaryButton} qs-press`}>
                        {savingId === c.id && <span className="loader-sm" aria-hidden="true" />}
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-white/5">
                        {c.icon ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.icon} alt="" className="h-11 w-11 object-cover" />
                        ) : (
                          <FontAwesomeIcon icon={faLayerGroup} className="text-purple-400" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-white">{c.name}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-white/40">
                          <span>{c.products} product{c.products === 1 ? "" : "s"}</span>
                          {c.internalIp ? (
                            <span className="inline-flex items-center gap-1 font-mono text-white/40">
                              <FontAwesomeIcon icon={faNetworkWired} className="text-[10px]" />
                              {c.internalIp}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-300/80">
                              <FontAwesomeIcon icon={faNetworkWired} className="text-[10px]" />
                              no server address
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button type="button" onClick={() => startEdit(c)} aria-label={`Edit ${c.name}`} title="Edit" className={iconButton}>
                        <FontAwesomeIcon icon={faPen} />
                      </button>
                      <button type="button" onClick={() => remove(c.id, c.name)} aria-label={`Delete ${c.name}`} title="Delete" className={iconDangerButton}>
                        <FontAwesomeIcon icon={faTrash} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
