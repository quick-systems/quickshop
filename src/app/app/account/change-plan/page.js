'use client';

import { useSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePopup } from "@/components/PopUpContext";
import Spotlight from "@/components/Spotlight";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faCheck, faXmark, faGem } from "@fortawesome/free-solid-svg-icons";

const PLANS = [
    {
        key: "basic",
        name: "Basic",
        price: "$0",
        period: "forever",
        features: [
            { label: "No platform fees", on: false },
            { label: "Unlimited items", on: true },
            { label: "Fast & secure checkout", on: true },
            { label: "Up to 10 stores", on: true },
            { label: "Exclusive shop themes", on: false },
            { label: "Advanced sales analytics", on: false },
            { label: "Early access to new features", on: false },
            { label: "24/7 customer support", on: false },
        ],
    },
    {
        key: "premium",
        name: "Pro",
        price: "$4.99",
        period: "per month",
        features: [
            { label: "No platform fees", on: true },
            { label: "Unlimited items", on: true },
            { label: "Fast & secure checkout", on: true },
            { label: "Unlimited stores", on: true },
            { label: "Exclusive shop themes", on: true },
            { label: "Advanced sales analytics", on: true },
            { label: "Early access to new features", on: true },
            { label: "24/7 customer support", on: true },
        ],
    },
];

export default function ChangePlan() {
    const { data: session, status } = useSession();
    const [elapsedTime, setElapsedTime] = useState(0);
    const router = useRouter();
    const { showPopup } = usePopup();
    const [accountType, setAccountType] = useState("");
    const [loading, setLoading] = useState(true);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        if(status === "authenticated" || status === "loading") return;

        const interval = setInterval(() => {
            setElapsedTime((prev) => {
                if(prev >= 1000) {
                    signIn("discord", { callbackUrl: window.location.href });
                    clearInterval(interval);
                }
                return prev + 500;
            });
        }, 500);

        return () => clearInterval(interval);
    }, [status]);

    useEffect(() => {
        if(status !== "authenticated" || !session?.user?.email) return;

        fetch("/api/account/stats")
            .then(res => res.json())
            .then(data => {
                if(!data.error && data.account_type) {
                    setAccountType(data.account_type);
                } else {
                    router.replace("/app");
                }
            })
            .catch(() => router.replace("/app"))
            .finally(() => setLoading(false));
    }, [status, session, router]);

    useEffect(() => {
        if (!loading) {
            const timer = setTimeout(() => setMounted(true), 60);
            return () => clearTimeout(timer);
        }
    }, [loading]);

    // Checkout returns to whichever page started it, so this page has to greet
    // a new Pro seller too rather than leaving the upgrade unacknowledged.
    useEffect(() => {
        const url = new URL(window.location.href);
        if (url.searchParams.get("pro") !== "1") return;

        showPopup("Welcome to Pro", "Your subscription is active - no more platform fees.");
        url.searchParams.delete("pro");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }, [showPopup]);

    const isPro = accountType === "premium";

    const [busy, setBusy] = useState(false);

    const goStripe = async (endpoint, failTitle) => {
        if (busy) return;
        setBusy(true);
        try {
            // Where to come back to. The server only trusts it as a same-origin path.
            const returnTo = `${window.location.pathname}${window.location.search}`;
            const res = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ return_to: returnTo }),
            });
            const data = await res.json();
            if (data.url) {
                window.location.href = data.url;
                return;
            }
            showPopup(failTitle, data.message || "Please try again.");
        } catch {
            showPopup(failTitle, "Please try again.");
        }
        setBusy(false);
    };

    const handlePlanAction = (planKey) => {
        if (planKey === accountType) return;
        if (planKey === "premium") {
            goStripe("/api/subscription/checkout", "Couldn't start checkout");
        } else {
            // Switching to Basic = manage/cancel the subscription in Stripe.
            goStripe("/api/subscription/portal", "Couldn't open billing");
        }
    };

    if(loading || status === "loading") {
        return (
            <div className="flex h-screen flex-col items-center justify-center gap-4 md:pl-72">
                <div className="loader"></div>
                <p className="text-sm font-medium text-white/40">Checking your account...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
            <div
                className={`mx-auto w-full max-w-4xl transition-[opacity,transform] duration-500 ${
                    mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
            >
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">PLAN</p>
                        <h1 className="mt-3 text-3xl font-black text-white">
                            You are on {isPro ? "Pro" : "Basic"}
                        </h1>
                    </div>
                    <Link
                        href="/app/account"
                        className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
                    </Link>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {PLANS.map((plan) => {
                        const current = plan.key === accountType;

                        return (
                            <Spotlight
                                key={plan.key}
                                className={`flex flex-col rounded-2xl border p-8 transition-colors duration-200 ${
                                    plan.key === "premium"
                                        ? "border-purple-500/40 bg-[#0d0d0f]"
                                        : "border-white/10 bg-[#0d0d0f]"
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                                        {plan.key === "premium" && (
                                            <FontAwesomeIcon icon={faGem} className="text-sm text-purple-500" />
                                        )}
                                        {plan.name}
                                    </h2>
                                    {current && (
                                        <div className="rounded-full border border-white/10 px-3 py-1 text-xs font-bold text-white/40">
                                            Current plan
                                        </div>
                                    )}
                                </div>

                                <div className="mt-6 flex items-baseline gap-2">
                                    <div className="text-4xl font-black text-white">{plan.price}</div>
                                    <div className="text-sm font-medium text-white/40">{plan.period}</div>
                                </div>

                                <ul className="mt-8 flex flex-col gap-3">
                                    {plan.features.map((f) => (
                                        <li
                                            key={f.label}
                                            className={`flex items-center gap-3 text-sm font-medium ${
                                                f.on ? "text-white/80" : "text-white/25"
                                            }`}
                                        >
                                            <FontAwesomeIcon
                                                icon={f.on ? faCheck : faXmark}
                                                className={`text-xs ${f.on ? "text-purple-500" : "text-white/25"}`}
                                            />
                                            {f.label}
                                        </li>
                                    ))}
                                </ul>

                                <div className="mt-auto pt-10">
                                    <button
                                        onClick={() => handlePlanAction(plan.key)}
                                        disabled={current || busy}
                                        className={`w-full rounded-xl px-4 py-3 text-sm font-bold transition-colors duration-200 disabled:opacity-60 ${
                                            current
                                                ? "cursor-not-allowed border border-white/10 bg-white/5 text-white/30"
                                                : plan.key === "premium"
                                                ? "cursor-pointer bg-purple text-white hover:bg-purple-500"
                                                : "cursor-pointer border border-white/10 bg-white/5 text-white/80 hover:border-white/25 hover:text-white"
                                        }`}
                                    >
                                        {busy && !current && <span className="loader-sm mr-2" />}
                                        {current
                                            ? "Your current plan"
                                            : plan.key === "premium"
                                            ? "Upgrade to Pro"
                                            : "Switch to Basic"}
                                    </button>
                                </div>
                            </Spotlight>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
