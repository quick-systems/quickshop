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
import { faCopy, faTrash, faStore, faPalette, faArrowRight, faSliders } from "@fortawesome/free-solid-svg-icons";
import CurrencySelect from "@/components/CurrencySelect";
import LanguageSelect from "@/components/LanguageSelect";
import LogoUpload from "@/components/LogoUpload";
import CustomDomainPanel from "@/components/dash/CustomDomainPanel";
import PaletteSwatches from "@/components/PaletteSwatches";
import { PreviewImage } from "@/components/PreviewGallery";
import { galleryPalettes, knownPalette, paletteCover } from "@/lib/gallery";
import { legalFetch } from "@/lib/legal-client";
import { Skeleton } from "@/components/Skeleton";
import { EmptyState, ErrorState, FieldError, PageHeader, Panel, RedirectingNotice, dangerButton, inputBase, pageClass, primaryButton, secondaryButton, smallButton } from "@/components/dash/ui";
import { MAX_NETWORK_ADDRESS, MAX_SHOP_NAME, changedSettings, settingsSnapshot, validateSettings } from "@/lib/shop-settings";
import { copyText } from "@/lib/clipboard";
import { createdCredential, usableForShop } from "@/lib/credential-view";

const STATUS_STYLE = {
    connected: { box: "border-emerald-500/30 bg-emerald-500/5", dot: "bg-emerald-400", text: "text-emerald-300" },
    stale: { box: "border-amber-500/30 bg-amber-500/5", dot: "bg-amber-400", text: "text-amber-300" },
    never: { box: "border-white/[0.08] bg-white/5", dot: "bg-white/25", text: "text-white/70" },
    "no-key": { box: "border-white/[0.08] bg-white/5", dot: "bg-white/25", text: "text-white/70" },
};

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
    const { data: session, status } = useSession();
    const { id } = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const formId = useId();

    const [shop, setShop] = useState(null);
    const [loadState, setLoadState] = useState("loading");
    const [retrying, setRetrying] = useState(false);
    const [draft, setDraft] = useState(settingsSnapshot(null));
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
    const changed = useMemo(() => (shop ? changedSettings(shop, draft) : []), [shop, draft]);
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
            setDraft(settingsSnapshot(data.shop));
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
            toast("Palette updated", "Your storefront uses the new colors now.", { type: "success" });
        } catch (error) {
            setShop((current) => ({ ...current, themePalette: previous }));
            toast("Could not change the palette", error?.message && error.message !== "palette" ? error.message : "Please try again.", { type: "error" });
        }
        setPaletteSaving(false);
    }, [shop, paletteSaving, toast]);

    const update = (key) => (value) => {
        setDraft((prev) => ({ ...prev, [key]: value }));
        if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    };

    const save = useCallback(async () => {
        if (!shop?.id || saving) return;
        const found = validateSettings(draft);
        setErrors(found);
        if (Object.keys(found).length) return;
        setSaving(true);
        try {
            const res = await fetch(`/api/shops/${shop.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: draft.name, logo: draft.logo, currency: draft.currency, locale: draft.locale, networkIp: draft.networkIp }),
            });
            const data = await res.json();
            if (data.error) {
                toast("Could not save", data.message || "Please try again.", { type: "error" });
            } else {
                const next = { ...shop, ...data.shop, logo: data.shop?.logo ?? null, networkIp: data.shop?.networkIp ?? null };
                setShop(next);
                setDraft(settingsSnapshot(next));
                const msg = data.converted > 0
                    ? `Prices converted to ${next.currency} for ${data.converted} product${data.converted === 1 ? "" : "s"}.`
                    : "Your shop details are updated.";
                toast("Settings saved", msg, { type: "success" });
            }
        } catch {
            toast("Could not save", "Please try again.", { type: "error" });
        }
        setSaving(false);
        setConfirm(null);
    }, [shop, saving, draft, toast]);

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
                toast("Shop deleted", `${shop.name} and all its data are gone.`);
                router.push("/app");
                return;
            }
            toast("Could not delete the shop", data.message || "Please try again.", { type: "error" });
        } catch {
            toast("Could not delete the shop", "Please try again.", { type: "error" });
        }
        setDeleting(false);
        setConfirm(null);
    };

    const copyShopId = async () => {
        if (await copyText(shop.id)) toast("Copied", "Shop ID copied to your clipboard.");
        else toast("Could not copy", "Select the ID and copy it by hand.", { type: "error" });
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
                toast("Could not create a key", data.message, { type: "error" });
                return;
            }
            const credential = createdCredential(data);
            if (!credential) throw new Error("create");
            setShopKey(credential);
            setCredentials((prev) => [...(prev ?? []), credential]);
            const copied = await copyText(credential.value);
            toast("Key created", copied ? "It is on your clipboard and works only for this shop. It is shown only once." : "Copy it now, it is shown only once.", { type: "success" });
        } catch {
            toast("Could not create a key", "Please try again.", { type: "error" });
        } finally {
            setCreatingKey(false);
        }
    };

    const copyShopKey = async () => {
        if (shopKey && (await copyText(shopKey.value))) toast("Copied", "Key copied to your clipboard.");
        else toast("Could not copy", "Select the key and copy it by hand.", { type: "error" });
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    if (loadState === "missing") {
        return (
            <main className={pageClass}>
                <div className="mx-auto w-full max-w-3xl">
                    <PageHeader back={{ href: "/app", label: "Shops" }} eyebrow="SETTINGS" title="Shop not found" />
                    <div className="mt-8">
                        <EmptyState
                            icon={faStore}
                            title="This shop is not available"
                            text="It may have been deleted, or you are no longer on its team."
                            action={<Link href="/app" className={primaryButton}>Back to your shops</Link>}
                        />
                    </div>
                </div>
            </main>
        );
    }

    const nameId = `${formId}-name`;
    const ipId = `${formId}-ip`;
    const style = STATUS_STYLE[connection?.state] ?? STATUS_STYLE.never;
    const productCount = shop?._count?.products ?? 0;

    return (
        <main className={`${pageClass} ${dirty ? "pb-32" : ""}`}>
            <div className="mx-auto w-full max-w-3xl">
                <PageHeader
                    back={{ href: `/app/shop/${id}`, label: "Shop" }}
                    eyebrow="SETTINGS"
                    title={shop?.name || (loadState === "loading" ? "Shop settings" : "Settings")}
                    description="Name, logo, currency, language, domain and the server connection for this shop."
                />

                {loadState === "loading" ? (
                    <SettingsSkeleton />
                ) : loadState === "error" ? (
                    <div className="mt-8">
                        <ErrorState
                            title="Settings could not be loaded"
                            text="Check your connection and try again."
                            retrying={retrying}
                            onRetry={() => {
                                setRetrying(true);
                                loadShop();
                            }}
                        />
                    </div>
                ) : (
                    <div className="mt-8 flex flex-col gap-4">
                        <Panel label="GENERAL" className="qs-rise">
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
                                        <label htmlFor={nameId} className="text-sm font-bold text-white">Shop name</label>
                                        <span className={`font-mono text-[11px] tabular-nums ${draft.name.length > MAX_SHOP_NAME - 8 ? "text-amber-300/80" : "text-white/25"}`} aria-hidden="true">
                                            {draft.name.length}/{MAX_SHOP_NAME}
                                        </span>
                                    </div>
                                    <input
                                        id={nameId}
                                        value={draft.name}
                                        maxLength={MAX_SHOP_NAME}
                                        onChange={(event) => update("name")(event.target.value)}
                                        placeholder="Shop name"
                                        aria-invalid={Boolean(errors.name)}
                                        aria-describedby={errors.name ? `${nameId}-error` : undefined}
                                        className={`mt-3 ${inputBase} py-3 ${errors.name ? "border-red-500/50" : ""}`}
                                    />
                                    <FieldError id={`${nameId}-error`}>{errors.name}</FieldError>
                                </div>

                                <div>
                                    <p className="text-sm font-bold text-white">Logo</p>
                                    <p className="mt-1 text-xs font-medium text-white/35">Shown in your store header and on link previews.</p>
                                    <div className="mt-3">
                                        <LogoUpload
                                            value={draft.logo}
                                            onChange={update("logo")}
                                            kind="logos"
                                            shopId={id}
                                            onError={(msg) => toast("Upload failed", msg, { type: "error" })}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <p className="text-sm font-bold text-white">Currency</p>
                                    <div className="mt-3">
                                        <CurrencySelect value={draft.currency} onChange={update("currency")} />
                                    </div>
                                    <p className={`mt-2 text-xs font-medium ${changed.includes("currency") ? "text-amber-300/90" : "text-white/35"}`}>
                                        {changed.includes("currency")
                                            ? `Saving converts ${productCount} product price${productCount === 1 ? "" : "s"} from ${shop.currency} to ${draft.currency} at today's exchange rate.`
                                            : "Changing this converts all product prices at today's exchange rate."}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-sm font-bold text-white">Store language</p>
                                    <div className="mt-3">
                                        <LanguageSelect value={draft.locale} onChange={update("locale")} />
                                    </div>
                                    <p className="mt-2 text-xs font-medium text-white/35">
                                        Players see the store, cart and Stripe checkout in this language. Product names and descriptions stay as you write them.
                                    </p>
                                </div>

                                <div>
                                    <label htmlFor={ipId} className="text-sm font-bold text-white">Network address</label>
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
                                    <FieldError id={`${ipId}-error`}>{errors.networkIp}</FieldError>
                                    <p id={`${ipId}-help`} className="mt-2 text-xs font-medium text-white/35">
                                        Public address of your whole network, the proxy players join. We ping it to show a live player count on your store. Leave blank to hide it.
                                    </p>
                                </div>
                            </form>
                        </Panel>

                        <Panel label="THEME" className="qs-rise" style={{ "--i": 1 }}>
                            {shop.theme ? (
                                <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
                                    <div className="w-full shrink-0 overflow-hidden rounded-xl border border-white/[0.08] sm:w-44">
                                        {themeMeta ? (
                                            <PreviewImage
                                                item={paletteCover(themeMeta, knownPalette(themeMeta, shop.themePalette)) ?? themeMeta.previews?.[0] ?? (themeMeta.image ? { url: themeMeta.image, width: 1440, height: 900 } : null)}
                                                alt={`${themeMeta.name} preview`}
                                                sizes="176px"
                                            />
                                        ) : (
                                            <Skeleton className="aspect-[16/10] w-full rounded-none" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-base font-bold text-white">{themeMeta?.name || shop.theme}</p>
                                        {themeMeta?.author && <p className="mt-1 truncate text-sm font-medium text-white/40">by {themeMeta.author}</p>}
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
                                            Customize look
                                        </Link>
                                        <Link href="/app/themes" className={secondaryButton}>
                                            <FontAwesomeIcon icon={faPalette} className="text-xs" aria-hidden="true" />
                                            Change theme
                                        </Link>
                                    </div>
                                </div>
                            ) : (
                                <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                                    <p className="text-sm font-medium text-white/55">
                                        {shop.onboarding_completed
                                            ? "Your store is live with the default look. Pick a theme from the store to change it."
                                            : "Pick a theme from the store before your shop goes live."}
                                    </p>
                                    <Link href="/app/themes" className={primaryButton}>
                                        Open theme store
                                        <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                                    </Link>
                                </div>
                            )}
                        </Panel>

                        <CustomDomainPanel shopId={shop.id} index={2} />

                        <Panel label="CONNECTING YOUR SERVER" className="qs-rise" style={{ "--i": 3 }}>
                            <ol className="mt-6 flex flex-col gap-4">
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-400" aria-hidden="true">01</span>
                                    <div className="min-w-0 text-sm font-medium text-white/55">
                                        Create a key that works only for this shop, or use a key from{" "}
                                        <Link href="/app/account" className="font-bold text-purple-400 underline-offset-4 transition-colors duration-200 hover:text-white hover:underline">
                                            your account
                                        </Link>
                                        .
                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                            {shopKey ? (
                                                <>
                                                    <code className="break-all rounded-lg border border-white/[0.08] bg-white/5 px-2.5 py-1.5 font-mono text-xs text-white">{shopKey.value}</code>
                                                    <button type="button" onClick={copyShopKey} className={smallButton}>
                                                        <FontAwesomeIcon icon={faCopy} aria-hidden="true" />
                                                        Copy
                                                    </button>
                                                </>
                                            ) : (
                                                <button type="button" onClick={createShopKey} disabled={creatingKey} className={smallButton}>
                                                    {creatingKey ? "Creating..." : "Create a key for this shop"}
                                                </button>
                                            )}
                                        </div>
                                        {shopKey && <p className="mt-2 text-xs text-amber-300/80">Copy it now. The full key is shown only once.</p>}
                                    </div>
                                </li>
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-400" aria-hidden="true">02</span>
                                    <div className="min-w-0 text-sm font-medium text-white/55">
                                        Copy this shop ID:
                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                            <code className="break-all rounded-lg border border-white/[0.08] bg-white/5 px-2.5 py-1.5 font-mono text-xs text-white">{shop.id}</code>
                                            <button type="button" onClick={copyShopId} className={smallButton}>
                                                <FontAwesomeIcon icon={faCopy} aria-hidden="true" />
                                                Copy ID
                                            </button>
                                        </div>
                                    </div>
                                </li>
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-400" aria-hidden="true">03</span>
                                    <p className="text-sm font-medium text-white/55">Paste both into the plugin config file on your Minecraft server, then restart it.</p>
                                </li>
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-400" aria-hidden="true">04</span>
                                    <p className="text-sm font-medium text-white/55">
                                        Run <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-purple-300">/quickshop test</code> in game to check the connection. The status below updates once the plugin reaches us.
                                    </p>
                                </li>
                            </ol>

                            {connection ? (
                                <div className={`qs-fade mt-6 flex items-start gap-3 rounded-xl border p-4 ${style.box}`} role="status">
                                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`} aria-hidden="true" />
                                    <span className="min-w-0">
                                        <span className={`block text-sm font-bold ${style.text}`}>{connection.title}</span>
                                        {connection.detail && <span className="mt-1 block text-sm font-medium text-white/40">{connection.detail}</span>}
                                    </span>
                                </div>
                            ) : (
                                <Skeleton className="mt-6 h-16 w-full rounded-xl" />
                            )}
                        </Panel>

                        {shop.owned !== false && (
                            <Panel tone="danger" label="DANGER ZONE" className="qs-rise" style={{ "--i": 4 }}>
                                <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0">
                                        <h2 className="text-lg font-bold text-white">Delete shop</h2>
                                        <p className="mt-2 text-sm font-medium text-white/45">
                                            Permanently removes this shop and every product, promo code, order and uploaded image. Orders with an open dispute, and paid orders that are not delivered or refunded, must be settled first.
                                        </p>
                                    </div>
                                    <button type="button" onClick={() => setConfirm({ kind: "delete" })} className={`${dangerButton} self-start sm:self-center`}>
                                        <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                        Delete shop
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
                            {dirty ? `Unsaved changes (${changed.length})` : "All changes saved"}
                            <span className="ml-2 hidden font-mono text-[11px] font-medium text-white/40 sm:inline">Ctrl+S</span>
                        </p>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                tabIndex={dirty ? 0 : -1}
                                onClick={() => {
                                    setDraft(settingsSnapshot(shop));
                                    setErrors({});
                                }}
                                disabled={saving}
                                className={secondaryButton}
                            >
                                Discard
                            </button>
                            <button type="submit" form={formId} tabIndex={dirty ? 0 : -1} disabled={saving} className={primaryButton}>
                                {saving && <span className="loader-sm" aria-hidden="true" />}
                                {saving ? "Saving" : "Save changes"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={confirm?.kind === "currency"}
                title={`Switch to ${draft.currency}?`}
                confirmLabel="Convert and save"
                cancelLabel="Cancel"
                busy={saving}
                onConfirm={save}
                onCancel={() => setConfirm(null)}
            >
                {productCount > 0 ? (
                    <>
                        All <b className="text-white">{productCount}</b> product price{productCount === 1 ? "" : "s"}, and any original prices, are converted from {shop?.currency} to {draft.currency} at today&apos;s exchange rate and rounded to {draft.currency === "JPY" ? "whole yen" : "cents"}. Players see the new prices right away. Past orders keep their original currency.
                    </>
                ) : (
                    <>New products will be priced in {draft.currency}. Past orders keep their original currency.</>
                )}
            </ConfirmDialog>

            <ConfirmDialog
                open={confirm?.kind === "delete"}
                title="Delete this shop?"
                confirmLabel="Delete shop"
                cancelLabel="Keep it"
                danger
                busy={deleting}
                onConfirm={deleteShop}
                onCancel={() => setConfirm(null)}
            >
                <b className="text-white">{shop?.name}</b>, along with every product, promo code, order and uploaded image, will be permanently removed. This cannot be undone.
            </ConfirmDialog>

            <ConfirmDialog
                open={Boolean(guard.leaving)}
                title="Leave without saving?"
                confirmLabel="Leave"
                cancelLabel="Stay"
                danger
                onConfirm={guard.leave}
                onCancel={guard.stay}
            >
                Your changes to this shop are not saved yet.
            </ConfirmDialog>
        </main>
    );
}
