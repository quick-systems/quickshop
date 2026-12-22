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
import { cleanShopName, MAX_SHOP_NAME } from "@/lib/shop-settings";
import { planCatalog, planForLimit, planName, shopLimitFor } from "@/lib/plans";
import { Skeleton } from "@/components/Skeleton";
import { ErrorState, FieldError, PageHeader, Panel, RedirectingNotice, focusRing, inputBase, labelClass, pageClass, primaryButton, secondaryButton, shakeClass } from "@/components/dash/ui";
import { ChoiceMark, StepProgress, SuccessMark } from "@/components/dash/flow";
import { useT } from "@/components/i18n/I18nProvider";
import { msg } from "@/lib/msg";
import { UpgradePrompt, isPlanDenial } from "@/components/dash/UpgradePrompt";

const STEPS = [
    { id: "name", label: msg("Name") },
    { id: "game", label: msg("Game") },
    { id: "currency", label: msg("Currency") },
    { id: "language", label: msg("Language") },
    { id: "review", label: msg("Review") },
];

const CURRENCY_LANGUAGE = { PLN: "pl", CZK: "cs", BRL: "pt", CHF: "de", SEK: "sv", NOK: "nb", DKK: "da", JPY: "ja" };
const SAMPLE_PRICE = { JPY: 1500 };

/** The smallest plan with room for one more shop, for the limit notice, or null when none has. */
function nextShopPlan(count) {
    const id = planForLimit("shops", count);
    if (!id) return null;
    const plan = planCatalog()[id];
    return { name: plan.name, limit: plan.limits.shops };
}

function browserLocale() {
    if (typeof navigator === "undefined") return "en";
    for (const tag of navigator.languages ?? [navigator.language]) {
        const code = String(tag ?? "").slice(0, 2).toLowerCase();
        if (isLocale(code)) return code;
    }
    return "en";
}

// Polish names for the currency list; English keeps the labels from the currency table.
function polishCurrency(code) {
    try {
        const name = new Intl.DisplayNames(["pl"], { type: "currency" }).of(code);
        return name ? name[0].toUpperCase() + name.slice(1) : code;
    } catch {
        return code;
    }
}

function Spotlight({ on, tight = false, children }) {
    return (
        <span className="relative block">
            <span
                aria-hidden="true"
                className={`pointer-events-none absolute rounded-lg border border-purple-400/35 bg-purple-500/[0.08] transition-opacity duration-300 ${tight ? "-inset-x-1.5 -inset-y-0.5" : "-inset-x-2 -inset-y-1.5"} ${on ? "opacity-100" : "opacity-0"}`}
            />
            <span className="relative block">{children}</span>
        </span>
    );
}

function StorePreview({ name, currency, locale, focus }) {
    const t = useT();
    const store = (key, vars) => storefrontText(locale, key, vars);
    const base = SAMPLE_PRICE[currency] ?? 9.99;
    const price = formatMoney(base, currency);
    return (
        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0a0e]" lang={localeInfo(locale).html} data-lang-ignore aria-label={t("Store preview")}>
            <div className="flex items-center gap-1.5 border-b border-white/5 px-4 py-2.5" aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="ml-3 truncate font-mono text-[10px] text-white/30">quickshop.kotelek.dev/shop/...</span>
            </div>
            <div className="px-5 pb-5 pt-6">
                <Spotlight on={focus === "name"}>
                    <span className="block truncate text-xl font-semibold tracking-[-0.02em] text-white">{name.trim() || t("My Minecraft shop")}</span>
                </Spotlight>
                <Spotlight on={focus === "language"} tight>
                    <span key={locale} className="qs-swap mt-1 block text-xs font-medium text-white/45">{store("tagline")}</span>
                </Spotlight>
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                    {["VIP", t("Crate key")].map((item, index) => (
                        <div key={item} className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                            <div className={`h-10 rounded-lg ${index === 0 ? "bg-purple-500/25" : "bg-amber-400/20"}`} aria-hidden="true" />
                            <p className="mt-2 truncate text-xs font-bold text-white">{item}</p>
                            <Spotlight on={focus === "currency"} tight>
                                <span key={currency} className="qs-swap block text-[11px] font-medium tabular-nums text-white/50">
                                    {index === 0 ? price : formatMoney(base / 2, currency)}
                                </span>
                            </Spotlight>
                            <span key={locale} className="qs-swap mt-2 block truncate rounded-md bg-purple-500/80 px-2 py-1 text-center text-[10px] font-bold text-white">
                                {store("addToCart")}
                            </span>
                        </div>
                    ))}
                </div>
                <p key={`${locale}-${currency}`} className="qs-swap mt-4 text-[10px] font-medium text-white/30">{store("checkoutHint", { total: price })}</p>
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
    const t = useT();

    const [step, setStep] = useState(0);
    const [direction, setDirection] = useState(0);
    const [shopName, setShopName] = useState("");
    const [currency, setCurrency] = useState("PLN");
    const [locale, setLocale] = useState("en");
    const [localeTouched, setLocaleTouched] = useState(false);
    const [limits, setLimits] = useState(null);
    const [limitsFailed, setLimitsFailed] = useState(false);
    const [nameError, setNameError] = useState(null);
    const [nameAttempt, setNameAttempt] = useState(0);
    const [formError, setFormError] = useState(null);
    const [denial, setDenial] = useState(null);
    const [creating, setCreating] = useState(false);
    const [created, setCreated] = useState(null);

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
                const plan = data.plan ?? (data.account_type === "premium" ? "PRO" : "BASIC");
                setLimits({ shops: data.stats.shops ?? 0, max: data.shop_limit !== undefined ? data.shop_limit : shopLimitFor(plan), plan });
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

    useEffect(() => {
        if (!created) return;
        router.prefetch(created.href);
        const timer = setTimeout(() => router.replace(created.href), 900);
        return () => clearTimeout(timer);
    }, [created, router]);

    const atLimit = Boolean(limits?.max) && limits.shops >= limits.max;
    const nextPlan = atLimit ? nextShopPlan(limits.shops) : null;
    const current = STEPS[step];

    const goTo = (target) => {
        setDirection(target >= step ? 1 : -1);
        setStep(target);
    };

    const rejectName = (error) => {
        setNameError(error);
        setNameAttempt((value) => value + 1);
    };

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
                rejectName(cleaned.error);
                nameRef.current?.focus();
                return;
            }
            setNameError(null);
        }
        setFormError(null);
        goTo(Math.min(STEPS.length - 1, step + 1));
    };

    const back = () => {
        setFormError(null);
        goTo(Math.max(0, step - 1));
    };

    const create = async () => {
        if (creating || atLimit) return;
        const cleaned = cleanShopName(shopName);
        if (cleaned.error) {
            rejectName(cleaned.error);
            goTo(0);
            return;
        }
        setFormError(null);
        setDenial(null);
        setCreating(true);
        try {
            const res = await legalFetch("/api/shops", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: cleaned.name, game: "mc", currency, locale }),
            });
            const data = await res.json();
            if (data?.shop_id) {
                setCreated({ name: cleaned.name, href: `/app/shop/${encodeURIComponent(data.shop_id)}` });
                return;
            }
            // Another shop was opened since the page loaded: the server's plan answer, with the way up.
            if (isPlanDenial(data)) {
                setFormError(null);
                setDenial(data);
                setCreating(false);
                return;
            }
            setFormError(res.status === 409 && data?.code === "legal_acceptance_required"
                ? t("Accept the seller terms to create a shop.")
                : t.api(data?.message, "The shop could not be created. Please try again."));
        } catch {
            setFormError(t("The shop could not be created. Check your connection and try again."));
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
        `qs-press relative flex w-full cursor-pointer items-center rounded-xl border text-left ${focusRing} ${
            active
                ? "border-purple-500/60 bg-purple-500/[0.08] text-white"
                : "border-white/[0.08] bg-white/[0.03] text-white/70 hover:-translate-y-px hover:border-white/20 hover:bg-white/[0.05] hover:text-white"
        }`;

    const chip = (active) =>
        `flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg border px-1.5 font-mono text-xs font-bold transition-colors duration-200 ${
            active ? "border-purple-500/40 bg-purple-500/20 text-purple-100" : "border-white/[0.08] bg-white/5 text-white/60"
        }`;

    const currencyLabel = (option) => (t.lang === "pl" ? polishCurrency(option.code) : option.label);
    const steps = STEPS.map((item) => ({ ...item, label: t(item.label) }));
    const currencyOption = CURRENCIES.find((option) => option.code === currency);

    const summary = [
        [t("Name"), cleanShopName(shopName).name ?? shopName, 0],
        [t("Game"), "Minecraft", 1],
        [t("Currency"), `${currency} · ${currencyOption ? currencyLabel(currencyOption) : currency}`, 2],
        [t("Language"), localeInfo(locale).label, 3],
    ];

    const stepClass = direction === 0 ? "qs-rise" : direction > 0 ? "qs-step-next" : "qs-step-back";
    const headingClass = "mt-3 block text-xl font-semibold tracking-[-0.02em] text-white outline-none sm:text-2xl";

    return (
        <main className={`${pageClass} overflow-x-clip`}>
            <div className="mx-auto w-full max-w-5xl">
                <PageHeader
                    back={{ href: "/app", label: t("Shops") }}
                    eyebrow={t("NEW SHOP")}
                    title={t("Set up your shop")}
                    description={
                        limits ? (
                            limits.max ? t("You are using {count} of {max} shops on the {plan} plan.", { count: limits.shops, max: limits.max, plan: planName(limits.plan) }) : t("Your {plan} plan has no shop limit.", { plan: planName(limits.plan) })
                        ) : limitsFailed ? null : (
                            <Skeleton className="h-3.5 w-56" />
                        )
                    }
                />

                {limitsFailed && !created && (
                    <div className="mt-8">
                        <ErrorState title={t("Your shop limit could not be checked")} text={t("You can still fill in the form. Try again to see how many shops you have left.")} onRetry={loadLimits} />
                    </div>
                )}

                {created ? (
                    <div className="mt-10 flex justify-center" role="status" aria-live="polite">
                        <div className="qs-pop w-full max-w-md rounded-2xl border border-white/[0.08] qs-surface px-6 py-10 text-center sm:px-10">
                            <SuccessMark className="mx-auto h-16 w-16" />
                            <p className="mt-7 font-mono text-[10px] tracking-[0.14em] text-purple-400">{t("SHOP CREATED")}</p>
                            <h2 className="mt-3 break-words text-2xl font-semibold tracking-[-0.02em] text-white">{t("{name} is ready", { name: created.name })}</h2>
                            <p className="mt-2 text-sm font-medium text-white/45">{t("Opening your shop. Pick a theme and add a product to go live.")}</p>
                            <div className="mx-auto mt-7 h-1 w-32 overflow-hidden rounded-full bg-white/5" aria-hidden="true">
                                <div className="qs-indeterminate h-full w-1/3 rounded-full bg-purple-500" />
                            </div>
                        </div>
                    </div>
                ) : atLimit ? (
                    <div className="qs-rise mt-8 max-w-2xl rounded-2xl border border-purple-500/30 qs-surface p-6 sm:p-8" role="status">
                        <p className="flex items-center gap-2 text-lg font-bold text-white">
                            <FontAwesomeIcon icon={faGem} className="text-sm text-purple-400" aria-hidden="true" />
                            {t("Shop limit reached")}
                        </p>
                        <p className="mt-2 text-sm font-medium text-white/50">
                            {t.n(limits.max, "The {plan} plan includes {count} shop. Your shops keep working; to open another, delete one you no longer need or move to a bigger plan.", "The {plan} plan includes {count} shops. Your shops keep working; to open another, delete one you no longer need or move to a bigger plan.", { plan: planName(limits.plan) })}{" "}
                            {nextPlan &&
                                (nextPlan.limit == null
                                    ? t("{plan} has no shop limit.", { plan: nextPlan.name })
                                    : t.n(nextPlan.limit, "{plan} includes up to {count} shop.", "{plan} includes up to {count} shops.", { plan: nextPlan.name }))}
                        </p>
                        <div className="mt-6 flex flex-wrap gap-2">
                            <Link href="/app/account/change-plan" className={`${primaryButton} qs-press`}>
                                {t("See plans")}
                                <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                            </Link>
                            <Link href="/app" className={`inline-flex items-center rounded-xl px-4 py-2 text-sm font-bold text-white/60 hover:text-white ${focusRing}`}>
                                {t("Back to shops")}
                            </Link>
                        </div>
                    </div>
                ) : (
                    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
                        <form onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-5">
                            <StepProgress steps={steps} current={step} />
                            <p className="sr-only" aria-live="polite">{t("Step {step} of {total}: {label}", { step: step + 1, total: STEPS.length, label: t(current.label) })}</p>

                            <Panel key={current.id} className={stepClass}>
                                <p className={labelClass} aria-hidden="true">
                                    {t("STEP {step} OF {total}", { step: step + 1, total: STEPS.length })}
                                </p>

                                {current.id === "name" && (
                                    <>
                                        <div className="flex items-baseline justify-between gap-3">
                                            <label htmlFor={nameId} className={headingClass}>{t("What is your shop called?")}</label>
                                            <span
                                                className={`font-mono text-[11px] tabular-nums transition-colors duration-200 ${shopName.length >= MAX_SHOP_NAME ? "text-amber-300/80" : "text-white/25"}`}
                                                aria-hidden="true"
                                            >
                                                {shopName.length}/{MAX_SHOP_NAME}
                                            </span>
                                        </div>
                                        <p className="mt-1.5 text-sm font-medium text-white/45">{t("Players see it in your store header. You can change it later.")}</p>
                                        <input
                                            id={nameId}
                                            ref={nameRef}
                                            className={`mt-6 ${inputBase} px-4 py-3.5 text-base ${nameError ? `border-red-500/50 focus:border-red-500/60 focus-visible:ring-red-500/25 ${shakeClass(nameAttempt)}` : ""}`}
                                            placeholder={t("My Minecraft shop")}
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
                                        <FieldError key={nameAttempt} id={`${nameId}-error`}>{nameError ? t.api(nameError) : nameError}</FieldError>
                                    </>
                                )}

                                {current.id === "game" && (
                                    <>
                                        <h2 ref={headingRef} tabIndex={-1} className={headingClass}>{t("Which game do you sell for?")}</h2>
                                        <p className="mt-1.5 text-sm font-medium text-white/45">{t("The plugin delivers purchases on your server automatically.")}</p>
                                        <div className="mt-6 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label={t("Game")}>
                                            <button type="button" role="radio" aria-checked="true" className={`${choice(true)} gap-4 p-4`}>
                                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/5">
                                                    <Image src="/icons/mc.png" width={28} height={28} alt="" />
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block font-bold">Minecraft</span>
                                                    <span className="block text-xs font-medium text-white/45">{t("Java servers and networks")}</span>
                                                </span>
                                                <ChoiceMark on />
                                            </button>
                                            <div className="flex items-center gap-4 rounded-xl border border-dashed border-white/[0.08] p-4 text-white/30">
                                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/5 font-mono text-xs">{t("soon")}</span>
                                                <span className="text-sm font-medium">{t("More games are coming later.")}</span>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {current.id === "currency" && (
                                    <>
                                        <h2 ref={headingRef} tabIndex={-1} className={headingClass}>{t("Which currency do your players pay in?")}</h2>
                                        <p className="mt-1.5 text-sm font-medium text-white/45">{t("Prices and checkout use it. Changing it later converts every product price.")}</p>
                                        <div role="radiogroup" aria-label={t("Currency")} className="mt-6 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                                            {CURRENCIES.map((option) => {
                                                const active = currency === option.code;
                                                return (
                                                    <button key={option.code} type="button" role="radio" aria-checked={active} onClick={() => pickCurrency(option.code)} className={`${choice(active)} gap-3 px-3 py-2.5`}>
                                                        <span className={chip(active)} aria-hidden="true">{option.symbol}</span>
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block font-mono text-sm font-bold">{option.code}</span>
                                                            <span className="block truncate text-[11px] font-medium text-white/40">{currencyLabel(option)}</span>
                                                        </span>
                                                        <ChoiceMark on={active} />
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </>
                                )}

                                {current.id === "language" && (
                                    <>
                                        <h2 ref={headingRef} tabIndex={-1} className={headingClass}>{t("Which language should your store speak?")}</h2>
                                        <p className="mt-1.5 text-sm font-medium text-white/45">{t("Buttons, cart, messages and the Stripe checkout use it. Product names stay as you write them.")}</p>
                                        <div role="radiogroup" aria-label={t("Store language")} className="mt-6 grid gap-2 sm:grid-cols-2">
                                            {LOCALES.map((option) => {
                                                const active = locale === option.code;
                                                return (
                                                    <button key={option.code} type="button" role="radio" aria-checked={active} onClick={() => pickLocale(option.code)} className={`${choice(active)} gap-3 px-3 py-2.5`}>
                                                        <span className={`${chip(active)} uppercase`}>{option.code}</span>
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block font-bold" lang={option.html} data-lang-ignore>{option.label}</span>
                                                            <span className="block truncate text-[11px] font-medium text-white/40" lang={option.html} data-lang-ignore>
                                                                {storefrontText(option.code, "addToCart")} · {storefrontText(option.code, "checkout")}
                                                            </span>
                                                        </span>
                                                        <ChoiceMark on={active} />
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </>
                                )}

                                {current.id === "review" && (
                                    <>
                                        <h2 ref={headingRef} tabIndex={-1} className={headingClass}>{t("Ready to open?")}</h2>
                                        <p className="mt-1.5 text-sm font-medium text-white/45">{t("You can change any of this later in the shop settings.")}</p>
                                        <dl className="mt-6 divide-y divide-white/5 overflow-hidden rounded-xl border border-white/[0.08]">
                                            {summary.map(([term, value, target], index) => (
                                                <div key={term} style={{ "--i": index + 1 }} className="qs-rise flex items-center justify-between gap-4 px-4 py-3.5">
                                                    <dt className={labelClass}>{term.toUpperCase()}</dt>
                                                    <dd className="flex min-w-0 items-center gap-3">
                                                        <span className="truncate text-sm font-bold text-white">{value}</span>
                                                        <button type="button" onClick={() => goTo(target)} className={`rounded px-1.5 text-xs font-bold text-purple-300 transition-colors duration-200 hover:text-white ${focusRing}`}>
                                                            {t("Edit")}<span className="sr-only"> {term}</span>
                                                        </button>
                                                    </dd>
                                                </div>
                                            ))}
                                        </dl>
                                    </>
                                )}
                            </Panel>

                            {denial && <UpgradePrompt denial={denial} onDismiss={() => setDenial(null)} />}
                            {formError && (
                                <p role="alert" className="qs-error-in rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                                    {formError}
                                </p>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-3">
                                {step > 0 ? (
                                    <button type="button" onClick={back} disabled={creating} className={`${secondaryButton} qs-press group`}>
                                        <FontAwesomeIcon icon={faArrowLeft} className="text-xs transition-transform duration-300 group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                                        {t("Back")}
                                    </button>
                                ) : (
                                    <span />
                                )}
                                <button type="submit" disabled={creating} className={`${primaryButton} qs-press group min-w-36 px-6 py-3`}>
                                    {creating && <span className="loader-sm" aria-hidden="true" />}
                                    {current.id === "review" ? (creating ? t("Creating your shop") : t("Create shop")) : t("Continue")}
                                    {!creating && (
                                        <FontAwesomeIcon
                                            icon={current.id === "review" ? faCheck : faArrowRight}
                                            className="text-xs transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none"
                                            aria-hidden="true"
                                        />
                                    )}
                                </button>
                            </div>
                        </form>

                        <aside className="qs-rise lg:sticky lg:top-10 lg:self-start" style={{ "--i": 2 }}>
                            <div className="mb-3 flex items-center justify-between gap-3">
                                <p className={labelClass}>{t("LIVE PREVIEW")}</p>
                                <p key={`${locale}-${currency}`} className="qs-swap font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">
                                    {locale} · {currency}
                                </p>
                            </div>
                            <StorePreview name={shopName} currency={currency} locale={locale} focus={current.id} />
                            <p className="mt-3 text-xs font-medium text-white/35">{t("This is how players will see the basics. Themes, logo and products come next.")}</p>
                        </aside>
                    </div>
                )}
            </div>
        </main>
    );
}
