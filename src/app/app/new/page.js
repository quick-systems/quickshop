"use client";

import { signIn, useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faGem } from "@fortawesome/free-solid-svg-icons";
import { legalFetch } from "@/lib/legal-client";
import { CURRENCIES } from "@/lib/currencies";
import { cleanShopName, MAX_SHOP_NAME, MAX_SHOPS_BASIC } from "@/lib/shop-settings";
import { Skeleton } from "@/components/Skeleton";
import { ErrorState, FieldError, PageHeader, Panel, RedirectingNotice, focusRing, inputBase, pageClass, primaryButton } from "@/components/dash/ui";

export default function NewShop() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const nameId = useId();

    const [shopName, setShopName] = useState("");
    const [currency, setCurrency] = useState("PLN");
    const [limits, setLimits] = useState(null);
    const [limitsFailed, setLimitsFailed] = useState(false);
    const [nameError, setNameError] = useState(null);
    const [formError, setFormError] = useState(null);
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    const loadLimits = useCallback(() => {
        setLimitsFailed(false);
        return fetch("/api/account/stats", { cache: "no-store" })
            .then((res) => res.json())
            .then((data) => {
                if (data.error || !data.stats) throw new Error("stats");
                setLimits({ shops: data.stats.shops ?? 0, max: data.account_type === "basic" ? MAX_SHOPS_BASIC : null });
            })
            .catch(() => setLimitsFailed(true));
    }, []);

    useEffect(() => {
        if (status !== "authenticated" || !session?.user?.email) return;
        const timer = setTimeout(loadLimits, 0);
        return () => clearTimeout(timer);
    }, [status, session?.user?.email, loadLimits]);

    useEffect(() => {
        if (!shopName.trim() || creating) return;
        const onBeforeUnload = (event) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", onBeforeUnload);
        return () => window.removeEventListener("beforeunload", onBeforeUnload);
    }, [shopName, creating]);

    const atLimit = Boolean(limits?.max) && limits.shops >= limits.max;

    const submitCreate = async (event) => {
        event.preventDefault();
        if (creating || atLimit) return;
        const cleaned = cleanShopName(shopName);
        if (cleaned.error) {
            setNameError(cleaned.error);
            return;
        }
        setNameError(null);
        setFormError(null);
        setCreating(true);
        try {
            const res = await legalFetch("/api/shops", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: cleaned.name, game: "mc", currency }),
            });
            const data = await res.json();
            if (data?.shop_id) {
                router.replace(`/app/shop/${encodeURIComponent(data.shop_id)}`);
                return;
            }
            setFormError(res.status === 409 && data?.code === "legal_acceptance_required"
                ? "Accept the seller terms to create a shop."
                : data?.message || "The shop could not be created. Please try again.");
        } catch {
            setFormError("The shop could not be created. Check your connection and try again.");
        }
        setCreating(false);
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-2xl">
                <PageHeader
                    back={{ href: "/app", label: "Shops" }}
                    eyebrow="NEW SHOP"
                    title="Create a new shop"
                    description={
                        limits ? (
                            limits.max ? `You are using ${limits.shops} of ${limits.max} shops on the Basic plan.` : "Your Pro plan has no shop limit."
                        ) : limitsFailed ? null : (
                            <Skeleton className="h-3.5 w-56" />
                        )
                    }
                />

                {limitsFailed && (
                    <div className="mt-8">
                        <ErrorState title="Your shop limit could not be checked" text="You can still fill in the form. Try again to see how many shops you have left." onRetry={loadLimits} />
                    </div>
                )}

                {atLimit ? (
                    <div className="qs-rise mt-8 rounded-2xl border border-purple-500/30 bg-[#0d0d0f] p-6 sm:p-8" role="status">
                        <p className="flex items-center gap-2 text-lg font-bold text-white">
                            <FontAwesomeIcon icon={faGem} className="text-sm text-purple-400" aria-hidden="true" />
                            Shop limit reached
                        </p>
                        <p className="mt-2 text-sm font-medium text-white/50">
                            The Basic plan includes {limits.max} shops. Delete a shop you no longer need, or upgrade to Pro for unlimited shops.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-2">
                            <Link href="/app/account/change-plan" className={primaryButton}>
                                See Pro
                                <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                            </Link>
                            <Link href="/app" className={`inline-flex items-center rounded-xl px-4 py-2 text-sm font-bold text-white/60 hover:text-white ${focusRing}`}>
                                Back to shops
                            </Link>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={submitCreate} noValidate className="mt-8 flex flex-col gap-4">
                        <Panel className="qs-rise">
                            <div className="flex items-baseline justify-between gap-3">
                                <label htmlFor={nameId} className="font-mono text-[10px] tracking-[0.3em] text-white/35">
                                    SHOP NAME
                                </label>
                                <span className="font-mono text-[11px] tabular-nums text-white/25" aria-hidden="true">
                                    {shopName.length}/{MAX_SHOP_NAME}
                                </span>
                            </div>
                            <input
                                id={nameId}
                                className={`mt-4 ${inputBase} py-3 ${nameError ? "border-red-500/50" : ""}`}
                                placeholder="My Minecraft shop"
                                value={shopName}
                                maxLength={MAX_SHOP_NAME}
                                autoComplete="off"
                                aria-invalid={Boolean(nameError)}
                                aria-describedby={nameError ? `${nameId}-error` : undefined}
                                onChange={(event) => {
                                    setShopName(event.target.value);
                                    if (nameError) setNameError(null);
                                }}
                            />
                            <FieldError id={`${nameId}-error`}>{nameError}</FieldError>
                            <p className="mt-2 text-xs font-medium text-white/35">Players see it in your store header. You can change it later.</p>
                        </Panel>

                        <Panel className="qs-rise flex items-center gap-4" style={{ "--i": 1 }}>
                            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                                <Image src="/icons/mc.png" width={32} height={32} alt="" />
                            </span>
                            <div>
                                <p className="font-mono text-[10px] tracking-[0.3em] text-white/35">GAME</p>
                                <p className="mt-1 font-bold text-white">Minecraft</p>
                                <p className="mt-1 text-xs font-medium text-white/35">More games coming later.</p>
                            </div>
                        </Panel>

                        <Panel className="qs-rise" style={{ "--i": 2 }}>
                            <p id={`${nameId}-currency`} className="font-mono text-[10px] tracking-[0.3em] text-white/35">CURRENCY</p>
                            <div role="radiogroup" aria-labelledby={`${nameId}-currency`} className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
                                {CURRENCIES.map((option) => {
                                    const active = currency === option.code;
                                    return (
                                        <button
                                            key={option.code}
                                            type="button"
                                            role="radio"
                                            aria-checked={active}
                                            title={option.label}
                                            onClick={() => setCurrency(option.code)}
                                            className={`flex h-11 cursor-pointer items-center justify-center rounded-xl border text-sm font-bold transition-colors duration-200 ${focusRing} ${
                                                active ? "border-purple-500/60 bg-purple/15 text-white" : "border-white/10 bg-white/5 text-white/60 hover:border-purple-500/30 hover:text-white"
                                            }`}
                                        >
                                            {option.code}
                                        </button>
                                    );
                                })}
                            </div>
                            <p className="mt-3 text-xs font-medium text-white/35">
                                Prices are shown in {CURRENCIES.find((option) => option.code === currency)?.label ?? currency}. Changing it later converts every product price.
                            </p>
                        </Panel>

                        {formError && (
                            <p role="alert" className="qs-fade rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                                {formError}
                            </p>
                        )}

                        <button type="submit" disabled={creating} className={`${primaryButton} w-full py-3 sm:w-auto sm:self-start sm:px-8`}>
                            {creating && <span className="loader-sm" aria-hidden="true" />}
                            {creating ? "Creating your shop" : "Create shop"}
                        </button>
                    </form>
                )}
            </div>
        </main>
    );
}
