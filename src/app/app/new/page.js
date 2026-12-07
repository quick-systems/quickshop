"use client";

import { signIn, useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowRight, faCheck, faGem } from "@fortawesome/free-solid-svg-icons";
import { legalFetch } from "@/lib/legal-client";
import { CURRENCIES, formatMoney } from "@/lib/currencies";
import { LOCALES, isLocale, localeInfo } from "@/lib/locales";
import { storefrontText } from "@/lib/storefront-i18n";
import { cleanShopName, MAX_SHOP_NAME, MAX_SHOPS_BASIC } from "@/lib/shop-settings";
import { Skeleton } from "@/components/Skeleton";
import { ErrorState, FieldError, PageHeader, Panel, RedirectingNotice, focusRing, inputBase, pageClass, primaryButton, secondaryButton } from "@/components/dash/ui";

const STEPS = [
    { id: "name", label: "Name" },
    { id: "game", label: "Game" },
    { id: "currency", label: "Currency" },
    { id: "language", label: "Language" },
    { id: "review", label: "Review" },
];

const CURRENCY_LANGUAGE = { PLN: "pl", CZK: "cs", BRL: "pt", CHF: "de", SEK: "sv", NOK: "nb", DKK: "da", JPY: "ja" };
const SAMPLE_PRICE = { JPY: 1500 };

function browserLocale() {
    if (typeof navigator === "undefined") return "en";
    for (const tag of navigator.languages ?? [navigator.language]) {
        const code = String(tag ?? "").slice(0, 2).toLowerCase();
        if (isLocale(code)) return code;
    }
    return "en";
}

function StorePreview({ name, currency, locale }) {
    const t = (key, vars) => storefrontText(locale, key, vars);
    const base = SAMPLE_PRICE[currency] ?? 9.99;
    const price = formatMoney(base, currency);
    return (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-[#14101c] to-[#0a0a0c]" lang={localeInfo(locale).html} aria-label="Store preview">
            <div className="flex items-center gap-1.5 border-b border-white/5 px-4 py-2.5" aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="ml-3 truncate font-mono text-[10px] text-white/30">quickshop.kotelek.dev/shop/...</span>
            </div>
            <div className="px-5 pb-5 pt-6">
                <p className="truncate text-xl font-black text-white">{name.trim() || "My Minecraft shop"}</p>
                <p className="mt-1 text-xs font-medium text-white/45">{t("tagline")}</p>
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                    {["VIP", "Crate key"].map((item, index) => (
                        <div key={item} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                            <div className={`h-10 rounded-lg ${index === 0 ? "bg-purple-500/25" : "bg-amber-400/20"}`} aria-hidden="true" />
                            <p className="mt-2 truncate text-xs font-bold text-white">{item}</p>
                            <p className="text-[11px] font-medium text-white/50">{index === 0 ? price : formatMoney(base / 2, currency)}</p>
                            <span className="mt-2 block truncate rounded-md bg-purple-500/80 px-2 py-1 text-center text-[10px] font-bold text-white">{t("addToCart")}</span>
                        </div>
                    ))}
                </div>
                <p className="mt-4 text-[10px] font-medium text-white/30">{t("checkoutHint", { total: price })}</p>
            </div>
        </div>
    );
}

export default function NewShop() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const nameId = useId();
    const nameRef = useRef(null);
    const headingRef = useRef(null);

    const [step, setStep] = useState(0);
    const [shopName, setShopName] = useState("");
    const [currency, setCurrency] = useState("PLN");
    const [locale, setLocale] = useState("en");
    const [localeTouched, setLocaleTouched] = useState(false);
    const [limits, setLimits] = useState(null);
    const [limitsFailed, setLimitsFailed] = useState(false);
    const [nameError, setNameError] = useState(null);
    const [formError, setFormError] = useState(null);
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    useEffect(() => {
        const timer = setTimeout(() => setLocale(browserLocale()), 0);
        return () => clearTimeout(timer);
    }, []);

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

    useEffect(() => {
        if (status !== "authenticated") return;
        if (step === 0) nameRef.current?.focus();
        else headingRef.current?.focus();
    }, [step, status]);

    const atLimit = Boolean(limits?.max) && limits.shops >= limits.max;
    const current = STEPS[step];

    const pickCurrency = (code) => {
        setCurrency(code);
        if (!localeTouched && CURRENCY_LANGUAGE[code]) setLocale(CURRENCY_LANGUAGE[code]);
    };

    const pickLocale = (code) => {
        setLocale(code);
        setLocaleTouched(true);
    };

    const next = () => {
        if (current.id === "name") {
            const cleaned = cleanShopName(shopName);
            if (cleaned.error) {
                setNameError(cleaned.error);
                nameRef.current?.focus();
                return;
            }
            setNameError(null);
        }
        setFormError(null);
        setStep((value) => Math.min(STEPS.length - 1, value + 1));
    };

    const back = () => {
        setFormError(null);
        setStep((value) => Math.max(0, value - 1));
    };

    const create = async () => {
        if (creating || atLimit) return;
        const cleaned = cleanShopName(shopName);
        if (cleaned.error) {
            setNameError(cleaned.error);
            setStep(0);
            return;
        }
        setFormError(null);
        setCreating(true);
        try {
            const res = await legalFetch("/api/shops", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: cleaned.name, game: "mc", currency, locale }),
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

    const onSubmit = (event) => {
        event.preventDefault();
        if (current.id === "review") create();
        else next();
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const choice = (active) =>
        `flex cursor-pointer items-center rounded-xl border text-left transition-all duration-200 ${focusRing} ${
            active ? "border-purple-500/60 bg-purple/15 text-white" : "border-white/10 bg-white/5 text-white/65 hover:-translate-y-px hover:border-purple-500/30 hover:text-white"
        }`;

    const summary = [
        ["Name", cleanShopName(shopName).name ?? shopName, 0],
        ["Game", "Minecraft", 1],
        ["Currency", `${currency} · ${CURRENCIES.find((option) => option.code === currency)?.label ?? currency}`, 2],
        ["Language", localeInfo(locale).label, 3],
    ];

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-5xl">
                <PageHeader
                    back={{ href: "/app", label: "Shops" }}
                    eyebrow="NEW SHOP"
                    title="Set up your shop"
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
                    <div className="qs-rise mt-8 max-w-2xl rounded-2xl border border-purple-500/30 bg-[#0d0d0f] p-6 sm:p-8" role="status">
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
                    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                        <form onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-5">
                            <ol className="flex items-center gap-1.5" aria-label="Setup steps">
                                {STEPS.map((item, index) => {
                                    const done = index < step;
                                    const active = index === step;
                                    return (
                                        <li key={item.id} className="flex min-w-0 flex-1 flex-col gap-2" aria-current={active ? "step" : undefined}>
                                            <span className={`h-1 rounded-full transition-colors duration-300 ${done || active ? "bg-purple-500" : "bg-white/10"}`} aria-hidden="true" />
                                            <span className={`hidden truncate font-mono text-[10px] tracking-[0.2em] sm:block ${active ? "text-white" : done ? "text-white/50" : "text-white/25"}`}>
                                                {done && <FontAwesomeIcon icon={faCheck} className="mr-1 text-[9px] text-purple-400" aria-hidden="true" />}
                                                {item.label.toUpperCase()}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ol>
                            <p className="sr-only" aria-live="polite">{`Step ${step + 1} of ${STEPS.length}: ${current.label}`}</p>

                            <Panel key={current.id} className="qs-rise">
                                {current.id === "name" && (
                                    <>
                                        <div className="flex items-baseline justify-between gap-3">
                                            <label htmlFor={nameId} className="text-lg font-black text-white">What is your shop called?</label>
                                            <span className="font-mono text-[11px] tabular-nums text-white/25" aria-hidden="true">
                                                {shopName.length}/{MAX_SHOP_NAME}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-sm font-medium text-white/45">Players see it in your store header. You can change it later.</p>
                                        <input
                                            id={nameId}
                                            ref={nameRef}
                                            className={`mt-5 ${inputBase} py-3 text-base ${nameError ? "border-red-500/50" : ""}`}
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
                                    </>
                                )}

                                {current.id === "game" && (
                                    <>
                                        <h2 ref={headingRef} tabIndex={-1} className="text-lg font-black text-white outline-none">Which game do you sell for?</h2>
                                        <p className="mt-1 text-sm font-medium text-white/45">The plugin delivers purchases on your server automatically.</p>
                                        <div className="mt-5 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Game">
                                            <button type="button" role="radio" aria-checked="true" className={`${choice(true)} gap-4 p-4`}>
                                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                                                    <Image src="/icons/mc.png" width={28} height={28} alt="" />
                                                </span>
                                                <span>
                                                    <span className="block font-bold">Minecraft</span>
                                                    <span className="block text-xs font-medium text-white/45">Java servers and networks</span>
                                                </span>
                                            </button>
                                            <div className="flex items-center gap-4 rounded-xl border border-dashed border-white/10 p-4 text-white/30">
                                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/5 font-mono text-xs">soon</span>
                                                <span className="text-sm font-medium">More games are coming later.</span>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {current.id === "currency" && (
                                    <>
                                        <h2 ref={headingRef} tabIndex={-1} className="text-lg font-black text-white outline-none">Which currency do your players pay in?</h2>
                                        <p className="mt-1 text-sm font-medium text-white/45">Prices and checkout use it. Changing it later converts every product price.</p>
                                        <div role="radiogroup" aria-label="Currency" className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                                            {CURRENCIES.map((option) => {
                                                const active = currency === option.code;
                                                return (
                                                    <button key={option.code} type="button" role="radio" aria-checked={active} onClick={() => pickCurrency(option.code)} className={`${choice(active)} justify-between gap-2 px-3.5 py-3`}>
                                                        <span className="min-w-0">
                                                            <span className="block font-mono text-sm font-bold">{option.code}</span>
                                                            <span className="block truncate text-[11px] font-medium text-white/40">{option.label}</span>
                                                        </span>
                                                        <span className="font-mono text-xs text-white/40">{option.symbol}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </>
                                )}

                                {current.id === "language" && (
                                    <>
                                        <h2 ref={headingRef} tabIndex={-1} className="text-lg font-black text-white outline-none">Which language should your store speak?</h2>
                                        <p className="mt-1 text-sm font-medium text-white/45">Buttons, cart, messages and the Stripe checkout use it. Product names stay as you write them.</p>
                                        <div role="radiogroup" aria-label="Store language" className="mt-5 grid gap-2 sm:grid-cols-2">
                                            {LOCALES.map((option) => {
                                                const active = locale === option.code;
                                                return (
                                                    <button key={option.code} type="button" role="radio" aria-checked={active} onClick={() => pickLocale(option.code)} className={`${choice(active)} gap-3 px-3.5 py-3`}>
                                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 font-mono text-xs font-bold uppercase">{option.code}</span>
                                                        <span className="min-w-0">
                                                            <span className="block font-bold" lang={option.html}>{option.label}</span>
                                                            <span className="block truncate text-[11px] font-medium text-white/40" lang={option.html}>
                                                                {storefrontText(option.code, "addToCart")} · {storefrontText(option.code, "checkout")}
                                                            </span>
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </>
                                )}

                                {current.id === "review" && (
                                    <>
                                        <h2 ref={headingRef} tabIndex={-1} className="text-lg font-black text-white outline-none">Ready to open?</h2>
                                        <p className="mt-1 text-sm font-medium text-white/45">You can change any of this later in the shop settings.</p>
                                        <dl className="mt-5 divide-y divide-white/5 rounded-xl border border-white/10">
                                            {summary.map(([term, value, target]) => (
                                                <div key={term} className="flex items-center justify-between gap-4 px-4 py-3">
                                                    <dt className="font-mono text-[10px] tracking-[0.25em] text-white/35">{term.toUpperCase()}</dt>
                                                    <dd className="flex min-w-0 items-center gap-3">
                                                        <span className="truncate text-sm font-bold text-white">{value}</span>
                                                        <button type="button" onClick={() => setStep(target)} className={`rounded-md px-1.5 text-xs font-bold text-purple-300 hover:text-white ${focusRing}`}>
                                                            Edit<span className="sr-only"> {term}</span>
                                                        </button>
                                                    </dd>
                                                </div>
                                            ))}
                                        </dl>
                                    </>
                                )}
                            </Panel>

                            {formError && (
                                <p role="alert" className="qs-fade rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                                    {formError}
                                </p>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-3">
                                {step > 0 ? (
                                    <button type="button" onClick={back} disabled={creating} className={secondaryButton}>
                                        <FontAwesomeIcon icon={faArrowLeft} className="text-xs" aria-hidden="true" />
                                        Back
                                    </button>
                                ) : (
                                    <span />
                                )}
                                <button type="submit" disabled={creating} className={`${primaryButton} px-6 py-3`}>
                                    {creating && <span className="loader-sm" aria-hidden="true" />}
                                    {current.id === "review" ? (creating ? "Creating your shop" : "Create shop") : "Continue"}
                                    {!creating && <FontAwesomeIcon icon={current.id === "review" ? faCheck : faArrowRight} className="text-xs" aria-hidden="true" />}
                                </button>
                            </div>
                        </form>

                        <aside className="qs-rise lg:sticky lg:top-10 lg:self-start" style={{ "--i": 1 }}>
                            <p className="mb-3 font-mono text-[10px] tracking-[0.3em] text-white/35">LIVE PREVIEW</p>
                            <StorePreview name={shopName} currency={currency} locale={locale} />
                            <p className="mt-3 text-xs font-medium text-white/35">This is how players will see the basics. Themes, logo and products come next.</p>
                        </aside>
                    </div>
                )}
            </div>
        </main>
    );
}
