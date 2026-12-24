"use client";

import { faGem, faCopy, faPlus, faTrash, faEye, faEyeSlash, faKey, faFileExport, faArrowRight } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { signIn, useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useToast } from "@/components/ToastContext";
import ConfirmDialog from "@/components/ConfirmDialog";
import GithubConnectionCard from "@/components/GithubConnectionCard";
import BillingPanel from "@/components/dash/BillingPanel";
import ApiKeysPanel from "@/components/dash/ApiKeysPanel";
import { Skeleton } from "@/components/Skeleton";
import { Badge, EmptyState, ErrorState, PageHeader, Panel, RedirectingNotice, dangerButton, iconButton, iconDangerButton, pageClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import { pluginConnection, timeAgo } from "@/lib/plugin-status";
import { createdCredential, maskSecret, maskedKey } from "@/lib/credential-view";
import { copyText } from "@/lib/clipboard";
import GrantNotice from "@/components/dash/GrantNotice";
import { feePercentForUser, formatPercent, isPaidPlan, planFromKey, planName, redundantSubscription } from "@/lib/plans";
import { useT } from "@/components/i18n/I18nProvider";

const DOT = {
    connected: "bg-emerald-400",
    stale: "bg-amber-400",
    never: "bg-white/25",
    "no-key": "bg-white/25",
};

const planDate = (t, value) => t.date(value, { dateStyle: "long", timeZone: "UTC" });

// "1 day ago" in English as before, the dashboard's own relative time in the other languages.
const ago = (t, value) => (t.lang === "en" ? timeAgo(value) : t.relative(value));

/** planLabel() in the dashboard's language. */
function planLabelText(t, { plan, granted, grant }) {
    const name = planName(plan);
    if (!granted) return name;
    if (!grant) return t("{plan}, granted", { plan: name });
    return grant.until ? t("{plan}, granted until {date}", { plan: name, date: planDate(t, grant.until) }) : t("{plan}, granted, no end date", { plan: name });
}

/** pluginConnection() in the dashboard's language. */
function connectionText(t, connection) {
    if (connection.state === "no-key") return { title: t("No API key yet"), detail: t("Create one on your account page, then paste it into the plugin config.") };
    if (connection.state === "never") {
        return {
            title: t("No plugin has connected yet"),
            detail: t("Nothing has used your API key. Check shopId and apiKey in plugins/quickshop/config.yml, run /quickshop reload, then /quickshop test on your server."),
        };
    }
    if (connection.state === "stale") {
        return {
            title: t("Last contact {ago}", { ago: ago(t, connection.lastUsedAt) }),
            detail: t("The plugin polls constantly, so a gap this long usually means the server is offline or the plugin is stopped."),
        };
    }
    return {
        title: t("Plugin connected, last seen {ago}", { ago: ago(t, connection.lastUsedAt) }),
        detail: t("Your server is reaching quickshop and will pick up paid orders."),
    };
}

function CredentialRow({ credential, fresh, onCopy, onDelete, index }) {
    const t = useT();
    const [shown, setShown] = useState(fresh);
    const secret = typeof credential.value === "string" && credential.value ? credential.value : null;
    return (
        <li
            style={{ "--i": Math.min(index, 8) }}
            className={`${fresh ? "qs-pop border-purple-500/50" : "qs-rise border-white/[0.08]"} flex flex-col gap-3 rounded-xl border bg-white/[0.03] p-4 sm:flex-row sm:items-center sm:justify-between`}
        >
            <div className="min-w-0 flex-1">
                <p className={`${secret && shown ? "break-all" : "truncate"} font-mono text-sm text-white`} aria-label={secret && shown ? undefined : t("Hidden credential value")}>
                    {secret ? (shown ? secret : maskSecret(secret)) : maskedKey(credential.prefix)}
                </p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
                    <span className="font-mono text-white/30">{credential.id}</span>
                    <span className="text-white/45">{credential?.shopId ? t("Only {shop}", { shop: credential.shopName || credential.shopId }) : t("All your shops")}</span>
                    {credential.lastUsedAt ? (
                        <span className="text-white/45">{t("Last used {ago}", { ago: ago(t, credential.lastUsedAt) })}</span>
                    ) : (
                        <span className="text-amber-300/80">{t("Never used")}</span>
                    )}
                    {fresh && <Badge tone="pro">{t("New")}</Badge>}
                </p>
                {secret && <p className="mt-1.5 text-xs font-medium text-amber-300/80">{t("Copy it now. The full key is shown only once.")}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
                {secret && (
                    <>
                        <button type="button" onClick={() => setShown((value) => !value)} aria-pressed={shown} aria-label={shown ? t("Hide the value") : t("Show the value")} title={shown ? t("Hide") : t("Show")} className={iconButton}>
                            <FontAwesomeIcon icon={shown ? faEyeSlash : faEye} />
                        </button>
                        <button type="button" onClick={() => onCopy(credential)} aria-label={t("Copy credential {id}", { id: credential.id })} title={t("Copy")} className={iconButton}>
                            <FontAwesomeIcon icon={faCopy} />
                        </button>
                    </>
                )}
                <button type="button" onClick={() => onDelete(credential)} aria-label={t("Delete credential {id}", { id: credential.id })} title={t("Delete")} className={iconDangerButton}>
                    <FontAwesomeIcon icon={faTrash} />
                </button>
            </div>
        </li>
    );
}

export default function Account() {
    const t = useT();
    const router = useRouter();
    const { data: session, status } = useSession();
    const { toast } = useToast();

    const [profile, setProfile] = useState(null);
    const [profileFailed, setProfileFailed] = useState(false);
    const [credentials, setCredentials] = useState([]);
    const [credentialsState, setCredentialsState] = useState("loading");
    const [freshId, setFreshId] = useState(null);
    const [adding, setAdding] = useState(false);
    const [requesting, setRequesting] = useState(false);
    const [cancelAt, setCancelAt] = useState(undefined);
    const [confirm, setConfirm] = useState(null);
    const [confirmBusy, setConfirmBusy] = useState(false);

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    const loadProfile = useCallback(() => {
        setProfileFailed(false);
        return fetch("/api/account/stats", { cache: "no-store" })
            .then((res) => res.json())
            .then((data) => {
                if (data.error || !data.account_type || !data.user_id) throw new Error("stats");
                const plan = data.plan ?? (data.account_type === "premium" ? "PRO" : "BASIC");
                setProfile({
                    plan,
                    subscribed: data.subscription_plan ?? plan,
                    grant: data.grant ?? null,
                    granted: typeof data.granted === "boolean" ? data.granted : plan !== (data.subscription_plan ?? plan),
                    feePercent: data.fee_percent != null && Number.isFinite(Number(data.fee_percent)) ? Number(data.fee_percent) : feePercentForUser(plan),
                    userId: data.user_id,
                    shops: data.stats?.shops ?? 0,
                });
            })
            .catch(() => setProfileFailed(true));
    }, []);

    const loadCredentials = useCallback(() => {
        setCredentialsState("loading");
        return fetch("/api/credentials", { cache: "no-store" })
            .then((res) => res.json())
            .then((data) => {
                if (data.error || !Array.isArray(data.credentials)) throw new Error("credentials");
                setCredentials(data.credentials);
                setCredentialsState("ready");
            })
            .catch(() => setCredentialsState("error"));
    }, []);

    useEffect(() => {
        if (status !== "authenticated" || !session?.user?.email) return;
        const timer = setTimeout(() => {
            loadProfile();
            loadCredentials();
            fetch("/api/subscription/status", { cache: "no-store" })
                .then((res) => res.json())
                .then((data) => setCancelAt(!data.error && data.cancelAt ? data.cancelAt : null))
                .catch(() => setCancelAt(null));
        }, 0);
        return () => clearTimeout(timer);
    }, [status, session?.user?.email, loadProfile, loadCredentials]);

    useEffect(() => {
        const url = new URL(window.location.href);
        const checkout = planFromKey(url.searchParams.get("checkout"));
        const switched = planFromKey(url.searchParams.get("switched"));
        const canceled = url.searchParams.get("canceled") === "1";
        if (!checkout && !switched && !canceled) return;
        if (checkout) toast(t("Checkout complete"), t("Your {plan} plan will activate after payment is confirmed.", { plan: planName(checkout) }), { type: "success" });
        else if (switched) toast(t("Plan switched"), t("Your account moves to {plan} as soon as Stripe confirms the change.", { plan: planName(switched) }), { type: "success" });
        else toast(t("Subscription canceled"), t("It ends with the period you already paid for and is not billed again."), { type: "success" });
        url.searchParams.delete("checkout");
        url.searchParams.delete("switched");
        url.searchParams.delete("canceled");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }, [toast, t]);

    const addCredential = async () => {
        if (adding) return;
        setAdding(true);
        try {
            const res = await fetch("/api/credentials", { method: "POST" });
            const data = await res.json();
            const credential = createdCredential(data);
            if (data.error && typeof data.message === "string") {
                toast(t("Could not add a credential"), t.api(data.message), { type: "error" });
                setAdding(false);
                return;
            }
            if (!credential) throw new Error("create");
            setCredentials((prev) => [...prev, credential]);
            setFreshId(credential.id);
            const copied = await copyText(credential.value);
            toast(t("Credential added"), copied ? t("The new key is on your clipboard. Paste it into the plugin config, it is shown only once.") : t("Copy the new key from the list now, it is shown only once."), { type: "success" });
        } catch {
            toast(t("Could not add a credential"), t("Please try again."), { type: "error" });
        }
        setAdding(false);
    };

    const copyCredential = async (credential) => {
        const copied = await copyText(credential.value);
        if (copied) toast(t("Copied"), t("Credential copied to your clipboard."));
        else toast(t("Could not copy"), t("Show the value and copy it by hand."), { type: "error" });
    };

    const runConfirm = async () => {
        if (!confirm || confirmBusy) return;
        if (confirm.kind === "delete-account") {
            setConfirm(null);
            router.push("/app/account/delete");
            return;
        }
        const credential = confirm.credential;
        setConfirmBusy(true);
        try {
            const res = await fetch(`/api/credentials/${encodeURIComponent(credential.id)}`, { method: "DELETE" });
            const data = await res.json();
            if (data.error) throw new Error("delete");
            setCredentials((prev) => prev.filter((item) => item.id !== credential.id));
            toast(t("Credential deleted"), t("That key can no longer be used."));
            setConfirm(null);
        } catch {
            toast(t("Could not delete the credential"), t("Please try again."), { type: "error" });
        }
        setConfirmBusy(false);
    };

    const requestData = async () => {
        if (requesting) return;
        setRequesting(true);
        try {
            const res = await fetch("/api/account/export", { method: "POST" });
            const data = await res.json();
            if (data.error) {
                toast(t("Could not send the export"), t.api(data.message, "Please try again."), { type: "error" });
            } else {
                toast(t("Check your inbox"), t("Your data export is on its way."), { type: "success" });
            }
        } catch {
            toast(t("Could not send the export"), t("Please try again."), { type: "error" });
        }
        setRequesting(false);
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const isPro = profile ? isPaidPlan(profile.plan) : false;
    const planView = profile ? { plan: profile.plan, subscribed: profile.subscribed, grant: profile.grant, granted: profile.granted } : null;
    const endingNotice = planView && cancelAt && isPaidPlan(planView.subscribed) && !redundantSubscription(planView);
    const feeText = profile?.feePercent == null ? null : profile.feePercent === 0 ? t("No platform fee") : t("{percent} per sale", { percent: formatPercent(profile.feePercent) });
    const connection = pluginConnection(credentials);
    const connectionCopy = connectionText(t, connection);

    return (
        <main className={pageClass}>
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
                <div className="flex items-start justify-between gap-4">
                    <PageHeader
                        eyebrow={t("ACCOUNT")}
                        title={session?.user?.name || t("Your account")}
                        description={
                            profile ? (
                                <span className="font-mono text-xs text-white/35">{t("Ref. {id}", { id: profile.userId })}</span>
                            ) : profileFailed ? null : (
                                <Skeleton className="h-3 w-40" />
                            )
                        }
                    />
                    {session?.user?.image && (
                        <Image src={session.user.image} className="qs-fade h-14 w-14 shrink-0 rounded-full border border-white/[0.08] sm:h-[72px] sm:w-[72px]" alt="" width={72} height={72} />
                    )}
                </div>

                {profileFailed ? (
                    <ErrorState title={t("Your plan could not be loaded")} text={t("Check your connection and try again.")} onRetry={loadProfile} />
                ) : (
                    <Panel
                        label={t("PLAN")}
                        className="qs-rise mt-4"
                        actions={
                            profile && (
                                <Link href="/app/account/change-plan" className={isPro ? secondaryButton : primaryButton}>
                                    {isPro ? t("Manage plan") : t("See plans")}
                                    <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                                </Link>
                            )
                        }
                    >
                        {profile ? (
                            <div className="mt-3 flex flex-wrap items-center gap-3">
                                <span className="flex items-center gap-2 text-xl font-bold text-white">
                                    <FontAwesomeIcon icon={faGem} className={`text-sm ${isPro ? "text-purple-400" : "text-white/30"}`} aria-hidden="true" />
                                    {planLabelText(t, planView)}
                                </span>
                                {feeText && <Badge tone={isPro ? "pro" : "free"}>{feeText}</Badge>}
                            </div>
                        ) : (
                            <Skeleton className="mt-3 h-6 w-32" />
                        )}
                        <GrantNotice status={planView} cancelAt={cancelAt} className="mt-4" />
                        {endingNotice && (
                            <p className="qs-fade mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-200" role="status">
                                {planView.granted
                                    ? t("Your {plan} subscription is set to cancel. It stays active until {date}.", { plan: planName(planView.subscribed), date: planDate(t, cancelAt) })
                                    : t("Your {plan} plan is set to cancel. It stays active until {date}.", { plan: planName(planView.subscribed), date: planDate(t, cancelAt) })}
                            </p>
                        )}
                    </Panel>
                )}

                <BillingPanel index={1} />

                <Panel
                    label={t("PLUGIN")}
                    title={t("Credentials")}
                    description={t("API keys that connect your Minecraft server to quickshop. Treat them like passwords. A key is shown in full only once, when it is created.")}
                    className="qs-rise"
                    style={{ "--i": 1 }}
                    actions={
                        <button type="button" onClick={addCredential} disabled={adding || credentialsState !== "ready"} className={primaryButton}>
                            {adding ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />}
                            {adding ? t("Creating...") : t("New credential")}
                        </button>
                    }
                >
                    {credentialsState === "ready" && credentials.length > 0 && (
                        <p className="mt-5 flex flex-wrap items-center gap-2 text-sm font-medium" aria-live="polite">
                            <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[connection.state] ?? DOT.never}`} aria-hidden="true" />
                            <span className={connection.state === "connected" ? "text-emerald-300" : connection.state === "stale" ? "text-amber-300" : "text-white/60"}>
                                {connectionCopy.title}
                            </span>
                            {connectionCopy.detail && <span className="text-white/35">{connectionCopy.detail}</span>}
                        </p>
                    )}

                    <div className="mt-5">
                        {credentialsState === "loading" ? (
                            <div className="grid gap-2" aria-hidden="true">
                                <Skeleton className="h-[74px] w-full rounded-xl" />
                                <Skeleton className="h-[74px] w-full rounded-xl" />
                            </div>
                        ) : credentialsState === "error" ? (
                            <ErrorState title={t("Credentials could not be loaded")} text={t("Check your connection and try again.")} onRetry={loadCredentials} />
                        ) : credentials.length === 0 ? (
                            <EmptyState
                                icon={faKey}
                                title={t("No credentials yet")}
                                text={t("Create one and paste it into the plugin config on your server, together with your shop ID.")}
                            />
                        ) : (
                            <ul className="grid gap-2">
                                {credentials.map((credential, index) => (
                                    <CredentialRow
                                        key={credential.id}
                                        index={index}
                                        credential={credential}
                                        fresh={credential.id === freshId}
                                        onCopy={copyCredential}
                                        onDelete={(item) => setConfirm({ kind: "delete-credential", credential: item })}
                                    />
                                ))}
                            </ul>
                        )}
                    </div>
                </Panel>

                <ApiKeysPanel index={2} />

                <div className="qs-rise" style={{ "--i": 2 }}>
                    <GithubConnectionCard />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    <Panel
                        label={t("PRIVACY")}
                        title={t("Request your data")}
                        description={t("We email you a file with everything stored about your account on quickshop and quickpay: shops, products, orders, servers, websites, sales and purchases.")}
                        className="qs-rise flex flex-col"
                        style={{ "--i": 3 }}
                    >
                        <div className="mt-auto pt-6">
                            <button type="button" onClick={requestData} disabled={requesting} className={`${secondaryButton} w-full`}>
                                {requesting ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faFileExport} className="text-xs" aria-hidden="true" />}
                                {requesting ? t("Sending...") : t("Email me my data")}
                            </button>
                        </div>
                    </Panel>

                    <Panel
                        tone="danger"
                        label={t("DANGER ZONE")}
                        title={t("Delete account")}
                        description={t("Closes your quickpay and quickshop accounts for good. Your shops must be deleted first.")}
                        className="qs-rise flex flex-col"
                        style={{ "--i": 4 }}
                    >
                        <div className="mt-auto pt-6">
                            <button type="button" onClick={() => setConfirm({ kind: "delete-account" })} className={`${dangerButton} w-full`}>
                                <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                {t("Delete account")}
                            </button>
                        </div>
                    </Panel>
                </div>
            </div>

            <ConfirmDialog
                open={confirm?.kind === "delete-credential"}
                title={t("Delete this credential?")}
                confirmLabel={t("Delete credential")}
                cancelLabel={t("Keep it")}
                danger
                busy={confirmBusy}
                onConfirm={runConfirm}
                onCancel={() => setConfirm(null)}
            >
                {t("{id} stops working right away. Any server still using it can no longer deliver orders. This cannot be undone.", {
                    id: <span className="font-mono text-white">{confirm?.credential?.id}</span>,
                })}
            </ConfirmDialog>

            <ConfirmDialog
                open={confirm?.kind === "delete-account"}
                title={t("Delete your account?")}
                confirmLabel={t("Continue")}
                cancelLabel={t("Keep my account")}
                danger
                onConfirm={runConfirm}
                onCancel={() => setConfirm(null)}
            >
                {t("This closes both your {quickpay} and {quickshop} accounts. Your shops must be deleted first, and order and sales records are kept without your name or email. The next page lists what is removed and asks you to confirm once more.", {
                    quickpay: <b className="text-white">quickpay</b>,
                    quickshop: <b className="text-white">quickshop</b>,
                })}
            </ConfirmDialog>
        </main>
    );
}
