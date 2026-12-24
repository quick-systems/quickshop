"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useSession, signIn } from "next-auth/react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { shopPluginConnection } from "@/lib/plugin-status";
import { useToast } from "@/components/ToastContext";
import ConfirmDialog from "@/components/ConfirmDialog";
import useUnsavedGuard from "@/components/useUnsavedGuard";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCopy, faTrash, faStore, faPalette, faArrowRight, faSliders, faDownload, faPlug } from "@fortawesome/free-solid-svg-icons";
import CurrencySelect from "@/components/CurrencySelect";
import LanguagePicker from "@/components/i18n/LanguagePicker";
import LogoUpload from "@/components/LogoUpload";
import CustomDomainPanel from "@/components/dash/CustomDomainPanel";
import PaletteSwatches from "@/components/PaletteSwatches";
import { PreviewImage } from "@/components/PreviewGallery";
import { galleryPalettes, knownPalette, paletteCover } from "@/lib/gallery";
import { legalFetch } from "@/lib/legal-client";
import { Skeleton } from "@/components/Skeleton";
import { EmptyState, ErrorState, FieldError, PageHeader, Panel, RedirectingNotice, Switch, dangerButton, inputBase, pageClass, primaryButton, secondaryButton, smallButton } from "@/components/dash/ui";
import { MAX_NETWORK_ADDRESS, MAX_SHOP_NAME, changedSettings, settingsSnapshot, validateSettings } from "@/lib/shop-settings";
import { LINK_MAX, SEO_DESCRIPTION_MAX, SEO_FIELDS, SEO_TITLE_MAX, SERVER_DESCRIPTION_MAX, SERVER_FIELDS, SERVER_LINKS, changedSeo, seoSnapshot, validateSeo } from "@/lib/store-seo";
import { copyText } from "@/lib/clipboard";
import { createdCredential, usableForShop } from "@/lib/credential-view";
import { PLUGIN_CONFIG_PATH, PLUGIN_RELEASES_URL } from "@/lib/server-connect";
import { useT } from "@/components/i18n/I18nProvider";

const STATUS_STYLE = {
    connected: { box: "border-emerald-500/30 bg-emerald-500/5", dot: "bg-emerald-400", text: "text-emerald-300" },
    stale: { box: "border-amber-500/30 bg-amber-500/5", dot: "bg-amber-400", text: "text-amber-300" },
    never: { box: "border-white/[0.08] bg-white/5", dot: "bg-white/25", text: "text-white/70" },
    "no-key": { box: "border-white/[0.08] bg-white/5", dot: "bg-white/25", text: "text-white/70" },
};

const LINK_LABELS = { discord: "Discord", youtube: "YouTube", tiktok: "TikTok", x: "X" };

// The whole settings form: the general fields and the search and server details fields.
const formSnapshot = (shop) => ({ ...settingsSnapshot(shop), ...seoSnapshot(shop) });
const pick = (draft, keys) => Object.fromEntries(keys.map((key) => [key, draft[key]]));

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// The plugin's last contact as plugin-status words it ("5 minutes ago"), in the dashboard's language.
function pluginAgo(t, at) {
    const diff = Date.now() - at;
    if (diff < MINUTE) return t("just now");
    if (diff < HOUR) return t.n(Math.floor(diff / MINUTE), "{count} minute ago", "{count} minutes ago");
    if (diff < DAY) return t.n(Math.floor(diff / HOUR), "{count} hour ago", "{count} hours ago");
    return t.n(Math.floor(diff / DAY), "{count} day ago", "{count} days ago");
}

// shopPluginConnection's title and detail, by state, so they can be translated.
function connectionCopy(t, connection) {
    const ago = connection.lastPluginAt ? pluginAgo(t, connection.lastPluginAt) : "";
    if (connection.state === "no-key") {
        return {
            title: t("No API key yet"),
            detail: t("Create a key for this shop above, or one on your account page, then paste it into the plugin config."),
        };
    }
    if (connection.state === "stale") {
        return {
            title: t("Last contact {ago}", { ago }),
            detail: t("The plugin polls constantly, so a gap this long usually means the server is offline or the plugin is stopped."),
        };
    }
    if (connection.state === "connected") {
        return {
            title: t("Plugin connected, last seen {ago}", { ago }),
            detail: t("Your server is reaching quickshop and will pick up paid orders for this shop."),
        };
    }
    return {
        title: t("No plugin has connected yet"),
        detail: connection.detail
            ? t("Nothing has polled quickshop for this shop. Check shopId and apiKey in plugins/quickshop/config.yml, run /quickshop reload, then /quickshop test on your server.")
            : "",
    };
}

function SettingsSkeleton() {
    return (
        <div className="mt-8 flex flex-col gap-4" aria-hidden="true">
            {[0, 1, 2].map((index) => (
                <div key={index} className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                    <Skeleton className="h-2.5 w-24" />
                    <Skeleton className="mt-6 h-3.5 w-28" />
                    <Skeleton className="mt-3 h-11 w-full rounded-xl" />
                    <Skeleton className="mt-6 h-3.5 w-20" />
                    <Skeleton className="mt-3 h-11 w-full rounded-xl" />
                </div>
            ))}
        </div>
    );
}

export default function SetupShopPage() {
    const t = useT();
    const { data: session, status } = useSession();
    const { id } = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const formId = useId();

    const [shop, setShop] = useState(null);
    const [loadState, setLoadState] = useState("loading");
    const [retrying, setRetrying] = useState(false);
    const [draft, setDraft] = useState(formSnapshot(null));
    const [errors, setErrors] = useState({});
    const [themeResult, setThemeResult] = useState(null);
    const [saving, setSaving] = useState(false);
    const [credentials, setCredentials] = useState(null);
    const [shopKey, setShopKey] = useState(null);
    const [creatingKey, setCreatingKey] = useState(false);
    const [confirm, setConfirm] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [paletteSaving, setPaletteSaving] = useState(false);
    const saveRef = useRef(null);

    const themeMeta = themeResult?.id === shop?.theme ? themeResult : null;
    const changed = useMemo(() => (shop ? [...changedSettings(shop, draft), ...changedSeo(shop, draft)] : []), [shop, draft]);
    const dirty = changed.length > 0;
    const guard = useUnsavedGuard(dirty && !deleting);
    const connection = shop && credentials ? shopPluginConnection(shop.last_plugin_at, usableForShop(credentials, shop.id).length > 0) : null;

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    const loadShop = useCallback(async () => {
        try {
            const res = await fetch(`/api/shops/${id}`, { cache: "no-store" });
            const data = await res.json().catch(() => ({}));
            if (res.status === 404 || (data.error && res.status < 500 && res.status !== 429)) {
                setLoadState("missing");
                return;
            }
            if (!res.ok || data.error || !data.shop) throw new Error("shop");
            setShop(data.shop);
            setDraft(formSnapshot(data.shop));
            setLoadState("ready");
        } catch {
            setLoadState("error");
        } finally {
            setRetrying(false);
        }
    }, [id]);

    useEffect(() => {
        if (status !== "authenticated" || !session?.user?.email || !id) return;
        const timer = setTimeout(loadShop, 0);
        fetch("/api/credentials")
            .then((res) => res.json())
            .then((data) => {
                if (!data.error) setCredentials(data.credentials ?? []);
            })
            .catch(() => {});
        return () => clearTimeout(timer);
    }, [status, session?.user?.email, id, loadShop]);

    useEffect(() => {
        if (!shop?.theme) return;
        let active = true;
        fetch(`/api/themes/${encodeURIComponent(shop.theme)}`)
            .then((res) => res.json())
            .then((data) => {
                if (active && !data.error && data.theme) setThemeResult(data.theme);
            })
            .catch(() => {});
        return () => { active = false; };
    }, [shop?.theme]);

    const changePalette = useCallback(async (next) => {
        if (!shop || paletteSaving) return;
        const value = next === "default" ? null : next;
        if ((shop.themePalette ?? null) === value) return;
        const previous = shop.themePalette ?? null;
        setPaletteSaving(true);
        setShop((current) => ({ ...current, themePalette: value }));
        try {
            const res = await legalFetch(`/api/shops/${encodeURIComponent(shop.id)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ themePalette: value }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.error) throw new Error(data.message || "palette");
            setShop((current) => ({ ...current, themePalette: data.shop?.themePalette ?? null }));
            toast(t("Palette updated"), t("Your storefront uses the new colors now."), { type: "success" });
        } catch (error) {
            setShop((current) => ({ ...current, themePalette: previous }));
            toast(t("Could not change the palette"), error?.message && error.message !== "palette" ? t.api(error.message) : t("Please try again."), { type: "error" });
        }
        setPaletteSaving(false);
    }, [shop, paletteSaving, toast, t]);

    const update = (key) => (value) => {
        setDraft((prev) => ({ ...prev, [key]: value }));
        if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    };

    const save = useCallback(async () => {
        if (!shop?.id || saving) return;
        const found = { ...validateSettings(draft), ...validateSeo(draft) };
        setErrors(found);
        if (Object.keys(found).length) return;
        setSaving(true);
        try {
            const res = await fetch(`/api/shops/${shop.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: draft.name,
                    logo: draft.logo,
                    currency: draft.currency,
                    locale: draft.locale,
                    networkIp: draft.networkIp,
                    ...(changed.includes("seo") ? { seo: pick(draft, SEO_FIELDS) } : {}),
                    ...(changed.includes("server") ? { server: pick(draft, SERVER_FIELDS) } : {}),
                }),
            });
            const data = await res.json();
            if (data.error) {
                toast(t("Could not save"), t.api(data.message, "Please try again."), { type: "error" });
            } else {
                const next = { ...shop, ...data.shop, logo: data.shop?.logo ?? null, networkIp: data.shop?.networkIp ?? null };
                setShop(next);
                setDraft(formSnapshot(next));
                const msg = data.converted > 0
                    ? t.n(data.converted, "Prices converted to {currency} for {count} product.", "Prices converted to {currency} for {count} products.", { currency: next.currency })
                    : t("Your shop details are updated.");
                toast(t("Settings saved"), msg, { type: "success" });
            }
        } catch {
            toast(t("Could not save"), t("Please try again."), { type: "error" });
        }
        setSaving(false);
        setConfirm(null);
    }, [shop, saving, draft, changed, toast, t]);

    const requestSave = useCallback(() => {
        if (!dirty || saving) return;
        if (changed.includes("currency")) setConfirm({ kind: "currency" });
        else save();
    }, [dirty, saving, changed, save]);

    useEffect(() => {
        saveRef.current = requestSave;
    }, [requestSave]);

    useEffect(() => {
        const onKey = (event) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
                event.preventDefault();
                saveRef.current?.();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const deleteShop = async () => {
        if (!shop?.id || deleting) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/shops/${shop.id}`, { method: "DELETE" });
            const data = await res.json();
            if (!data.error) {
                toast(t("Shop deleted"), t("{name} and all its data are gone.", { name: shop.name }));
                router.push("/app");
                return;
            }
            toast(t("Could not delete the shop"), t.api(data.message, "Please try again."), { type: "error" });
        } catch {
            toast(t("Could not delete the shop"), t("Please try again."), { type: "error" });
        }
        setDeleting(false);
        setConfirm(null);
    };

    const copyShopId = async () => {
        if (await copyText(shop.id)) toast(t("Copied"), t("Shop ID copied to your clipboard."));
        else toast(t("Could not copy"), t("Select the ID and copy it by hand."), { type: "error" });
    };

    const createShopKey = async () => {
        if (!shop?.id || creatingKey) return;
        setCreatingKey(true);
        try {
            const res = await fetch("/api/credentials", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ shop_id: shop.id }),
            });
            const data = await res.json();
            if (data.error && typeof data.message === "string") {
                toast(t("Could not create a key"), t.api(data.message), { type: "error" });
                return;
            }
            const credential = createdCredential(data);
            if (!credential) throw new Error("create");
            setShopKey(credential);
            setCredentials((prev) => [...(prev ?? []), credential]);
            const copied = await copyText(credential.value);
            toast(t("Key created"), copied ? t("It is on your clipboard and works only for this shop. It is shown only once.") : t("Copy it now, it is shown only once."), { type: "success" });
        } catch {
            toast(t("Could not create a key"), t("Please try again."), { type: "error" });
        } finally {
            setCreatingKey(false);
        }
    };

    const copyShopKey = async () => {
        if (shopKey && (await copyText(shopKey.value))) toast(t("Copied"), t("Key copied to your clipboard."));
        else toast(t("Could not copy"), t("Select the key and copy it by hand."), { type: "error" });
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    if (loadState === "missing") {
        return (
            <main className={pageClass}>
                <div className="mx-auto w-full max-w-3xl">
                    <PageHeader back={{ href: "/app", label: t("Shops") }} eyebrow={t("SETTINGS")} title={t("Shop not found")} />
                    <div className="mt-8">
                        <EmptyState
                            icon={faStore}
                            title={t("This shop is not available")}
                            text={t("It may have been deleted, or you are no longer on its team.")}
                            action={<Link href="/app" className={primaryButton}>{t("Back to your shops")}</Link>}
                        />
                    </div>
                </div>
            </main>
        );
    }

    const nameId = `${formId}-name`;
    const ipId = `${formId}-ip`;
    const style = STATUS_STYLE[connection?.state] ?? STATUS_STYLE.never;
    const connectionText = connection ? connectionCopy(t, connection) : null;
    const productCount = shop?._count?.products ?? 0;

    return (
        <main className={`${pageClass} ${dirty ? "pb-32" : ""}`}>
            <div className="mx-auto w-full max-w-3xl">
                <PageHeader
                    back={{ href: `/app/shop/${id}`, label: t("Shop") }}
                    eyebrow={t("SETTINGS")}
                    title={shop?.name || (loadState === "loading" ? t("Shop settings") : t("Settings"))}
                    description={t("Name, logo, currency, language, domain and the server connection for this shop.")}
                />

                {loadState === "loading" ? (
                    <SettingsSkeleton />
                ) : loadState === "error" ? (
                    <div className="mt-8">
                        <ErrorState
                            title={t("Settings could not be loaded")}
                            text={t("Check your connection and try again.")}
                            retrying={retrying}
                            onRetry={() => {
                                setRetrying(true);
                                loadShop();
                            }}
                        />
                    </div>
                ) : (
                    <div className="mt-8 flex flex-col gap-4">
                        <Panel label={t("GENERAL")} className="qs-rise">
                            <form
                                id={formId}
                                noValidate
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    requestSave();
                                }}
                                className="mt-6 flex flex-col gap-6"
                            >
                                <div>
                                    <div className="flex items-baseline justify-between gap-3">
                                        <label htmlFor={nameId} className="text-sm font-bold text-white">{t("Shop name")}</label>
                                        <span className={`font-mono text-[11px] tabular-nums ${draft.name.length > MAX_SHOP_NAME - 8 ? "text-amber-300/80" : "text-white/25"}`} aria-hidden="true">
                                            {draft.name.length}/{MAX_SHOP_NAME}
                                        </span>
                                    </div>
                                    <input
                                        id={nameId}
                                        value={draft.name}
                                        maxLength={MAX_SHOP_NAME}
                                        onChange={(event) => update("name")(event.target.value)}
                                        placeholder={t("Shop name")}
                                        aria-invalid={Boolean(errors.name)}
                                        aria-describedby={errors.name ? `${nameId}-error` : undefined}
                                        className={`mt-3 ${inputBase} py-3 ${errors.name ? "border-red-500/50" : ""}`}
                                    />
                                    <FieldError id={`${nameId}-error`}>{errors.name && t.api(errors.name)}</FieldError>
                                </div>

                                <div>
                                    <p className="text-sm font-bold text-white">{t("Logo")}</p>
                                    <p className="mt-1 text-xs font-medium text-white/35">{t("Shown in your store header and on link previews.")}</p>
                                    <div className="mt-3">
                                        <LogoUpload
                                            value={draft.logo}
                                            onChange={update("logo")}
                                            kind="logos"
                                            shopId={id}
                                            onError={(msg) => toast(t("Upload failed"), msg, { type: "error" })}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <p className="text-sm font-bold text-white">{t("Currency")}</p>
                                    <div className="mt-3">
                                        <CurrencySelect value={draft.currency} onChange={update("currency")} />
                                    </div>
                                    <p className={`mt-2 text-xs font-medium ${changed.includes("currency") ? "text-amber-300/90" : "text-white/35"}`}>
                                        {changed.includes("currency")
                                            ? t.n(productCount, "Saving converts {count} product price from {from} to {to} at today's exchange rate.", "Saving converts {count} product prices from {from} to {to} at today's exchange rate.", { from: shop.currency, to: draft.currency })
                                            : t("Changing this converts all product prices at today's exchange rate.")}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-sm font-bold text-white">{t("Store language")}</p>
                                    <div className="mt-3">
                                        <LanguagePicker value={draft.locale} onChange={update("locale")} label={t("Store language")} variant="field" className="max-w-xs" />
                                    </div>
                                    <p className="mt-2 text-xs font-medium text-white/35">
                                        {t("Players see the store, cart and Stripe checkout in this language. Product names and descriptions stay as you write them.")}
                                    </p>
                                </div>

                                <div>
                                    <label htmlFor={ipId} className="text-sm font-bold text-white">{t("Network address")}</label>
                                    <input
                                        id={ipId}
                                        value={draft.networkIp}
                                        maxLength={MAX_NETWORK_ADDRESS}
                                        onChange={(event) => update("networkIp")(event.target.value)}
                                        placeholder="play.example.net"
                                        spellCheck={false}
                                        autoCapitalize="off"
                                        aria-invalid={Boolean(errors.networkIp)}
                                        aria-describedby={`${ipId}-help`}
                                        className={`mt-3 ${inputBase} py-3 font-mono`}
                                    />
                                    <FieldError id={`${ipId}-error`}>{errors.networkIp && t.api(errors.networkIp)}</FieldError>
                                    <p id={`${ipId}-help`} className="mt-2 text-xs font-medium text-white/35">
                                        {t("Public address of your whole network, the proxy players join. We ping it to show a live player count on your store. Leave blank to hide it.")}
                                    </p>
                                </div>
                            </form>
                        </Panel>

                        <Panel label={t("SEARCH AND SHARING")} className="qs-rise" style={{ "--i": 1 }}>
                            <div className="mt-6 flex flex-col gap-6">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <p id={`${formId}-index`} className="text-sm font-bold text-white">{t("Show this store in search engines")}</p>
                                        <p className="mt-1 text-xs font-medium text-white/35">
                                            {t("When off, search engines are asked not to list the store and it leaves the sitemaps. Players can still open it with its link.")}
                                        </p>
                                    </div>
                                    <Switch checked={draft.seoIndexing} onChange={update("seoIndexing")} aria-labelledby={`${formId}-index`} />
                                </div>
                                <p className="-mt-3 text-xs font-medium text-white/35">
                                    {t("Search engines list a store once it has at least one visible product and is connected to Stripe.")}
                                </p>

                                <div>
                                    <div className="flex items-baseline justify-between gap-3">
                                        <label htmlFor={`${formId}-seo-title`} className="text-sm font-bold text-white">{t("Search title")}</label>
                                        <span className="font-mono text-[11px] tabular-nums text-white/25" aria-hidden="true">{draft.seoTitle.length}/{SEO_TITLE_MAX}</span>
                                    </div>
                                    <input
                                        id={`${formId}-seo-title`}
                                        value={draft.seoTitle}
                                        maxLength={SEO_TITLE_MAX}
                                        onChange={(event) => update("seoTitle")(event.target.value)}
                                        placeholder={t("{shop} - Minecraft server store", { shop: draft.name || t("Shop name") })}
                                        aria-invalid={Boolean(errors.seoTitle)}
                                        aria-describedby={`${formId}-seo-title-help`}
                                        className={`mt-3 ${inputBase} py-3 ${errors.seoTitle ? "border-red-500/50" : ""}`}
                                    />
                                    <FieldError id={`${formId}-seo-title-error`}>{errors.seoTitle && t.api(errors.seoTitle)}</FieldError>
                                    <p id={`${formId}-seo-title-help`} className="mt-2 text-xs font-medium text-white/35">
                                        {t("The title in search results and link previews. Leave it empty to use the shop name.")}
                                    </p>
                                </div>

                                <div>
                                    <div className="flex items-baseline justify-between gap-3">
                                        <label htmlFor={`${formId}-seo-description`} className="text-sm font-bold text-white">{t("Search description")}</label>
                                        <span className="font-mono text-[11px] tabular-nums text-white/25" aria-hidden="true">{draft.seoDescription.length}/{SEO_DESCRIPTION_MAX}</span>
                                    </div>
                                    <textarea
                                        id={`${formId}-seo-description`}
                                        value={draft.seoDescription}
                                        maxLength={SEO_DESCRIPTION_MAX}
                                        rows={3}
                                        onChange={(event) => update("seoDescription")(event.target.value)}
                                        aria-invalid={Boolean(errors.seoDescription)}
                                        aria-describedby={`${formId}-seo-description-help`}
                                        className={`mt-3 ${inputBase} py-3 ${errors.seoDescription ? "border-red-500/50" : ""}`}
                                    />
                                    <FieldError id={`${formId}-seo-description-error`}>{errors.seoDescription && t.api(errors.seoDescription)}</FieldError>
                                    <p id={`${formId}-seo-description-help`} className="mt-2 text-xs font-medium text-white/35">
                                        {t("Shown under the title in search results. Leave it empty to use your server description or a summary of your categories.")}
                                    </p>
                                </div>

                                {shop.custom_domain ? (
                                    <div>
                                        <label htmlFor={`${formId}-preferred`} className="text-sm font-bold text-white">{t("Preferred address")}</label>
                                        <select
                                            id={`${formId}-preferred`}
                                            value={draft.preferredDomain}
                                            disabled={shop.owned === false}
                                            onChange={(event) => update("preferredDomain")(event.target.value)}
                                            aria-describedby={`${formId}-preferred-help`}
                                            className={`mt-3 ${inputBase} py-3`}
                                        >
                                            <option value="custom">{shop.custom_domain}</option>
                                            <option value="hosted">{t("The quickshop address of this store")}</option>
                                        </select>
                                        <p id={`${formId}-preferred-help`} className="mt-2 text-xs font-medium text-white/35">
                                            {t("Search engines index this address. The other one stays open for players and points search engines here.")}
                                        </p>
                                    </div>
                                ) : null}
                            </div>
                        </Panel>

                        <Panel label={t("SERVER DETAILS")} className="qs-rise" style={{ "--i": 1 }}>
                            <div className="mt-6 flex flex-col gap-6">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <p id={`${formId}-server-show`} className="text-sm font-bold text-white">{t("Show server details on the store")}</p>
                                        <p className="mt-1 text-xs font-medium text-white/35">
                                            {t("Players and search engines see what you fill in below on your store page. Never put private addresses, keys or passwords here.")}
                                        </p>
                                    </div>
                                    <Switch checked={draft.showServerDetails} onChange={update("showServerDetails")} aria-labelledby={`${formId}-server-show`} />
                                </div>

                                <div>
                                    <div className="flex items-baseline justify-between gap-3">
                                        <label htmlFor={`${formId}-server-description`} className="text-sm font-bold text-white">{t("Server description")}</label>
                                        <span className="font-mono text-[11px] tabular-nums text-white/25" aria-hidden="true">{draft.serverDescription.length}/{SERVER_DESCRIPTION_MAX}</span>
                                    </div>
                                    <textarea
                                        id={`${formId}-server-description`}
                                        value={draft.serverDescription}
                                        maxLength={SERVER_DESCRIPTION_MAX}
                                        rows={4}
                                        onChange={(event) => update("serverDescription")(event.target.value)}
                                        aria-invalid={Boolean(errors.serverDescription)}
                                        className={`mt-3 ${inputBase} py-3 ${errors.serverDescription ? "border-red-500/50" : ""}`}
                                    />
                                    <FieldError id={`${formId}-server-description-error`}>{errors.serverDescription && t.api(errors.serverDescription)}</FieldError>
                                </div>

                                {[
                                    { key: "gameModes", label: t("Game modes"), placeholder: "Survival, SkyBlock, BedWars", help: t("Separate them with commas.") },
                                    { key: "versions", label: t("Versions"), placeholder: "1.8 - 1.21", help: null },
                                    { key: "languages", label: t("Languages"), placeholder: "English, Polski", help: t("Separate them with commas.") },
                                ].map((field) => (
                                    <div key={field.key}>
                                        <label htmlFor={`${formId}-${field.key}`} className="text-sm font-bold text-white">{field.label}</label>
                                        <input
                                            id={`${formId}-${field.key}`}
                                            value={draft[field.key]}
                                            onChange={(event) => update(field.key)(event.target.value)}
                                            placeholder={field.placeholder}
                                            aria-invalid={Boolean(errors[field.key])}
                                            className={`mt-3 ${inputBase} py-3 ${errors[field.key] ? "border-red-500/50" : ""}`}
                                        />
                                        <FieldError id={`${formId}-${field.key}-error`}>{errors[field.key] && t.api(errors[field.key])}</FieldError>
                                        {field.help ? <p className="mt-2 text-xs font-medium text-white/35">{field.help}</p> : null}
                                    </div>
                                ))}

                                <div>
                                    <p className="text-sm font-bold text-white">{t("Links")}</p>
                                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                        {SERVER_LINKS.map((key) => (
                                            <div key={key}>
                                                <label htmlFor={`${formId}-link-${key}`} className="text-xs font-semibold text-white/65">{LINK_LABELS[key] ?? t("Website")}</label>
                                                <input
                                                    id={`${formId}-link-${key}`}
                                                    type="url"
                                                    inputMode="url"
                                                    value={draft[`link_${key}`]}
                                                    maxLength={LINK_MAX}
                                                    onChange={(event) => update(`link_${key}`)(event.target.value)}
                                                    placeholder="https://"
                                                    spellCheck={false}
                                                    autoCapitalize="off"
                                                    aria-invalid={Boolean(errors[`link_${key}`])}
                                                    className={`mt-2 ${inputBase} py-2.5 font-mono ${errors[`link_${key}`] ? "border-red-500/50" : ""}`}
                                                />
                                                <FieldError id={`${formId}-link-${key}-error`}>{errors[`link_${key}`] && t.api(errors[`link_${key}`])}</FieldError>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </Panel>

                        <Panel label={t("THEME")} className="qs-rise" style={{ "--i": 1 }}>
                            {shop.theme ? (
                                <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
                                    <div className="w-full shrink-0 overflow-hidden rounded-xl border border-white/[0.08] sm:w-44">
                                        {themeMeta ? (
                                            <PreviewImage
                                                item={paletteCover(themeMeta, knownPalette(themeMeta, shop.themePalette)) ?? themeMeta.previews?.[0] ?? (themeMeta.image ? { url: themeMeta.image, width: 1440, height: 900 } : null)}
                                                alt={t("{name} preview", { name: themeMeta.name })}
                                                sizes="176px"
                                            />
                                        ) : (
                                            <Skeleton className="aspect-[16/10] w-full rounded-none" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-base font-bold text-white">{themeMeta?.name || shop.theme}</p>
                                        {themeMeta?.author && <p className="mt-1 truncate text-sm font-medium text-white/40">{t("by {author}", { author: themeMeta.author })}</p>}
                                        <p className="mt-1 font-mono text-xs text-white/25">{shop.theme}</p>
                                        {themeMeta && galleryPalettes(themeMeta).length > 1 && shop.owned !== false && !themeMeta.locked && (
                                            <PaletteSwatches
                                                palettes={galleryPalettes(themeMeta)}
                                                value={knownPalette(themeMeta, shop.themePalette)}
                                                onChange={changePalette}
                                                className={`mt-3 ${paletteSaving ? "pointer-events-none opacity-60" : ""}`}
                                            />
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-2 self-start sm:self-center">
                                        <Link href={`/app/shop/${id}/look`} className={secondaryButton}>
                                            <FontAwesomeIcon icon={faSliders} className="text-xs" aria-hidden="true" />
                                            {t("Customize look")}
                                        </Link>
                                        <Link href="/app/themes" className={secondaryButton}>
                                            <FontAwesomeIcon icon={faPalette} className="text-xs" aria-hidden="true" />
                                            {t("Change theme")}
                                        </Link>
                                    </div>
                                </div>
                            ) : (
                                <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                                    <p className="text-sm font-medium text-white/55">
                                        {shop.onboarding_completed
                                            ? t("Your store is live with the default look. Pick a theme from the store to change it.")
                                            : t("Pick a theme from the store before your shop goes live.")}
                                    </p>
                                    <Link href="/app/themes" className={primaryButton}>
                                        {t("Open theme store")}
                                        <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                                    </Link>
                                </div>
                            )}
                        </Panel>

                        <CustomDomainPanel shopId={shop.id} index={2} />

                        <Panel
                            label={t("CONNECTING YOUR SERVER")}
                            className="qs-rise"
                            style={{ "--i": 3 }}
                            description={t("Paid items are handed out by the quickshop plugin on your Minecraft server. The guide takes you through it with a live check.")}
                            actions={
                                <Link href={`/app/shop/${shop.id}/servers/connect`} className={connection?.state === "connected" ? secondaryButton : primaryButton}>
                                    <FontAwesomeIcon icon={faPlug} className="text-xs" aria-hidden="true" />
                                    {t("Open the guide")}
                                </Link>
                            }
                        >
                            <ol className="mt-6 flex flex-col gap-4">
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-400" aria-hidden="true">01</span>
                                    <div className="min-w-0 text-sm font-medium text-white/55">
                                        {t("Download the plugin, put the jar in your server's plugins folder and start the server once.")}
                                        <div className="mt-2">
                                            <a href={PLUGIN_RELEASES_URL} target="_blank" rel="noopener noreferrer" className={smallButton}>
                                                <FontAwesomeIcon icon={faDownload} aria-hidden="true" />
                                                {t("Download the plugin")}
                                            </a>
                                        </div>
                                    </div>
                                </li>
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-400" aria-hidden="true">02</span>
                                    <div className="min-w-0 text-sm font-medium text-white/55">
                                        {t("Create a key that works only for this shop, or use a key from {account}.", {
                                            account: (
                                                <Link href="/app/account" className="font-bold text-purple-400 underline-offset-4 transition-colors duration-200 hover:text-white hover:underline">
                                                    {t("your account")}
                                                </Link>
                                            ),
                                        })}
                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                            {shopKey ? (
                                                <>
                                                    <code className="break-all rounded-lg border border-white/[0.08] bg-white/5 px-2.5 py-1.5 font-mono text-xs text-white">{shopKey.value}</code>
                                                    <button type="button" onClick={copyShopKey} className={smallButton}>
                                                        <FontAwesomeIcon icon={faCopy} aria-hidden="true" />
                                                        {t("Copy")}
                                                    </button>
                                                </>
                                            ) : (
                                                <button type="button" onClick={createShopKey} disabled={creatingKey} className={smallButton}>
                                                    {creatingKey ? t("Creating...") : t("Create a key for this shop")}
                                                </button>
                                            )}
                                        </div>
                                        {shopKey && <p className="mt-2 text-xs text-amber-300/80">{t("Copy it now. The full key is shown only once.")}</p>}
                                    </div>
                                </li>
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-400" aria-hidden="true">03</span>
                                    <div className="min-w-0 text-sm font-medium text-white/55">
                                        {t("Copy this shop ID:")}
                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                            <code className="break-all rounded-lg border border-white/[0.08] bg-white/5 px-2.5 py-1.5 font-mono text-xs text-white">{shop.id}</code>
                                            <button type="button" onClick={copyShopId} className={smallButton}>
                                                <FontAwesomeIcon icon={faCopy} aria-hidden="true" />
                                                {t("Copy ID")}
                                            </button>
                                        </div>
                                    </div>
                                </li>
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-400" aria-hidden="true">04</span>
                                    <p className="text-sm font-medium text-white/55">
                                        {t("Paste both into {path} as shopId and apiKey, then run {command}.", {
                                            path: <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-white/80">{PLUGIN_CONFIG_PATH}</code>,
                                            command: <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-purple-300">/quickshop reload</code>,
                                        })}
                                    </p>
                                </li>
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-400" aria-hidden="true">05</span>
                                    <p className="text-sm font-medium text-white/55">
                                        {t("Run {command} in game to check the connection. The status below updates once the plugin reaches us.", {
                                            command: <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-purple-300">/quickshop test</code>,
                                        })}
                                    </p>
                                </li>
                            </ol>

                            {connection ? (
                                <div className={`qs-fade mt-6 flex items-start gap-3 rounded-xl border p-4 ${style.box}`} role="status">
                                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`} aria-hidden="true" />
                                    <span className="min-w-0">
                                        <span className={`block text-sm font-bold ${style.text}`}>{connectionText.title}</span>
                                        {connectionText.detail && <span className="mt-1 block text-sm font-medium text-white/40">{connectionText.detail}</span>}
                                    </span>
                                </div>
                            ) : (
                                <Skeleton className="mt-6 h-16 w-full rounded-xl" />
                            )}
                            <Link href={`/app/shop/${shop.id}/servers`} className={`${smallButton} mt-4`}>
                                {t("See every server and its last heartbeat")}
                                <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" aria-hidden="true" />
                            </Link>
                        </Panel>

                        {shop.owned !== false && (
                            <Panel tone="danger" label={t("DANGER ZONE")} className="qs-rise" style={{ "--i": 4 }}>
                                <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0">
                                        <h2 className="text-lg font-bold text-white">{t("Delete shop")}</h2>
                                        <p className="mt-2 text-sm font-medium text-white/45">
                                            {t("Permanently removes this shop and every product, promo code, order and uploaded image. Orders with an open dispute, and paid orders that are not delivered or refunded, must be settled first.")}
                                        </p>
                                    </div>
                                    <button type="button" onClick={() => setConfirm({ kind: "delete" })} className={`${dangerButton} self-start sm:self-center`}>
                                        <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                        {t("Delete shop")}
                                    </button>
                                </div>
                            </Panel>
                        )}
                    </div>
                )}
            </div>

            {shop && (
                <div
                    className={`fixed inset-x-0 bottom-[var(--qs-consent-h,0px)] z-[900] px-4 pb-4 transition-[opacity,transform] duration-300 motion-reduce:transition-none qs-dash-pad-wide ${
                        dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
                    }`}
                    aria-hidden={!dirty}
                >
                    <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-500/30 bg-[#141416]/95 p-3 pl-5 shadow-2xl backdrop-blur">
                        <p className="text-sm font-bold text-white" role="status">
                            {dirty ? t("Unsaved changes ({count})", { count: changed.length }) : t("All changes saved")}
                            <span className="ml-2 hidden font-mono text-[11px] font-medium text-white/40 sm:inline">Ctrl+S</span>
                        </p>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                tabIndex={dirty ? 0 : -1}
                                onClick={() => {
                                    setDraft(formSnapshot(shop));
                                    setErrors({});
                                }}
                                disabled={saving}
                                className={secondaryButton}
                            >
                                {t("Discard")}
                            </button>
                            <button type="submit" form={formId} tabIndex={dirty ? 0 : -1} disabled={saving} className={primaryButton}>
                                {saving && <span className="loader-sm" aria-hidden="true" />}
                                {saving ? t("Saving") : t("Save changes")}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={confirm?.kind === "currency"}
                title={t("Switch to {currency}?", { currency: draft.currency })}
                confirmLabel={t("Convert and save")}
                cancelLabel={t("Cancel")}
                busy={saving}
                onConfirm={save}
                onCancel={() => setConfirm(null)}
            >
                {productCount > 0 ? (
                    t.n(
                        productCount,
                        "All {count} product price, and any original prices, are converted from {from} to {to} at today's exchange rate and rounded to {unit}. Players see the new prices right away. Past orders keep their original currency.",
                        "All {count} product prices, and any original prices, are converted from {from} to {to} at today's exchange rate and rounded to {unit}. Players see the new prices right away. Past orders keep their original currency.",
                        { count: <b className="text-white">{productCount}</b>, from: shop?.currency, to: draft.currency, unit: draft.currency === "JPY" ? t("whole yen") : t("cents") }
                    )
                ) : (
                    t("New products will be priced in {currency}. Past orders keep their original currency.", { currency: draft.currency })
                )}{" "}
                {t("This also converts option prices, fixed sale prices, fixed amount codes, minimum carts and the monthly goal.")}
            </ConfirmDialog>

            <ConfirmDialog
                open={confirm?.kind === "delete"}
                title={t("Delete this shop?")}
                confirmLabel={t("Delete shop")}
                cancelLabel={t("Keep it")}
                danger
                busy={deleting}
                onConfirm={deleteShop}
                onCancel={() => setConfirm(null)}
            >
                {t("{name}, along with every product, promo code, order and uploaded image, will be permanently removed. This cannot be undone.", {
                    name: <b className="text-white">{shop?.name}</b>,
                })}
            </ConfirmDialog>

            <ConfirmDialog
                open={Boolean(guard.leaving)}
                title={t("Leave without saving?")}
                confirmLabel={t("Leave")}
                cancelLabel={t("Stay")}
                danger
                onConfirm={guard.leave}
                onCancel={guard.stay}
            >
                {t("Your changes to this shop are not saved yet.")}
            </ConfirmDialog>
        </main>
    );
}
