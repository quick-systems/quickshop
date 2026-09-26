"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import { usePopup } from "@/components/PopUpContext";
import { escapeHtml } from "@/lib/utils";
import { useToast } from "@/components/ToastContext";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faCopy, faTrash, faPen, faCheck, faXmark } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";

export default function Codes() {
    const { data: session, status } = useSession();
    const { id } = useParams();
    const { showPopup } = usePopup();
    const { toast } = useToast();
    const [codes, setCodes] = useState([]);
    const [loadedId, setLoadedId] = useState(null);
    const loading = loadedId !== id;
    const [mounted, setMounted] = useState(false);

    const [code, setCode] = useState("");
    const [discount, setDiscount] = useState("");
    const [limit, setLimit] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const [editingId, setEditingId] = useState(null);
    const [editDiscount, setEditDiscount] = useState("");
    const [editLimit, setEditLimit] = useState("");

    useEffect(() => {
        const timer = setTimeout(() => setMounted(true), 60);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }

        if (status === "authenticated" && session?.user?.email) {
            let active = true;
            fetch(`/api/shops/${id}/codes`)
                .then(res => res.json())
                .then(data => {
                    if (!active) return;
                    setCodes(!data.error && Array.isArray(data.codes) ? data.codes : []);
                    setLoadedId(id);
                })
                .catch(() => { if (active) setLoadedId(id); });
            return () => { active = false; };
        }
    }, [status, session?.user?.email, id]);

    const copyCode = (value) => {
        navigator.clipboard.writeText(value);
        toast("Copied", "Promo code copied to your clipboard.");
    };

    const createCode = async (event) => {
        event.preventDefault();
        if (busy) return;

        setBusy(true);
        setError(null);

        try {
            const res = await fetch(`/api/shops/${id}/codes`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    code,
                    discount: Number(discount),
                    usageLimit: limit ? Number(limit) : undefined,
                }),
            });
            const data = await res.json();

            if (data.error) {
                setError(data.message);
            } else {
                setCodes(prev => [...prev, { id: data.code.id, value: data.code.code, discount: data.code.discountPercent, used_count: 0, usage_limit: limit ? Number(limit) : null }]);
                setCode("");
                setDiscount("");
                setLimit("");
            }
        } catch {
            setError("Could not create the code.");
        }

        setBusy(false);
    };

    const startEdit = (c) => {
        setEditingId(c.id);
        setEditDiscount(String(c.discount));
        setEditLimit(c.usage_limit ? String(c.usage_limit) : "");
    };

    const saveEdit = async (codeId) => {
        setBusy(true);
        try {
            const res = await fetch(`/api/codes/${codeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    discount: Number(editDiscount),
                    usageLimit: editLimit === "" ? null : Number(editLimit),
                }),
            });
            const data = await res.json();
            if (data.error) {
                toast("Couldn't save", data.message, { type: "error" });
            } else {
                setCodes(prev => prev.map(c => c.id === codeId
                    ? { ...c, discount: data.code.discount, usage_limit: data.code.usage_limit }
                    : c));
                setEditingId(null);
                toast("Code updated", "Your changes are live.", { type: "success" });
            }
        } catch {
            toast("Couldn't save", "Please try again.", { type: "error" });
        }
        setBusy(false);
    };

    const deleteCode = (codeId, codeValue) => {
        const doDelete = async () => {
            setBusy(true);
            try {
                await fetch(`/api/codes/${codeId}`, { method: "DELETE" });
                setCodes(prev => prev.filter(c => c.id !== codeId));
            } finally {
                setBusy(false);
            }
        };

        showPopup(
            "Delete this code?",
            `<b>${escapeHtml(codeValue)}</b> will stop working for your players right away. This cannot be undone.`,
            null,
            null,
            doDelete,
            "Delete code",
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
                        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">PROMO CODES</p>
                        <h1 className="mt-3 text-3xl font-black text-white">Discounts for your players</h1>
                    </div>
                    <Link
                        href={`/app/shop/${id}`}
                        className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
                    </Link>
                </div>

                <form onSubmit={createCode} className="mt-8 flex flex-col gap-3 sm:flex-row">
                    <input
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        placeholder="SUMMER20"
                        className={`${inputClass} font-mono sm:flex-1`}
                    />
                    <input
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        placeholder="% off"
                        inputMode="numeric"
                        className={`${inputClass} sm:w-24`}
                    />
                    <input
                        value={limit}
                        onChange={(e) => setLimit(e.target.value)}
                        placeholder="Max uses (optional)"
                        inputMode="numeric"
                        className={`${inputClass} sm:w-44`}
                    />
                    <button
                        type="submit"
                        disabled={busy}
                        className="shrink-0 cursor-pointer rounded-xl bg-purple px-5 py-2.5 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Add
                    </button>
                </form>

                {error && (
                    <p className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                        {error}
                    </p>
                )}

                <div className="mt-6 grid gap-2">
                    {loading && (<><RowSkeleton /><RowSkeleton /><RowSkeleton /></>)}
                    {!loading && codes.length === 0 && (
                        <p className="rounded-xl border border-dashed border-white/10 px-4 py-12 text-center text-sm font-medium text-white/30">
                            You have no promo codes yet.
                        </p>
                    )}
                    {!loading && codes.map(code => (
                        <div
                            key={code.id}
                            className="group flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0d0d0f] p-4 transition-colors duration-200 hover:border-purple-500/40"
                        >
                            <button onClick={() => copyCode(code.value)} className="min-w-0 cursor-pointer text-left">
                                <span className="block truncate font-mono text-sm font-bold text-white">{code.value}</span>
                                <span className="mt-1 block text-xs font-medium text-white/25">
                                    <FontAwesomeIcon icon={faCopy} className="mr-1" />
                                    {code.usage_limit ? `${code.used_count}/${code.usage_limit} used` : "click to copy"}
                                </span>
                            </button>
                            {editingId === code.id ? (
                                <div className="flex shrink-0 items-center gap-2">
                                    <input
                                        value={editDiscount}
                                        onChange={(e) => setEditDiscount(e.target.value)}
                                        inputMode="numeric"
                                        aria-label="Discount percent"
                                        className="h-9 w-16 rounded-lg border border-white/10 bg-white/5 px-2 text-center text-sm font-bold text-white outline-none focus:border-purple-500/40"
                                    />
                                    <input
                                        value={editLimit}
                                        onChange={(e) => setEditLimit(e.target.value)}
                                        inputMode="numeric"
                                        placeholder="∞"
                                        aria-label="Usage limit"
                                        className="h-9 w-16 rounded-lg border border-white/10 bg-white/5 px-2 text-center text-sm font-bold text-white outline-none placeholder:text-white/25 focus:border-purple-500/40"
                                    />
                                    <button
                                        onClick={() => saveEdit(code.id)}
                                        disabled={busy}
                                        aria-label="Save"
                                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-purple-500/40 text-sm text-purple-500 transition-colors duration-200 hover:bg-purple/15 disabled:opacity-50"
                                    >
                                        <FontAwesomeIcon icon={faCheck} />
                                    </button>
                                    <button
                                        onClick={() => setEditingId(null)}
                                        aria-label="Cancel"
                                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:text-white"
                                    >
                                        <FontAwesomeIcon icon={faXmark} />
                                    </button>
                                </div>
                            ) : (
                                <div className="flex shrink-0 items-center gap-2">
                                    <span className="rounded-full border border-purple-500/40 px-3 py-1 text-sm font-bold text-purple-500">
                                        -{code.discount}%
                                    </span>
                                    <button
                                        onClick={() => startEdit(code)}
                                        aria-label="Edit code"
                                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-purple-500/40 hover:text-purple-500"
                                    >
                                        <FontAwesomeIcon icon={faPen} />
                                    </button>
                                    <button
                                        onClick={() => deleteCode(code.id, code.value)}
                                        disabled={busy}
                                        aria-label="Delete code"
                                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-red-500/40 hover:text-red-500 disabled:opacity-50"
                                    >
                                        <FontAwesomeIcon icon={faTrash} />
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
