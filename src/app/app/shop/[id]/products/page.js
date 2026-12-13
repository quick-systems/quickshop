"use client";

import { signIn, useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faPen, faTrash, faArrowLeft, faBox, faMagnifyingGlass, faTerminal } from "@fortawesome/free-solid-svg-icons";
import { usePopup } from "@/components/PopUpContext";
import { escapeHtml } from "@/lib/utils";
import { Skeleton } from "@/components/Skeleton";
import { Badge, ErrorState, focusRing, primaryButton } from "@/components/dash/ui";
import { formatMoney } from "@/lib/currencies";
import { splitCommands } from "@/lib/product-commands";

function CommandSummary({ action }) {
    const commands = splitCommands(action);
    return (
        <p className="mt-2 flex min-w-0 items-center gap-2 font-mono text-[11px] text-white/35" title={commands.length ? commands.join("\n") : "No command"}>
            <FontAwesomeIcon icon={faTerminal} className="shrink-0 text-[9px] text-purple-400/70" />
            <span className="truncate">{commands[0] || "No command set"}</span>
            {commands.length > 1 && (
                <span className="shrink-0 rounded-full border border-white/10 px-1.5 py-px font-sans text-[10px] font-bold text-white/45">+{commands.length - 1}<span className="sr-only"> more commands</span></span>
            )}
        </p>
    );
}

export default function Products() {
    const { data: session, status } = useSession();
    const { id } = useParams();
    const { showPopup } = usePopup();

    const [products, setProducts] = useState([]);
    const [loadedId, setLoadedId] = useState(null);
    const loadingProducts = loadedId !== id;
    const [loadError, setLoadError] = useState(false);
    const [query, setQuery] = useState("");
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setMounted(true), 60);
        return () => clearTimeout(timer);
    }, []);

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
            "Delete this product?",
            `<b>${escapeHtml(productName)}</b> will be removed from your shop and can no longer be bought. Its vouchers are deleted with it. Orders already placed are kept. This cannot be undone.`,
            null,
            null,
            async () => {
                try {
                    const res = await fetch(`/api/products/${productId}`, { method: "DELETE" });
                    const data = await res.json();
                    if (!data.error) {
                        setProducts(prev => prev.filter(p => p.id !== productId));
                    } else {
                        showPopup("Error", "Failed to delete the product.");
                    }
                } catch {
                    showPopup("Error", "Failed to delete the product.");
                }
            },
            "Delete product",
            "Keep it",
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

    if (status === "unauthenticated") {
        return (
            <div className="flex h-screen items-center justify-center md:pl-72">
                <p className="text-white/40">Redirecting to Discord login...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
            <div
                className={`mx-auto w-full max-w-5xl transition-[opacity,transform] duration-500 ${
                    mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
            >
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">PRODUCTS</p>
                        <h1 className="mt-3 text-3xl font-black text-white">Your products</h1>
                    </div>
                    <div className="flex gap-2">
                        <Link
                            href={`/app/shop/${id}`}
                            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                        >
                            <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
                        </Link>
                        <Link
                            href={`/app/shop/${id}/products/new`}
                            className={`qs-press rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white hover:bg-purple-500 ${focusRing}`}
                        >
                            <FontAwesomeIcon icon={faPlus} className="mr-2 text-xs" /> Add product
                        </Link>
                    </div>
                </div>

                {loadingProducts ? (
                    <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="flex flex-col rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
                                <Skeleton className="h-4 w-28" />
                                <Skeleton className="mt-3 h-8 w-20" />
                                <Skeleton className="mt-2 h-2.5 w-24" />
                                <div className="mt-6 flex gap-2">
                                    <Skeleton className="h-10 flex-1 rounded-xl" />
                                    <Skeleton className="h-10 w-10 rounded-xl" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : loadError ? (
                    <div className="mt-8">
                        <ErrorState title="Products could not be loaded" text="Check your connection and try again." onRetry={retry} />
                    </div>
                ) : products.length === 0 ? (
                    <div className="qs-fade mt-8 flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center sm:py-16">
                        <div className="relative h-28 w-48" aria-hidden="true">
                            <div className="absolute bottom-0 left-0 h-24 w-36 -rotate-6 rounded-xl border border-white/10 bg-white/[0.02]" />
                            <div className="qs-pop absolute right-0 top-0 w-36 rounded-xl border border-purple-500/40 bg-[#0d0d0f] p-3 text-left" style={{ animationDelay: "120ms" }}>
                                <div className="flex h-9 items-center justify-center rounded-md bg-purple-500/20 text-purple-300">
                                    <FontAwesomeIcon icon={faBox} className="text-sm" />
                                </div>
                                <div className="mt-2.5 h-2 w-16 rounded-full bg-white/25" />
                                <div className="mt-1.5 h-2 w-10 rounded-full bg-white/10" />
                            </div>
                        </div>
                        <p className="mt-7 text-lg font-bold text-white">Add your first product</p>
                        <p className="mt-1.5 max-w-sm text-sm font-medium text-white/40">Players see it in your store right away. A product is a price and the console commands that deliver it.</p>
                        <Link href={`/app/shop/${id}/products/new`} className={`${primaryButton} qs-press mt-6 px-5 py-2.5`}>
                            <FontAwesomeIcon icon={faPlus} className="text-xs" /> Add product
                        </Link>
                    </div>
                ) : (
                    <>
                    {products.length > 6 && (
                        <label className="relative mt-8 block">
                            <span className="sr-only">Search products</span>
                            <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-white/30" />
                            <input
                                type="search"
                                value={query}
                                maxLength={80}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Search by name or command"
                                className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-3 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/60"
                            />
                        </label>
                    )}
                    <p className="mt-6 text-xs font-medium text-white/35" aria-live="polite">
                        {needle ? `${visible.length} of ${products.length} products match` : `${products.length} product${products.length === 1 ? "" : "s"}`}
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {visible.map((product, index) => (
                            <div
                                key={product.id}
                                style={{ "--i": Math.min(index, 12) }}
                                className="qs-rise flex flex-col rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 transition-colors duration-200 hover:border-purple-500/40"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <h2 className="min-w-0 break-words font-bold text-white">{product.name}</h2>
                                    {(product.hidden || product.maxPerOrder) && (
                                        <div className="flex shrink-0 flex-wrap justify-end gap-1">
                                            {product.hidden && <Badge tone="muted">Hidden</Badge>}
                                            {product.maxPerOrder ? <Badge tone="info">Max {product.maxPerOrder}</Badge> : null}
                                        </div>
                                    )}
                                </div>
                                <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-2xl font-black tabular-nums text-white">
                                    {formatMoney(product.price, product.currency)}
                                    {product.compareAtPrice > product.price && (
                                        <s className="text-sm font-bold text-white/35">{formatMoney(product.compareAtPrice, product.currency)}</s>
                                    )}
                                </p>
                                <CommandSummary action={product.action} />

                                <div className="mt-auto flex gap-2 pt-6">
                                    <Link
                                        href={`/app/shop/${id}/products/${product.id}`}
                                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                                    >
                                        <FontAwesomeIcon icon={faPen} className="text-xs" /> Edit
                                    </Link>
                                    <button
                                        onClick={() => deleteProduct(product.id, product.name)}
                                        aria-label={`Delete ${product.name}`}
                                        title="Delete product"
                                        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-red-500/40 hover:text-red-500"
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
        </div>
    );
}
