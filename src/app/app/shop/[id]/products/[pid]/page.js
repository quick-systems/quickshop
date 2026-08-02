"use client";

import { useSession } from "next-auth/react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePopup } from "@/components/PopUpContext";
import LogoUpload from "@/components/LogoUpload";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

export default function EditProduct() {
    const { data: session, status } = useSession();
    const { id, pid } = useParams();
    const router = useRouter();
    const { showPopup } = usePopup();

    const [form, setForm] = useState({
        name: "",
        icon: "",
        action: "",
        price: "",
        categoryId: "",
        currency: "$"
    });
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        if (status !== "authenticated" || !session?.user?.email) return;

        const fetchProduct = async () => {
            try {
                const res = await fetch(
                    `/api/products/${pid}`
                );
                const data = await res.json();

                if (!data.error && data.product) {
                    setForm({
                        name: data.product.name,
                        icon: data.product.icon,
                        action: data.product.action,
                        price: data.product.price,
                        categoryId: data.product.categoryId || "",
                        currency: data.product.currency || "$"
                    });
                } else {
                    router.push(`/app/shop/${id}/products`);
                }
            } catch (err) {
                router.push(`/app/shop/${id}/products`);
            } finally {
                setLoading(false);
            }
        };

        fetchProduct();
        fetch(`/api/shops/${id}/categories`)
            .then((r) => r.json())
            .then((d) => { if (!d.error && Array.isArray(d.categories)) setCategories(d.categories); })
            .catch(() => {});
    }, [status, session?.user?.email, id, pid, router]);

    useEffect(() => {
        if (!loading) {
            const timer = setTimeout(() => setMounted(true), 60);
            return () => clearTimeout(timer);
        }
    }, [loading]);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (status !== "authenticated" || !session?.user?.email || saving) return;

        setSaving(true);
        try {
            const res = await fetch(`/api/products/${pid}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            const data = await res.json();

            if (!data.error) {
                router.push(`/app/shop/${id}/products`);
                return;
            }
            showPopup("Couldn't save product", data.message || "Something went wrong. Please try again.");
        } catch {
            showPopup("Couldn't save product", "Something went wrong. Please try again.");
        }
        setSaving(false);
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center md:pl-72">
                <div className="loader"></div>
            </div>
        );
    }

    const inputClass =
        "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/40";

    return (
        <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
            <div
                className={`mx-auto w-full max-w-xl transition-[opacity,transform] duration-500 ${
                    mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
            >
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">PRODUCTS</p>
                        <h1 className="mt-3 text-3xl font-black text-white">Edit product</h1>
                    </div>
                    <Link
                        href={`/app/shop/${id}/products`}
                        className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
                    </Link>
                </div>

                <form onSubmit={handleSubmit} className="mt-8 rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                    <div className="flex flex-col gap-6">
                        <div>
                            <label htmlFor="name" className="text-sm font-bold text-white">Name</label>
                            <input
                                id="name"
                                name="name"
                                placeholder="Diamond rank"
                                value={form.name}
                                onChange={handleChange}
                                className={`mt-3 ${inputClass}`}
                                required
                            />
                        </div>

                        <div>
                            <label className="text-sm font-bold text-white">Product image</label>
                            <div className="mt-3">
                                <LogoUpload
                                    value={form.icon}
                                    onChange={(url) => setForm((f) => ({ ...f, icon: url }))}
                                    kind="products"
                                    onError={(msg) => showPopup("Upload failed", msg)}
                                />
                            </div>
                            <p className="mt-2 text-xs font-medium text-white/30">Shown on your store page.</p>
                        </div>

                        {categories.length > 0 && (
                            <div>
                                <label htmlFor="categoryId" className="text-sm font-bold text-white">Server mode</label>
                                <select
                                    id="categoryId"
                                    name="categoryId"
                                    value={form.categoryId}
                                    onChange={handleChange}
                                    className={`mt-3 ${inputClass}`}
                                >
                                    <option value="">No specific mode (shows in All)</option>
                                    {categories.map((c) => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div>
                            <label htmlFor="action" className="text-sm font-bold text-white">Action</label>
                            <input
                                id="action"
                                name="action"
                                placeholder="lp user {player} parent set diamond"
                                value={form.action}
                                onChange={handleChange}
                                className={`mt-3 ${inputClass} font-mono`}
                            />
                        </div>

                        <div>
                            <label htmlFor="price" className="text-sm font-bold text-white">Price</label>
                            <div className="mt-3 flex items-center gap-3">
                                <input
                                    id="price"
                                    type="number"
                                    step="0.01"
                                    name="price"
                                    placeholder="9.99"
                                    value={form.price}
                                    onChange={handleChange}
                                    className={inputClass}
                                    required
                                />
                                <span className="shrink-0 font-mono text-sm font-bold text-white/40">{form.currency}</span>
                            </div>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={saving}
                        className="mt-8 w-full cursor-pointer rounded-xl bg-purple px-4 py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {saving ? "Saving..." : "Save changes"}
                    </button>
                </form>
            </div>
        </div>
    );
}
