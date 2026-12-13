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
import { faArrowLeft, faTrash, faLayerGroup, faPen, faNetworkWired, faPlus } from "@fortawesome/free-solid-svg-icons";
import { inputBase, primaryButton, shakeClass } from "@/components/dash/ui";

export default function Categories() {
  const { data: session, status } = useSession();
  const { id } = useParams();
  const { showPopup } = usePopup();
  const { toast } = useToast();

  const [mounted, setMounted] = useState(false);
  const [categories, setCategories] = useState([]);
  const [loadedId, setLoadedId] = useState(null);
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
    const t = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.email) return;
    let active = true;
    fetch(`/api/shops/${id}/categories`)
      .then((r) => r.json())
      .then((d) => {
        if (active) setCategories(!d.error && Array.isArray(d.categories) ? d.categories : []);
      })
      .catch(() => { if (active) setCategories([]); })
      .finally(() => { if (active) setLoadedId(id); });
    return () => { active = false; };
  }, [status, session?.user?.email, id]);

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

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/40";

  return (
    <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
      <div
        className={`mx-auto w-full max-w-3xl transition-[opacity,transform] duration-500 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs tracking-[0.3em] text-purple-500">SERVER MODES</p>
            <h1 className="mt-3 text-3xl font-black text-white">Modes &amp; servers</h1>
          </div>
          <Link
            href={`/app/shop/${id}`}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
          >
            <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
          </Link>
        </div>

        <p className="mt-3 text-sm font-medium text-white/40">
          Running BungeeCord/Waterfall with SkyBlock, BedWars and more? Add a mode per gamemode, give each its logo and the
          <b className="text-white/60"> internal network address</b> of that backend server. Orders route to the matching
          server automatically, and shoppers pick a mode on your store page. Changing a mode&apos;s address later moves
          its waiting orders to the new address.
        </p>

        <form onSubmit={create} className="qs-rise mt-8 rounded-2xl border border-white/10 bg-[#0d0d0f] p-5 sm:p-6" style={{ "--i": 1 }}>
          <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">NEW MODE</p>
          <div className="mt-4">
            <LogoUpload value={icon} onChange={setIcon} kind="modes" shopId={id} onError={(m) => setError(m)} />
          </div>
          <div className={`mt-5 grid gap-3 sm:grid-cols-2 ${error ? shakeClass(attempt) : ""}`}>
            <label className="block">
              <span className="text-xs font-bold text-white/60">Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="SkyBlock"
                className={`mt-1.5 ${inputBase} px-4 py-2.5`}
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-white/60">Internal address</span>
              <input
                value={internalIp}
                onChange={(e) => setInternalIp(e.target.value)}
                placeholder="10.0.0.5:25565"
                spellCheck={false}
                className={`mt-1.5 ${inputBase} px-4 py-2.5 font-mono`}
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
          ) : categories.length === 0 ? (
            <div className="qs-fade rounded-xl border border-dashed border-white/10 px-4 py-12 text-center">
              <span className="qs-pop mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-purple-500">
                <FontAwesomeIcon icon={faLayerGroup} />
              </span>
              <p className="mx-auto mt-4 max-w-sm text-sm font-medium text-white/35">
                No modes yet. One shop with one server? You can skip this - products just show in one list.
              </p>
            </div>
          ) : (
            categories.map((c) => (
              <div key={c.id} className={`${c.fresh ? "qs-pop border-purple-500/50" : "border-white/10"} rounded-xl border bg-[#0d0d0f] p-4 transition-colors duration-200`}>
                {editingId === c.id ? (
                  <div>
                    <LogoUpload value={eIcon} onChange={setEIcon} kind="modes" shopId={id} onError={(m) => toast("Upload failed", m, { type: "error" })} />
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <input value={eName} onChange={(e) => setEName(e.target.value)} placeholder="Mode name" className={inputClass} />
                      <input value={eIp} onChange={(e) => setEIp(e.target.value)} placeholder="Internal address" className={inputClass} />
                    </div>
                    <div className="mt-4 flex justify-end gap-2">
                      <button
                        onClick={() => setEditingId(null)}
                        className="cursor-pointer rounded-xl border border-white/10 px-4 py-2 text-sm font-bold text-white/70 transition-colors duration-200 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => saveEdit(c.id)}
                        disabled={savingId === c.id}
                        className="cursor-pointer rounded-xl bg-purple px-5 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:opacity-50"
                      >
                        {savingId === c.id ? <span className="loader-sm mr-2" /> : null}
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/5">
                        {c.icon ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.icon} alt="" className="h-11 w-11 object-cover" />
                        ) : (
                          <FontAwesomeIcon icon={faLayerGroup} className="text-purple-500" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-white">{c.name}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-white/30">
                          <span>{c.products} product{c.products === 1 ? "" : "s"}</span>
                          {c.internalIp ? (
                            <span className="inline-flex items-center gap-1 font-mono text-white/40">
                              <FontAwesomeIcon icon={faNetworkWired} className="text-[10px]" />
                              {c.internalIp}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-500/70">
                              <FontAwesomeIcon icon={faNetworkWired} className="text-[10px]" />
                              no server address
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => startEdit(c)}
                        aria-label="Edit mode"
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                      >
                        <FontAwesomeIcon icon={faPen} />
                      </button>
                      <button
                        onClick={() => remove(c.id, c.name)}
                        aria-label="Delete mode"
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-red-500/40 hover:text-red-500"
                      >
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
    </div>
  );
}
