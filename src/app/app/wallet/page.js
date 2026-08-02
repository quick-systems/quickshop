"use client";

import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePopup } from "@/components/PopUpContext";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowUpRightFromSquare, faCheck, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { faStripe } from "@fortawesome/free-brands-svg-icons";

export default function Wallet() {
    const { data: session, status } = useSession();
    const { showPopup } = usePopup();

    const [earned, setEarned] = useState(0);
    const [productsSold, setProductsSold] = useState(0);
    const [loadingStats, setLoadingStats] = useState(true);

    const [stripeStatus, setStripeStatus] = useState(null);
    const [loadingStripe, setLoadingStripe] = useState(true);
    const [busy, setBusy] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setMounted(true), 60);
        return () => clearTimeout(timer);
    }, []);

    const loadStripeStatus = useCallback(async () => {
        setLoadingStripe(true);
        try {
            const res = await fetch("/api/stripe/status");
            const data = await res.json();
            setStripeStatus(data);
        } catch {
            setStripeStatus({ configured: false, connected: false });
        }
        setLoadingStripe(false);
    }, []);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: "/app/wallet" });
            return;
        }
        if (status !== "authenticated" || !session?.user?.email) return;

        loadStripeStatus();

        fetch("/api/account/stats")
            .then(res => res.json())
            .then(data => {
                if (!data.error && data.stats) {
                    setEarned(Number(data.stats.earned || 0));
                    setProductsSold(data.stats.products_sold || 0);
                }
                setLoadingStats(false);
            })
            .catch(() => setLoadingStats(false));
    }, [status, session?.user?.email, loadStripeStatus]);

    // Re-check when the user comes back from the Stripe tab, so the status
    // updates without a manual refresh.
    useEffect(() => {
        if (status !== "authenticated") return;

        const onFocus = () => loadStripeStatus();
        window.addEventListener("focus", onFocus);
        document.addEventListener("visibilitychange", onFocus);
        return () => {
            window.removeEventListener("focus", onFocus);
            document.removeEventListener("visibilitychange", onFocus);
        };
    }, [status, loadStripeStatus]);

    // Returning from onboarding lands on ?stripe=return. Stripe can be a beat
    // behind, so poll a few times before giving up.
    useEffect(() => {
        if (status !== "authenticated") return;
        const params = new URLSearchParams(window.location.search);
        if (params.get("stripe") !== "return") return;

        let tries = 0;
        const id = setInterval(() => {
            tries += 1;
            loadStripeStatus();
            if (tries >= 5) clearInterval(id);
        }, 1500);
        return () => clearInterval(id);
    }, [status, loadStripeStatus]);

    const openStripe = async (endpoint, failureTitle) => {
        if (busy) return;
        setBusy(true);
        try {
            const res = await fetch(endpoint, { method: "POST" });
            const data = await res.json();

            if (data.url) {
                window.location.href = data.url;
                return;
            }
            showPopup(failureTitle, data.error || "Something went wrong. Please try again.");
        } catch {
            showPopup(failureTitle, "Something went wrong. Please try again.");
        }
        setBusy(false);
    };

    if (status === "loading") {
        return (
            <div className="flex h-screen items-center justify-center md:pl-72">
                <div className="loader"></div>
            </div>
        );
    }

    const connected = stripeStatus?.connected;
    const ready = stripeStatus?.ready;
    const pendingReview = stripeStatus?.pendingReview;
    const feePercent = stripeStatus?.feePercent ?? 5;

    return (
        <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
            <div
                className={`mx-auto w-full max-w-3xl transition-[opacity,transform] duration-500 ${
                    mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
            >
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">PAYMENTS</p>
                        <h1 className="mt-3 text-3xl font-black text-white">Get paid</h1>
                    </div>
                    <Link
                        href="/app"
                        className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
                    </Link>
                </div>

                <div className="mt-8 flex flex-col gap-4">
                    <div
                        className={`rounded-2xl border bg-[#0d0d0f] p-8 ${
                            ready ? "border-purple-500/40" : "border-white/10"
                        }`}
                    >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                                <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">STRIPE ACCOUNT</p>
                                <h2 className="mt-3 flex items-center gap-3 text-xl font-bold text-white">
                                    <FontAwesomeIcon icon={faStripe} className="text-3xl" />
                                    {loadingStripe
                                        ? "Checking..."
                                        : ready
                                        ? "Connected"
                                        : pendingReview
                                        ? "In review"
                                        : connected
                                        ? "Setup unfinished"
                                        : "Not connected"}
                                </h2>
                            </div>

                            {!loadingStripe && stripeStatus?.configured !== false && (
                                <div
                                    className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${
                                        ready || pendingReview
                                            ? "border-purple-500/40 text-purple-500"
                                            : "border-white/10 text-white/40"
                                    }`}
                                >
                                    <FontAwesomeIcon icon={ready ? faCheck : faTriangleExclamation} />
                                    {ready ? "Ready to sell" : pendingReview ? "Reviewing" : "Action needed"}
                                </div>
                            )}
                        </div>

                        {loadingStripe ? (
                            <div className="mt-6">
                                <div className="skeleton h-4 w-3/4 rounded" />
                                <div className="skeleton mt-3 h-4 w-1/2 rounded" />
                                <div className="mt-8 flex gap-3">
                                    <div className="skeleton h-11 w-40 rounded-xl" />
                                    <div className="skeleton h-11 w-36 rounded-xl" />
                                </div>
                            </div>
                        ) : stripeStatus?.configured === false ? (
                            <p className="mt-6 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/50">
                                Payments are not configured on this instance yet.
                            </p>
                        ) : (
                            <>
                                <p className="mt-6 text-sm font-medium text-white/50">
                                    {ready
                                        ? "Payments from your shops go straight to your own Stripe account, and Stripe pays out to your bank on its normal schedule."
                                        : pendingReview
                                        ? "Your details are in and Stripe is reviewing them. This usually clears within a day, with nothing more for you to do. Test-mode accounts can stay here until switched to live."
                                        : connected
                                        ? "Stripe still needs a few details before it can accept payments or pay you out."
                                        : "Connect a Stripe account to start selling. You keep your own account and your own money, and quickshop never sees your card details or API keys."}
                                </p>

                                {connected && !ready && !pendingReview && stripeStatus?.requirementsCount > 0 && (
                                    <p className="mt-3 text-xs font-medium text-white/30">
                                        {stripeStatus.requirementsCount} item
                                        {stripeStatus.requirementsCount === 1 ? "" : "s"} still required by Stripe.
                                    </p>
                                )}

                                <div className="mt-8 flex flex-wrap gap-3">
                                    {!ready && !pendingReview && (
                                        <button
                                            onClick={() => openStripe("/api/stripe/connect", "Couldn't open Stripe")}
                                            disabled={busy}
                                            className="cursor-pointer rounded-xl bg-purple px-6 py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {busy && <span className="loader-sm mr-2" />}
                                            {connected ? "Finish Stripe setup" : "Connect Stripe"}
                                        </button>
                                    )}

                                    {connected && (
                                        <button
                                            onClick={() => openStripe("/api/stripe/dashboard", "Couldn't open your dashboard")}
                                            disabled={busy}
                                            className="cursor-pointer rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="mr-2 text-xs" />
                                            Stripe dashboard
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">EARNED</p>
                            <p className="mt-4 text-2xl font-black text-white">
                                {loadingStats ? "-" : `$${earned.toFixed(2)}`}
                            </p>
                            <p className="mt-3 text-xs font-medium text-white/30">Across all your shops</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">PRODUCTS SOLD</p>
                            <p className="mt-4 text-2xl font-black text-white">{loadingStats ? "-" : productsSold}</p>
                            <p className="mt-3 text-xs font-medium text-white/30">All time</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">PLATFORM FEE</p>
                            <p className="mt-4 text-2xl font-black text-white">{feePercent}%</p>
                            <p className="mt-3 text-xs font-medium text-white/30">Per sale, plus Stripe's fees</p>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                        <h2 className="text-lg font-bold text-white">How your money moves</h2>
                        <ol className="mt-6 flex flex-col gap-4">
                            <li className="flex gap-4">
                                <span className="mt-0.5 font-mono text-xs text-purple-500">01</span>
                                <p className="text-sm font-medium text-white/50">
                                    A player pays in your shop. The payment is created directly on your Stripe account.
                                </p>
                            </li>
                            <li className="flex gap-4">
                                <span className="mt-0.5 font-mono text-xs text-purple-500">02</span>
                                <p className="text-sm font-medium text-white/50">
                                    Stripe takes its processing fee and quickshop takes {feePercent}%. The rest stays in your balance.
                                </p>
                            </li>
                            <li className="flex gap-4">
                                <span className="mt-0.5 font-mono text-xs text-purple-500">03</span>
                                <p className="text-sm font-medium text-white/50">
                                    Stripe pays your balance out to your bank account automatically. No payout requests, no waiting on us.
                                </p>
                            </li>
                        </ol>
                    </div>
                </div>
            </div>
        </div>
    );
}
