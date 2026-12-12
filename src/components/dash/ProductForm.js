"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBox, faClone } from "@fortawesome/free-solid-svg-icons";
import LogoUpload from "@/components/LogoUpload";
import ConfirmDialog from "@/components/ConfirmDialog";
import useUnsavedGuard from "@/components/useUnsavedGuard";
import { useToast } from "@/components/ToastContext";
import { Skeleton } from "@/components/Skeleton";
import CommandEditor, { commandRowsAction, createCommandRows, firstCommandProblem } from "@/components/dash/CommandEditor";
import { EmptyState, ErrorState, FieldError, PageHeader, Panel, RedirectingNotice, inputBase, pageClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import { formatMoney } from "@/lib/currencies";
import { PRODUCT_LIMITS, checkProductAction, checkProductName, checkProductPrice } from "@/lib/product-input";
import { exampleValues } from "@/lib/product-commands";

const EMPTY = { name: "", icon: "", price: "", categoryId: "" };

function snapshot(form, commands) {
    return JSON.stringify({ ...EMPTY, ...form, price: String(form?.price ?? ""), action: commandRowsAction(commands) });
}

function copyName(name) {
    const suffix = " (copy)";
    const base = String(name ?? "").trim();
    return base.length + suffix.length > PRODUCT_LIMITS.name ? base.slice(0, PRODUCT_LIMITS.name - suffix.length).trimEnd() + suffix : base + suffix;
}

function FormSkeleton() {
    return (
        <div className="mt-8 rounded-2xl border border-white/10 bg-[#0d0d0f] p-8" aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
                <div key={index} className={index ? "mt-6" : ""}>
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="mt-3 h-11 w-full rounded-xl" />
                </div>
            ))}
            <Skeleton className="mt-8 h-11 w-full rounded-xl" />
        </div>
    );
}

export default function ProductForm({ shopId, productId = null, copyFrom = null }) {
    const editing = Boolean(productId);
    const { data: session, status } = useSession();
    const router = useRouter();
    const { toast } = useToast();

    const [form, setForm] = useState(EMPTY);
    const [commands, setCommands] = useState(() => createCommandRows(""));
    const [saved, setSaved] = useState(() => snapshot(EMPTY, []));
    const [currency, setCurrency] = useState(null);
    const [shopName, setShopName] = useState("");
    const [categories, setCategories] = useState([]);
    const [loadState, setLoadState] = useState("loading");
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState(null);
    const [saving, setSaving] = useState(false);
    const [done, setDone] = useState(false);

    const dirty = useMemo(() => snapshot(form, commands) !== saved, [form, commands, saved]);
    const guard = useUnsavedGuard(dirty && !done);
    const back = `/app/shop/${shopId}/products`;

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    const load = useCallback(async () => {
        try {
            const main = editing ? fetch(`/api/products/${productId}`, { cache: "no-store" }) : fetch(`/api/shops/${shopId}`, { cache: "no-store" });
            const source = !editing && copyFrom
                ? fetch(`/api/products/${encodeURIComponent(copyFrom)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
                : Promise.resolve({});
            const [res, cats, copied] = await Promise.all([
                main,
                fetch(`/api/shops/${shopId}/categories`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
                source,
            ]);
            const data = await res.json().catch(() => ({}));
            if (res.status === 404) {
                setLoadState("missing");
                return;
            }
            if (!res.ok || data.error) throw new Error("load");
            if (!cats.error && Array.isArray(cats.categories)) setCategories(cats.categories);
            if (editing) {
                if (!data.product) throw new Error("product");
                const next = {
                    name: data.product.name ?? "",
                    icon: data.product.icon ?? "",
                    price: data.product.price ?? "",
                    categoryId: data.product.categoryId || "",
                };
                const rows = createCommandRows(data.product.action ?? "");
                setForm(next);
                setCommands(rows);
                setSaved(snapshot(next, rows));
                setCurrency(data.product.currency || null);
                setShopName(data.product.shopName || "");
            } else {
                setCurrency(data.shop?.currency || null);
                setShopName(data.shop?.name || "");
                const original = copied?.product;
                if (original && !copied.error) {
                    const categoryIds = Array.isArray(cats.categories) ? cats.categories.map((category) => category.id) : [];
                    setForm({
                        name: copyName(original.name),
                        icon: original.icon ?? "",
                        price: original.price ?? "",
                        categoryId: original.categoryId && categoryIds.includes(original.categoryId) ? original.categoryId : "",
                    });
                    setCommands(createCommandRows(original.action ?? ""));
                }
            }
            setLoadState("ready");
        } catch {
            setLoadState("error");
        }
    }, [editing, productId, shopId, copyFrom]);

    useEffect(() => {
        if (status !== "authenticated" || !session?.user?.email) return;
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [status, session?.user?.email, load]);

    const change = (event) => {
        const { name, value } = event.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
    };

    const submit = async (event) => {
        event.preventDefault();
        if (saving) return;
        const found = {};
        const name = checkProductName(form.name);
        if (name.error) found.name = `${name.error}.`;
        const problem = firstCommandProblem(commands);
        const action = checkProductAction(commandRowsAction(commands));
        if (problem) found.action = "Fix the command marked in red first.";
        else if (action.error) found.action = `${action.error}.`;
        const price = checkProductPrice(form.price);
        if (price.error) found.price = `${price.error}.`;
        setErrors(found);
        if (Object.keys(found).length) return;

        setSaving(true);
        setFormError(null);
        try {
            const res = await fetch(editing ? `/api/products/${productId}` : `/api/shops/${shopId}/products`, {
                method: editing ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(editing ? { ...form, action: action.value ?? "", currency: currency || "$" } : { ...form, action: action.value ?? "" }),
            });
            const data = await res.json();
            if (!data.error) {
                setDone(true);
                toast(editing ? "Product saved" : "Product added", editing ? "Your changes are live in the store." : `${String(form.name).trim()} is now in your store.`, { type: "success" });
                router.push(back);
                return;
            }
            setFormError(data.message || "Something went wrong. Please try again.");
        } catch {
            setFormError("Something went wrong. Please try again.");
        }
        setSaving(false);
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const priceNumber = Number(form.price);
    const preview = currency && Number.isFinite(priceNumber) && priceNumber > 0 ? formatMoney(priceNumber, currency) : null;
    const examples = exampleValues({ product: form.name, price: form.price, currency, shop: shopName });

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-2xl">
                <PageHeader
                    back={{ href: back, label: "Products" }}
                    eyebrow="PRODUCTS"
                    title={editing ? "Edit product" : copyFrom && form.name ? "Duplicate product" : "Add a product"}
                    description={editing ? "Changes show in your store as soon as you save." : "Players can buy it as soon as you save."}
                    actions={
                        editing && loadState === "ready" ? (
                            <Link href={`/app/shop/${shopId}/products/new?from=${encodeURIComponent(productId)}`} className={secondaryButton}>
                                <FontAwesomeIcon icon={faClone} className="text-xs" /> Duplicate
                            </Link>
                        ) : null
                    }
                />

                {loadState === "loading" ? (
                    <FormSkeleton />
                ) : loadState === "missing" ? (
                    <div className="mt-8">
                        <EmptyState icon={faBox} title={editing ? "This product is not available" : "This shop is not available"} text={editing ? "It may have been deleted." : "It may have been deleted, or you are no longer on its team."} action={<Link href={back} className={primaryButton}>Back to products</Link>} />
                    </div>
                ) : loadState === "error" ? (
                    <div className="mt-8">
                        <ErrorState title={editing ? "The product could not be loaded" : "The form could not be loaded"} text="Check your connection and try again." onRetry={() => { setLoadState("loading"); load(); }} />
                    </div>
                ) : (
                    <form onSubmit={submit} noValidate className="mt-8">
                        <Panel className="qs-rise">
                            <div className="flex flex-col gap-6">
                                <div>
                                    <label htmlFor="name" className="text-sm font-bold text-white">Name</label>
                                    <input
                                        id="name"
                                        name="name"
                                        placeholder="Diamond rank"
                                        value={form.name}
                                        onChange={change}
                                        maxLength={PRODUCT_LIMITS.name}
                                        aria-invalid={Boolean(errors.name)}
                                        aria-describedby={errors.name ? "name-error" : undefined}
                                        className={`mt-3 ${inputBase} py-3 ${errors.name ? "border-red-500/50" : ""}`}
                                    />
                                    <FieldError id="name-error">{errors.name}</FieldError>
                                </div>

                                <div>
                                    <p className="text-sm font-bold text-white">Product image</p>
                                    <div className="mt-3">
                                        <LogoUpload
                                            value={form.icon}
                                            onChange={(url) => setForm((prev) => ({ ...prev, icon: url }))}
                                            kind="products"
                                            shopId={shopId}
                                            onError={(msg) => toast("Upload failed", msg, { type: "error" })}
                                        />
                                    </div>
                                    <p className="mt-2 text-xs font-medium text-white/35">Shown next to the product on your store page.</p>
                                </div>

                                {categories.length > 0 && (
                                    <div>
                                        <label htmlFor="categoryId" className="text-sm font-bold text-white">Server mode</label>
                                        <select id="categoryId" name="categoryId" value={form.categoryId} onChange={change} className={`mt-3 ${inputBase} py-3`}>
                                            <option value="">No specific mode, shows in All</option>
                                            {categories.map((category) => (
                                                <option key={category.id} value={category.id}>{category.name}</option>
                                            ))}
                                        </select>
                                        <p className="mt-2 text-xs font-medium text-white/35">Orders go to the server of this mode.</p>
                                    </div>
                                )}

                                <div>
                                    <CommandEditor
                                        rows={commands}
                                        onChange={(rows) => {
                                            setCommands(rows);
                                            if (errors.action) setErrors((prev) => ({ ...prev, action: undefined }));
                                        }}
                                        examples={examples}
                                        error={errors.action}
                                        describedBy="action-help"
                                    />
                                    <p id="action-help" className="mt-3 pl-8 text-xs font-medium leading-5 text-white/35">
                                        Run in your server console when the order is delivered, top to bottom, once for every unit bought. Type{" "}
                                        <code className="rounded bg-white/10 px-1 font-mono text-purple-300">{"{"}</code> for variables such as{" "}
                                        <code className="rounded bg-white/10 px-1 font-mono text-purple-300">{"{player}"}</code>. Enter adds a command, Alt+Up and Alt+Down move it.
                                    </p>
                                </div>

                                <div>
                                    <label htmlFor="price" className="text-sm font-bold text-white">Price</label>
                                    <div className="mt-3 flex items-center gap-3">
                                        <input
                                            id="price"
                                            type="number"
                                            step="0.01"
                                            min={PRODUCT_LIMITS.priceMin}
                                            max={PRODUCT_LIMITS.priceMax}
                                            inputMode="decimal"
                                            name="price"
                                            placeholder="9.99"
                                            value={form.price}
                                            onChange={change}
                                            aria-invalid={Boolean(errors.price)}
                                            aria-describedby={errors.price ? "price-error" : "price-preview"}
                                            className={`${inputBase} py-3 tabular-nums ${errors.price ? "border-red-500/50" : ""}`}
                                        />
                                        <span className="shrink-0 font-mono text-sm font-bold text-white/40">{currency || ""}</span>
                                    </div>
                                    <FieldError id="price-error">{errors.price}</FieldError>
                                    {!errors.price && (
                                        <p id="price-preview" className="mt-2 text-xs font-medium text-white/35" aria-live="polite">
                                            {preview ? `Players pay ${preview}.` : "Use a dot for cents, for example 9.99."}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {formError && (
                                <p role="alert" className="qs-fade mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                                    {formError}
                                </p>
                            )}

                            <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                <Link href={back} className={secondaryButton}>Cancel</Link>
                                <button type="submit" disabled={saving} className={`${primaryButton} py-2.5 sm:px-8`}>
                                    {saving && <span className="loader-sm" aria-hidden="true" />}
                                    {saving ? "Saving..." : editing ? "Save changes" : "Add product"}
                                </button>
                            </div>
                        </Panel>
                    </form>
                )}
            </div>

            <ConfirmDialog
                open={Boolean(guard.leaving)}
                title="Leave without saving?"
                confirmLabel="Leave"
                cancelLabel="Stay"
                danger
                onConfirm={guard.leave}
                onCancel={guard.stay}
            >
                {editing ? "Your changes to this product are not saved yet." : "This product is not added yet."}
            </ConfirmDialog>
        </main>
    );
}
