"use client";

import { useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { usePopup } from "@/components/PopUpContext";
import { escapeHtml } from "@/lib/utils";
import { shopPluginConnection } from "@/lib/plugin-status";
import { useToast } from "@/components/ToastContext";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faCopy, faTrash } from "@fortawesome/free-solid-svg-icons";
import CurrencySelect from "@/components/CurrencySelect";
import LogoUpload from "@/components/LogoUpload";
import { PageSkeleton } from "@/components/Skeleton";

export default function SetupShopPage() {
    const { data: session, status } = useSession();
    const { id } = useParams();
    const router = useRouter();
    const { showPopup } = usePopup();
    const { toast } = useToast();

    const [shop, setShop] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [mounted, setMounted] = useState(false);

    const [shopName, setShopName] = useState("");
    const [shopLogo, setShopLogo] = useState("");
    const [currency, setCurrency] = useState("PLN");
    const [networkIp, setNetworkIp] = useState("");
    const [themeMeta, setThemeMeta] = useState(null);
    const [saving, setSaving] = useState(false);
    const [credentials, setCredentials] = useState(null);

    // Whether a plugin is polling for *this* shop. The keys are fetched only to
    // tell "no plugin yet" apart from "no key to configure one with".
    const connection = shop && credentials
        ? shopPluginConnection(shop.last_plugin_at, credentials.length > 0)
        : null;

    useEffect(() => {
        if (status !== "authenticated") return;

        let active = true;
        fetch("/api/credentials")
            .then((res) => res.json())
            .then((data) => {
                if (active && !data.error) setCredentials(data.credentials ?? []);
            })
            .catch(() => {
                // The rest of the page is still useful without the badge.
            });
        return () => { active = false; };
    }, [status]);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }
        if (!id || status === "loading" || !session?.user?.email) return;

        fetch(`/api/shops/${id}`)
            .then(res => res.json())
            .then(data => {
                if (data.error || !data.shop) {
                    setNotFound(true);
                } else {
                    setShop(data.shop);
                    setShopName(data.shop.name);
                    setShopLogo(data.shop.logo);
                    setCurrency(data.shop.currency || "PLN");
                    setNetworkIp(data.shop.networkIp || "");
                }
                setLoading(false);
            })
            .catch(() => {
                setNotFound(true);
                setLoading(false);
            });
    }, [id, session, status]);

    useEffect(() => {
        if (!loading && notFound) {
            router.push("/app");
        }
    }, [loading, notFound, router]);

    useEffect(() => {
        if (shop) {
            const timer = setTimeout(() => setMounted(true), 60);
            return () => clearTimeout(timer);
        }
    }, [shop]);

    // Resolve the stored theme id to its name and preview so the card shows more
    // than a raw id.
    useEffect(() => {
        if (!shop?.theme) {
            setThemeMeta(null);
            return;
        }
        let active = true;
        fetch(`/api/themes/${shop.theme}`)
            .then(res => res.json())
            .then(data => {
                if (active && !data.error && data.theme) setThemeMeta(data.theme);
            })
            .catch(() => {});
        return () => { active = false; };
    }, [shop?.theme]);

    const deleteShop = () => {
        if (!shop?.id) return;

        const doDelete = () => {
            fetch(`/api/shops/${shop.id}`, { method: "DELETE" })
                .then(res => res.json())
                .then(data => {
                    if (!data.error) {
                        toast("Shop deleted", `${shop.name} and all its data are gone.`);
                        router.push("/app");
                    } else {
                        toast("Couldn't delete shop", "", { type: "error" });
                    }
                })
                .catch(() => toast("Couldn't delete shop", "", { type: "error" }));
        };

        showPopup(
            "Delete this shop?",
            `<b>${escapeHtml(shop.name)}</b>, along with every product, promo code and order, will be permanently removed. This cannot be undone.`,
            null,
            null,
            doDelete,
            "Delete shop",
            "Keep it",
            true
        );
    };

    const submitSettings = async () => {
        if (!shop?.id || saving) return;
        setSaving(true);
        try {
            const res = await fetch(`/api/shops/${shop.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: shopName, logo: shopLogo, currency, networkIp }),
            });
            const data = await res.json();
            if (!data.error) {
                // Stay on this page - the theme card is here, so setup can finish
                // in one flow without bouncing to a not-yet-open shop.
                const msg = data.converted > 0
                    ? `Prices converted to ${currency} for ${data.converted} product${data.converted === 1 ? "" : "s"}.`
                    : "Your shop details are updated.";
                toast("Settings saved", msg, { type: "success" });
            } else {
                toast("Couldn't save", data.message || "Please try again.", { type: "error" });
            }
        } catch {
            toast("Couldn't save", "Please try again.", { type: "error" });
        }
        setSaving(false);
    };

    if (status === "loading" || !session?.user?.email) {
        return (
            <div className="flex h-screen items-center justify-center md:pl-72">
                <div className="loader"></div>
            </div>
        );
    }

    if (loading) {
        return <PageSkeleton rows={3} />;
    }

    const inputClass =
        "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/40";

    return (
        <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
            {shop && (
                <div
                    className={`mx-auto w-full max-w-3xl transition-[opacity,transform] duration-500 ${
                        mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                    }`}
                >
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <p className="font-mono text-xs tracking-[0.3em] text-purple-500">SETTINGS</p>
                            <h1 className="mt-3 text-3xl font-black text-white">{shop.name}</h1>
                        </div>
                        <Link
                            href={`/app/shop/${id}`}
                            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                        >
                            <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
                        </Link>
                    </div>

                    <div className="mt-8 flex flex-col gap-4">
                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">GENERAL</p>

                            <div className="mt-6 flex flex-col gap-6">
                                <div>
                                    <label htmlFor="shopName" className="text-sm font-bold text-white">Shop name</label>
                                    <input
                                        id="shopName"
                                        value={shopName}
                                        onChange={(e) => setShopName(e.target.value)}
                                        placeholder="Shop name"
                                        className={`mt-3 ${inputClass}`}
                                    />
                                </div>

                                <div>
                                    <p className="text-sm font-bold text-white">Logo</p>
                                    <div className="mt-3">
                                        <LogoUpload
                                            value={shopLogo}
                                            onChange={setShopLogo}
                                            kind="logos"
                                            onError={(msg) => toast("Upload failed", msg, { type: "error" })}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <p className="text-sm font-bold text-white">Currency</p>
                                    <div className="mt-3">
                                        <CurrencySelect value={currency} onChange={setCurrency} />
                                    </div>
                                    <p className="mt-2 text-xs font-medium text-white/30">
                                        Changing this converts all product prices at today&apos;s exchange rate.
                                    </p>
                                </div>

                                <div>
                                    <label htmlFor="networkIp" className="text-sm font-bold text-white">Network address</label>
                                    <input
                                        id="networkIp"
                                        value={networkIp}
                                        onChange={(e) => setNetworkIp(e.target.value)}
                                        placeholder="play.fajnemc.pl"
                                        className={`mt-3 ${inputClass}`}
                                    />
                                    <p className="mt-2 text-xs font-medium text-white/30">
                                        Public address of your whole network (the proxy players join). We ping it to show a live player count on your store. Leave blank to hide it.
                                    </p>
                                </div>
                            </div>

                            <button
                                onClick={submitSettings}
                                disabled={saving}
                                className="mt-8 w-full cursor-pointer rounded-xl bg-purple px-4 py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:px-8"
                            >
                                {saving ? (
                                    <><span className="loader-sm mr-2" /> Saving</>
                                ) : (
                                    "Save changes"
                                )}
                            </button>
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">THEME</p>
                            {shop.theme ? (
                                <>
                                    <div className="mt-4 flex items-center gap-4">
                                        <div className="flex aspect-video w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/5">
                                            {themeMeta?.image ? (
                                                <img
                                                    src={themeMeta.image}
                                                    alt=""
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                <span className="text-[10px] font-medium text-white/25">No preview</span>
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate text-base font-bold text-white">
                                                {themeMeta?.name || shop.theme}
                                            </p>
                                            {themeMeta?.author && (
                                                <p className="mt-1 truncate text-sm font-medium text-white/40">
                                                    by {themeMeta.author}
                                                </p>
                                            )}
                                            <p className="mt-1 font-mono text-xs text-white/25">{shop.theme}</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => router.replace('/app/themes')}
                                        className="mt-6 cursor-pointer rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                                    >
                                        Change theme
                                    </button>
                                </>
                            ) : (
                                <>
                                    <p className="mt-4 text-sm font-medium text-white/50">
                                        Pick a theme from the store before your shop goes live.
                                    </p>
                                    <button
                                        onClick={() => router.replace('/app/themes')}
                                        className="mt-6 cursor-pointer rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
                                    >
                                        Open theme store
                                    </button>
                                </>
                            )}
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">CONNECTING YOUR SERVER</p>
                            <ol className="mt-6 flex flex-col gap-4">
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-500">01</span>
                                    <p className="text-sm font-medium text-white/50">
                                        Copy an API key from{" "}
                                        <Link href="/app/account" className="font-bold text-purple-500 transition-colors duration-200 hover:text-white">
                                            your account
                                        </Link>
                                        .
                                    </p>
                                </li>
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-500">02</span>
                                    <p className="text-sm font-medium text-white/50">
                                        Copy this shop ID:{" "}
                                        <button
                                            onClick={() => {
                                                navigator.clipboard.writeText(shop.id);
                                                toast("Copied", "Shop ID copied to your clipboard.");
                                            }}
                                            className="cursor-pointer font-mono text-purple-500 transition-colors duration-200 hover:text-white"
                                        >
                                            {shop.id} <FontAwesomeIcon icon={faCopy} className="text-xs" />
                                        </button>
                                    </p>
                                </li>
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-500">03</span>
                                    <p className="text-sm font-medium text-white/50">
                                        Paste both into the plugin config file on your Minecraft server, then restart it.
                                    </p>
                                </li>
                                <li className="flex gap-4">
                                    <span className="mt-0.5 font-mono text-xs text-purple-500">04</span>
                                    <p className="text-sm font-medium text-white/50">
                                        Run{" "}
                                        <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-purple-500">
                                            /quickshop test
                                        </code>{" "}
                                        in game to check the connection. The status below updates once the plugin
                                        reaches us.
                                    </p>
                                </li>
                            </ol>

                            {/* The seller otherwise has to go in game as an op to find out
                                whether their key works at all. */}
                            {connection && (
                                <div
                                    className={`mt-6 flex items-start gap-3 rounded-xl border p-4 ${
                                        connection.state === "connected"
                                            ? "border-green-500/30 bg-green-500/5"
                                            : connection.state === "stale"
                                            ? "border-amber-500/30 bg-amber-500/5"
                                            : "border-white/10 bg-white/5"
                                    }`}
                                >
                                    <span
                                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                            connection.state === "connected"
                                                ? "bg-green-500"
                                                : connection.state === "stale"
                                                ? "bg-amber-500"
                                                : "bg-white/25"
                                        }`}
                                    />
                                    <span className="min-w-0">
                                        <span
                                            className={`block text-sm font-bold ${
                                                connection.state === "connected"
                                                    ? "text-green-400"
                                                    : connection.state === "stale"
                                                    ? "text-amber-400"
                                                    : "text-white/70"
                                            }`}
                                        >
                                            {connection.title}
                                        </span>
                                        <span className="mt-1 block text-sm font-medium text-white/40">
                                            {connection.detail}
                                        </span>
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Members manage a shop but do not own it, so the API refuses this
                            for them. Hiding it is kinder than a button that always fails. */}
                        {shop.owned !== false && (
                            <div className="rounded-2xl border border-red-500/20 bg-[#0d0d0f] p-8">
                                <p className="font-mono text-[10px] tracking-[0.3em] text-red-400/70">DANGER ZONE</p>
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                    <div>
                                        <h2 className="text-lg font-bold text-white">Delete shop</h2>
                                        <p className="mt-2 text-sm font-medium text-white/40">
                                            Permanently removes this shop and every product, promo code and order.
                                        </p>
                                    </div>
                                    <button
                                        onClick={deleteShop}
                                        className="shrink-0 cursor-pointer rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-bold text-red-400 transition-colors duration-200 hover:border-red-500/60 hover:text-red-300"
                                    >
                                        <FontAwesomeIcon icon={faTrash} className="mr-2 text-xs" /> Delete shop
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
