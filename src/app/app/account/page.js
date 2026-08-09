"use client";

import { faCircleQuestion, faGem, faCopy, faPlus, faTrash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { signIn, useSession } from "next-auth/react";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePopup } from "@/components/PopUpContext";
import { useToast } from "@/components/ToastContext";
import { generateRandomToken } from "@/lib/utils";
import { pluginConnection, timeAgo } from "@/lib/plugin-status";

export default function Account() {
    const { data: session, status } = useSession();
    const [elapsedTime, setElapsedTime] = useState(0);
    const { showPopup } = usePopup();
    const { toast } = useToast();

    useEffect(() => {
        if (status === "authenticated") return;
        if (status === "loading") return;

        const interval = setInterval(() => {
            setElapsedTime((prev) => {
                if (prev >= 1000) {
                    signIn("discord", { callbackUrl: window.location.href });
                    clearInterval(interval);
                }
                return prev + 500;
            });
        }, 500);

        return () => clearInterval(interval);
    }, [status]);

    const [stats, setStats] = useState([]);
    const [accountType, setAccountType] = useState("");
    const [userId, setUserId] = useState("");
    const [credentials, setCredentials] = useState([]);
    const [loadingCredentials, setLoadingCredentials] = useState(true);
    const [requesting, setRequesting] = useState(false);
    const [planNotice, setPlanNotice] = useState(null);

    const connection = pluginConnection(credentials);

    const fetchUserData = () => {
        if(status !== "authenticated" || !session?.user?.email) return;

        const email = session.user.email;

        fetch("/api/account/stats")
            .then(res => res.json())
            .then(data => {
                if (!data.error && data.account_type && data.user_id && data.stats) {
                    setStats(data.stats);
                    setAccountType(data.account_type);
                    setUserId(data.user_id);
                } else {
                    window.location.href = "/app";
                }
            })
            .catch(() => window.location.href = "/app");

        fetch("/api/credentials")
            .then(res => res.json())
            .then(data => {
                if(!data.error && data.credentials && Array.isArray(data.credentials)) {
                    setCredentials(data.credentials);
                }
                setLoadingCredentials(false);
            })
            .catch(() => setLoadingCredentials(false));

        fetch("/api/subscription/status")
            .then(res => res.json())
            .then(data => {
                if (!data.error && data.cancelAt) {
                    setPlanNotice(`Your Pro plan is set to cancel - it stays active until ${new Date(data.cancelAt).toLocaleDateString()}.`);
                }
            })
            .catch(() => {});
    };

    useEffect(() => {
        if(status === "authenticated") fetchUserData();
    }, [status, session?.user?.email]);

    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setMounted(true), 60);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        const url = new URL(window.location.href);
        if (url.searchParams.get("pro") === "1") {
            toast("Welcome to Pro", "Your subscription is active - no more platform fees.", { type: "success" });
            // Drop only our own marker: Stripe now returns to whichever page
            // opened the flow, and that page's own query has to survive.
            url.searchParams.delete("pro");
            window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
        }
    }, [toast]);

    const addCredential = () => {
        if(!session?.user?.email) return;
        const value = generateRandomToken(64);

        fetch("/api/credentials", { method: "POST" })
            .then(res => res.json())
            .then(data => {
                if(!data.error) {
                    const newCredential = { id: data.credential_id, value };
                    setCredentials(prev => [...prev, newCredential]);
                    toast("Credential added", "Click it to copy the value.", { type: "success" });
                } else {
                    showPopup('Error', 'Couldn\'t add credential');
                }
            })
            .catch(() => showPopup('Error', 'Couldn\'t add credential'));
    };

    const deleteCredential = (id) => {
        const doDelete = () => {
            fetch(`/api/credentials/${encodeURIComponent(id)}`, { method: "DELETE" })
                .then(res => res.json())
                .then(data => {
                    if(!data.error) {
                        setCredentials(prev => prev.filter(c => c.id !== id));
                        toast("Credential deleted", "That credential can no longer be used.");
                    } else {
                        toast("Couldn't delete credential", "", { type: "error" });
                    }
                })
                .catch(() => toast("Couldn't delete credential", "", { type: "error" }));
        };

        // Explicit choice: the buttons say exactly what each does.
        showPopup(
            "Delete this credential?",
            "Any server still using it will stop working. This cannot be undone.",
            null,
            null,
            doDelete,
            "Delete credential",
            "Keep it",
            true
        );
    };

    const requestData = async () => {
        if (requesting) return;
        setRequesting(true);
        try {
            const res = await fetch("/api/account/export", { method: "POST" });
            const data = await res.json();
            if (data.error) {
                toast("Couldn't send export", data.message || "Please try again.", { type: "error" });
            } else {
                toast("Check your inbox", "Your data export is on its way.", { type: "success" });
            }
        } catch {
            toast("Couldn't send export", "Please try again.", { type: "error" });
        }
        setRequesting(false);
    };

    const showDelPopup = () => {
        showPopup(
            'Delete your account?',
            'This deletes both your <b>quickpay</b> and <b>quickshop</b> accounts, with every shop, product and order. This <b>cannot</b> be undone.',
            null,
            null,
            () => { window.location.href = '/app/account/delete'; },
            'Delete account',
            'Keep my account',
            true
        );
    };

    const isPro = accountType === "premium";

    return (
        <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
            <div
                className={`mx-auto flex w-full max-w-4xl flex-col gap-4 transition-[opacity,transform] duration-500 ${
                    mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
            >
                <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                    <div className="flex items-start justify-between gap-6">
                        <div>
                            <p className="font-mono text-xs tracking-[0.3em] text-purple-500">ACCOUNT</p>
                            <h1 className="mt-3 text-3xl font-black text-white">
                                {session?.user?.name || "Your account"}
                            </h1>
                            <p className="mt-2 font-mono text-sm text-white/40">Ref. {userId || "-"}</p>
                        </div>
                        {session?.user?.image && (
                            <Image
                                src={session.user.image}
                                className="rounded-full border border-white/10"
                                alt="your avatar"
                                width={72}
                                height={72}
                            />
                        )}
                    </div>

                    <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-white/5 pt-6">
                        <div
                            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-bold ${
                                isPro
                                    ? "border-purple-500/40 text-purple-500"
                                    : "border-white/10 text-white/40"
                            }`}
                        >
                            <FontAwesomeIcon icon={faGem} className="text-xs" />
                            {isPro ? "Pro" : "Basic"}
                        </div>
                        <Link
                            href="/app/account/change-plan"
                            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                        >
                            {isPro ? "Cancel plan" : "Upgrade to Pro"}
                        </Link>
                    </div>

                    {planNotice && (
                        <p className="mt-4 rounded-xl border border-purple-500/30 bg-purple/10 px-4 py-3 text-sm font-medium text-purple-300">
                            {planNotice}
                        </p>
                    )}
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="text-xl font-bold text-white">Credentials</h2>
                            <p className="mt-1 text-sm font-medium text-white/40">
                                Use these keys to connect your server with quickshop.
                            </p>
                        </div>
                        {!loadingCredentials && (
                            <p
                                className={`order-last w-full text-sm font-medium ${
                                    connection.state === "connected"
                                        ? "text-green-400"
                                        : connection.state === "stale"
                                        ? "text-amber-400"
                                        : "text-white/40"
                                }`}
                            >
                                <span
                                    className={`mr-2 inline-block h-2 w-2 rounded-full align-middle ${
                                        connection.state === "connected"
                                            ? "bg-green-500"
                                            : connection.state === "stale"
                                            ? "bg-amber-500"
                                            : "bg-white/25"
                                    }`}
                                />
                                {connection.title}
                                <span className="ml-2 text-white/30">{connection.detail}</span>
                            </p>
                        )}
                        <button
                            onClick={addCredential}
                            className="cursor-pointer rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
                        >
                            <FontAwesomeIcon icon={faPlus} className="mr-2 text-xs" /> Add new
                        </button>
                    </div>

                    <div className="mt-6 grid max-h-96 gap-2 overflow-y-auto">
                        {loadingCredentials && (
                            <>
                                <div className="skeleton h-16 w-full rounded-xl" />
                                <div className="skeleton h-16 w-full rounded-xl" />
                            </>
                        )}
                        {!loadingCredentials && credentials.length === 0 && (
                            <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm font-medium text-white/30">
                                You have no credentials yet.
                            </p>
                        )}
                        {credentials.map((credential) => {
                            const visiblePart = credential.value.slice(0, 10);
                            const hiddenPart = "•".repeat(Math.max(0, credential.value.length - 10));

                            const copyValue = () => {
                                navigator.clipboard.writeText(credential.value);
                                toast("Copied", "Credential copied to your clipboard.");
                            };

                            return (
                                <div
                                    key={credential.id}
                                    className="group flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 p-4 transition-colors duration-200 hover:border-purple-500/40"
                                >
                                    <button
                                        onClick={copyValue}
                                        className="flex min-w-0 cursor-pointer flex-col items-start text-left"
                                    >
                                        <span className="max-w-full truncate font-mono text-sm text-white">
                                            <span className="group-hover:hidden">{visiblePart}{hiddenPart}</span>
                                            <span className="hidden group-hover:inline">{credential.value}</span>
                                        </span>
                                        <span className="mt-1 font-mono text-xs text-white/30">
                                            {credential.id}
                                            <span className="ml-2 text-white/20 transition-colors duration-200 group-hover:text-purple-500">
                                                <FontAwesomeIcon icon={faCopy} className="mr-1" />click to copy
                                            </span>
                                        </span>
                                        {/* Whether this key has ever authenticated. A seller who has
                                            just pasted it into a config file has no other way to tell. */}
                                        <span className="mt-1 text-xs font-medium">
                                            {credential.lastUsedAt ? (
                                                <span className="text-white/40">
                                                    Last used {timeAgo(credential.lastUsedAt)}
                                                </span>
                                            ) : (
                                                <span className="text-amber-400/80">Never used</span>
                                            )}
                                        </span>
                                    </button>
                                    <button
                                        onClick={() => deleteCredential(credential.id)}
                                        aria-label="Delete credential"
                                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-red-500/40 hover:text-red-500"
                                    >
                                        <FontAwesomeIcon icon={faTrash} />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    <div className="flex flex-col rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                            Request your data
                            <span className="group relative inline-flex">
                                <FontAwesomeIcon
                                    icon={faCircleQuestion}
                                    className="text-sm text-white/30 transition-colors duration-200 group-hover:text-white/70"
                                />
                                <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-60 -translate-x-1/2 translate-y-1 rounded-lg border border-white/10 bg-[#141416] px-3 py-2 text-left text-xs font-medium leading-relaxed text-white/70 opacity-0 shadow-xl transition-colors duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                                    We prepare a file with everything quickshop stores about you: your account, shops, products and orders.
                                </span>
                            </span>
                        </h2>
                        <p className="mt-2 text-sm font-medium text-white/40">
                            Export everything quickshop stores about your account.
                        </p>
                        <div className="mt-auto pt-8">
                            <button
                                onClick={requestData}
                                disabled={requesting}
                                className="w-full cursor-pointer rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {requesting ? "Sending..." : "Email me my data"}
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-col rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                        <h2 className="text-lg font-bold text-white">Delete account</h2>
                        <p className="mt-2 text-sm font-medium text-white/40">
                            Removes your quickpay and quickshop accounts permanently.
                        </p>
                        <div className="mt-auto pt-8">
                            <button
                                onClick={showDelPopup}
                                className="w-full cursor-pointer rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-bold text-red-400 transition-colors duration-200 hover:border-red-500/60 hover:text-red-300"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
