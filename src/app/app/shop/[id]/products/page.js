"use client";

import { signIn, useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faPen, faTrash, faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import { usePopup } from "@/components/PopUpContext";
import { escapeHtml } from "@/lib/utils";
import { Skeleton } from "@/components/Skeleton";

export default function Products() {
    const { data: session, status } = useSession();
    const { id } = useParams();
    const { showPopup } = usePopup();

    const [products, setProducts] = useState([]);
    const [loadedId, setLoadedId] = useState(null);
    const loadingProducts = loadedId !== id;
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setMounted(true), 60);
        return () => clearTimeout(timer);
    }, []);

    const loadProducts = useCallback((signal) => {
        if (!session?.user?.email || !id) return;
        return fetch(`/api/shops/${id}/products`, { signal })
            .then((res) => res.json())
            .then((data) => { if (!signal.aborted) setProducts(!data.error && Array.isArray(data.products) ? data.products : []); })
            .catch(() => { if (!signal.aborted) setProducts([]); })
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
            `<b>${escapeHtml(productName)}</b> will be removed from your shop and can no longer be bought. This cannot be undone.`,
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

    const formatPrice = (price, currency) => {
        if (currency === "USD") return `$${price}`;
        return `${price} ${currency}`;
    };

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
                            className="rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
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
                ) : products.length === 0 ? (
                    <p className="mt-8 rounded-xl border border-dashed border-white/10 px-4 py-12 text-center text-sm font-medium text-white/30">
                        No products yet. Add your first one to start selling.
                    </p>
                ) : (
                    <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {products.map(product => (
                            <div
                                key={product.id}
                                className="flex flex-col rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 transition-colors duration-200 hover:border-purple-500/40"
                            >
                                <h2 className="font-bold text-white">{product.name}</h2>
                                <p className="mt-2 text-2xl font-black text-white">
                                    {formatPrice(product.price, product.currency)}
                                </p>
                                <p className="mt-1 font-mono text-xs text-white/25">{product.id}</p>

                                <div className="mt-auto flex gap-2 pt-6">
                                    <Link
                                        href={`/app/shop/${id}/products/${product.id}`}
                                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                                    >
                                        <FontAwesomeIcon icon={faPen} className="text-xs" /> Edit
                                    </Link>
                                    <button
                                        onClick={() => deleteProduct(product.id, product.name)}
                                        aria-label="Delete product"
                                        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-red-500/40 hover:text-red-500"
                                    >
                                        <FontAwesomeIcon icon={faTrash} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
