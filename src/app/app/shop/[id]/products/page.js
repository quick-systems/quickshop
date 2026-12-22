"use client";

import { signIn, useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faPen, faTrash, faBox, faTerminal, faFileImport } from "@fortawesome/free-solid-svg-icons";
import { usePopup } from "@/components/PopUpContext";
import { useT } from "@/components/i18n/I18nProvider";
import { escapeHtml } from "@/lib/utils";
import { Skeleton } from "@/components/Skeleton";
import { Badge, ErrorState, ItemSlot, PageHeader, RedirectingNotice, SearchField, iconDangerButton, pageClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import { formatMoney } from "@/lib/currencies";
import { splitCommands } from "@/lib/product-commands";

function CommandSummary({ action }) {
    const t = useT();
    const commands = splitCommands(action);
    return (
        <p className="mt-2 flex min-w-0 items-center gap-2 font-mono text-[11px] text-white/35" title={commands.length ? commands.join("\n") : t("No command")}>
            <FontAwesomeIcon icon={faTerminal} className="shrink-0 text-[9px] text-purple-400/70" />
            <span className="truncate">{commands[0] || t("No command set")}</span>
            {commands.length > 1 && (
                <span className="shrink-0 rounded-full border border-white/[0.08] px-1.5 py-px font-sans text-[10px] font-bold text-white/45">+{commands.length - 1}<span className="sr-only">{` ${t("more commands")}`}</span></span>
            )}
        </p>
    );
}

export default function Products() {
    const { data: session, status } = useSession();
    const { id } = useParams();
    const { showPopup } = usePopup();
    const t = useT();

    const [products, setProducts] = useState([]);
    const [loadedId, setLoadedId] = useState(null);
    const loadingProducts = loadedId !== id;
    const [loadError, setLoadError] = useState(false);
    const [query, setQuery] = useState("");
    const loadProducts = useCallback((signal) => {
        if (!session?.user?.email || !id) return;
        return fetch(`/api/shops/${id}/products`, { signal })
            .then((res) => res.json())
            .then((data) => {
                if (signal.aborted) return;
                if (data.error || !Array.isArray(data.products)) throw new Error("products");
                setProducts(data.products);
                setLoadError(false);
            })
            .catch(() => {
                if (signal.aborted) return;
                setProducts([]);
                setLoadError(true);
            })
            .finally(() => { if (!signal.aborted) setLoadedId(id); });
    }, [id, session?.user?.email]);

    useEffect(() => {
        if (status === "loading") return;

        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }

        if (status === "authenticated") {
            const controller = new AbortController();
            loadProducts(controller.signal);
            return () => controller.abort();
        }
    }, [status, loadProducts]);

    const deleteProduct = (productId, productName) => {
        showPopup(
            t("Delete this product?"),
            t("{name} will be removed from your shop and can no longer be bought. Its vouchers are deleted with it. Orders already placed are kept. This cannot be undone.", { name: `<b>${escapeHtml(productName)}</b>` }),
            null,
            null,
            async () => {
                try {
                    const res = await fetch(`/api/products/${productId}`, { method: "DELETE" });
                    const data = await res.json();
                    if (!data.error) {
                        setProducts(prev => prev.filter(p => p.id !== productId));
                    } else {
                        showPopup(t("Error"), t("Failed to delete the product."));
                    }
                } catch {
                    showPopup(t("Error"), t("Failed to delete the product."));
                }
            },
            t("Delete product"),
            t("Keep it"),
            true
        );
    };

    const retry = () => {
        setLoadedId(null);
        setLoadError(false);
        loadProducts(new AbortController().signal);
    };

    const needle = query.trim().toLowerCase();
    const visible = needle ? products.filter((product) => product.name.toLowerCase().includes(needle) || String(product.action ?? "").toLowerCase().includes(needle)) : products;

    if (status === "unauthenticated") return <RedirectingNotice status={status} />;

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-5xl">
                <PageHeader
                    back={{ href: `/app/shop/${id}`, label: t("Shop") }}
                    eyebrow={t("PRODUCTS")}
                    title={t("Your products")}
                    actions={
                        <>
                            <Link href={`/app/shop/${id}/products/import`} className={secondaryButton}>
                                <FontAwesomeIcon icon={faFileImport} className="text-xs" aria-hidden="true" /> {t("Import")}
                            </Link>
                            <Link href={`/app/shop/${id}/products/new`} className={`${primaryButton} qs-press`}>
                                <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" /> {t("Add product")}
                            </Link>
                        </>
                    }
                />

                {loadingProducts ? (
                    <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="flex flex-col rounded-2xl border border-white/[0.08] qs-surface p-5">
                                <div className="flex items-center gap-3"><Skeleton className="h-11 w-11 rounded-lg" /><Skeleton className="h-4 w-28" /></div>
                                <Skeleton className="mt-3 h-8 w-20" />
                                <Skeleton className="mt-2 h-2.5 w-24" />
                                <div className="mt-6 flex gap-2">
                                    <Skeleton className="h-9 flex-1 rounded-lg" />
                                    <Skeleton className="h-9 w-9 rounded-lg" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : loadError ? (
                    <div className="mt-8">
                        <ErrorState title={t("Products could not be loaded")} text={t("Check your connection and try again.")} onRetry={retry} />
                    </div>
                ) : products.length === 0 ? (
                    <div className="qs-fade mt-8 flex flex-col items-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.012] px-6 py-12 text-center sm:py-16">
                        <div className="flex items-center gap-1.5" aria-hidden="true">
                            <ItemSlot size="lg" className="opacity-40" />
                            <ItemSlot size="lg" accent icon={faBox} className="qs-pop" />
                            <ItemSlot size="lg" className="opacity-40" />
                        </div>
                        <p className="mt-7 text-lg font-semibold text-white">{t("Add your first product")}</p>
                        <p className="mt-1.5 max-w-sm text-sm font-medium leading-relaxed text-white/45">{t("Players see it in your store right away. A product is a price and the console commands that deliver it.")}</p>
                        <div className="mt-6 flex flex-wrap justify-center gap-2">
                            <Link href={`/app/shop/${id}/products/new`} className={`${primaryButton} qs-press px-5 py-2.5`}>
                                <FontAwesomeIcon icon={faPlus} className="text-xs" /> {t("Add product")}
                            </Link>
                            <Link href={`/app/shop/${id}/products/import`} className={`${secondaryButton} px-5 py-2.5`}>
                                <FontAwesomeIcon icon={faFileImport} className="text-xs" aria-hidden="true" /> {t("Import from Tebex or CraftingStore")}
                            </Link>
                        </div>
                    </div>
                ) : (
                    <>
                    {products.length > 6 && (
                        <SearchField label={t("Search products")} className="mt-8" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Search by name or command")} />
                    )}
                    <p className="mt-6 text-xs font-medium text-white/35" aria-live="polite">
                        {needle ? t("{visible} of {total} products match", { visible: visible.length, total: products.length }) : t.n(products.length, "{count} product", "{count} products")}
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {visible.map((product, index) => (
                            <div
                                key={product.id}
                                style={{ "--i": Math.min(index, 12) }}
                                className="qs-rise flex flex-col rounded-2xl border border-white/[0.08] qs-surface p-5 transition-colors duration-200 hover:border-white/[0.16]"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <ItemSlot src={product.icon} icon={faBox} />
                                        <h2 className="min-w-0 break-words font-semibold text-white">{product.name}</h2>
                                    </div>
                                    {(product.hidden || product.maxPerOrder) && (
                                        <div className="flex shrink-0 flex-wrap justify-end gap-1">
                                            {product.hidden && <Badge tone="muted">{t("Hidden")}</Badge>}
                                            {product.maxPerOrder ? <Badge tone="info">{t("Max {count}", { count: product.maxPerOrder })}</Badge> : null}
                                        </div>
                                    )}
                                </div>
                                <p className="mt-4 flex flex-wrap items-baseline gap-x-2 text-xl font-semibold tracking-[-0.02em] tabular-nums text-white">
                                    {formatMoney(product.price, product.currency)}
                                    {product.compareAtPrice > product.price && (
                                        <s className="text-sm font-medium text-white/35">{formatMoney(product.compareAtPrice, product.currency)}</s>
                                    )}
                                </p>
                                <CommandSummary action={product.action} />

                                <div className="mt-auto flex items-center gap-2 pt-5">
                                    <Link href={`/app/shop/${id}/products/${product.id}`} className={`${secondaryButton} flex-1`}>
                                        <FontAwesomeIcon icon={faPen} className="text-xs" aria-hidden="true" /> {t("Edit")}
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => deleteProduct(product.id, product.name)}
                                        aria-label={t("Delete {name}", { name: product.name })}
                                        title={t("Delete product")}
                                        className={iconDangerButton}
                                    >
                                        <FontAwesomeIcon icon={faTrash} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                    </>
                )}
            </div>
        </main>
    );
}
