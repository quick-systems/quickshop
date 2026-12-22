"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBox, faCheck, faClone } from "@fortawesome/free-solid-svg-icons";
import LogoUpload from "@/components/LogoUpload";
import ConfirmDialog from "@/components/ConfirmDialog";
import useUnsavedGuard from "@/components/useUnsavedGuard";
import { useToast } from "@/components/ToastContext";
import { useT } from "@/components/i18n/I18nProvider";
import { Skeleton } from "@/components/Skeleton";
import CommandEditor, { commandRowsAction, createCommandRows, firstCommandProblem } from "@/components/dash/CommandEditor";
import { EmptyState, ErrorState, FieldError, PageHeader, Panel, RedirectingNotice, inputBase, pageClass, primaryButton, secondaryButton, shakeClass, Switch, labelClass } from "@/components/dash/ui";
import { formatMoney, minimumOrder } from "@/lib/currencies";
import { localeInfo } from "@/lib/locales";
import { storefrontText } from "@/lib/storefront-i18n";
import {
    PRODUCT_LIMITS,
    checkCompareAtPrice,
    checkMaxPerOrder,
    checkProductAction,
    checkProductDescription,
    checkProductName,
    checkProductPrice,
    productPriceLimits,
} from "@/lib/product-input";
import { exampleValues } from "@/lib/product-commands";
import { CONFIG_MESSAGES, bundleParts, parseProductConfig, parseStock } from "@/lib/product-config";
import { EXTRA_DEFAULTS, badLocalInput, configFromForm, extrasFromProduct } from "@/lib/product-form";
import ProductAdvanced, { initialSections } from "@/components/dash/ProductAdvanced";
import { UpgradePrompt, isPlanDenial } from "@/components/dash/UpgradePrompt";

const EMPTY = { name: "", icon: "", price: "", categoryId: "", description: "", compareAtPrice: "", maxPerOrder: "", hidden: false, ...EXTRA_DEFAULTS };

function snapshot(form, commands) {
    return JSON.stringify({
        ...EMPTY,
        ...form,
        price: String(form?.price ?? ""),
        compareAtPrice: String(form?.compareAtPrice ?? ""),
        maxPerOrder: String(form?.maxPerOrder ?? ""),
        action: commandRowsAction(commands),
    });
}

function formFields(product) {
    return {
        name: product.name ?? "",
        icon: product.icon ?? "",
        price: product.price ?? "",
        categoryId: product.categoryId || "",
        description: product.description ?? "",
        compareAtPrice: product.compareAtPrice ?? "",
        maxPerOrder: product.maxPerOrder ?? "",
        hidden: product.hidden === true,
        ...extrasFromProduct(product),
    };
}

function copyName(name, label = "(copy)") {
    const suffix = ` ${label}`;
    const base = String(name ?? "").trim();
    return base.length + suffix.length > PRODUCT_LIMITS.name ? base.slice(0, PRODUCT_LIMITS.name - suffix.length).trimEnd() + suffix : base + suffix;
}

function ProductPreview({ form, currency, locale }) {
    const t = useT();
    const price = Number(form.price);
    const priceText = currency && Number.isFinite(price) && price > 0 ? formatMoney(price, currency) : null;
    const compare = Number(form.compareAtPrice);
    const was = priceText && Number.isFinite(compare) && compare > price ? formatMoney(compare, currency) : null;
    const name = String(form.name).trim();
    const description = String(form.description).trim();
    return (
        <div lang={localeInfo(locale).html} data-lang-ignore aria-label={t("Product preview")}>
            <div className={`relative rounded-2xl border border-white/[0.08] bg-[#0b0a0e] p-4 transition-opacity duration-300 ${form.hidden ? "opacity-45" : "opacity-100"}`}>
                <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-white/5 bg-white/[0.03]">
                    {form.icon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={form.icon} src={form.icon} alt="" className="qs-swap h-full w-full object-contain p-5" />
                    ) : (
                        <FontAwesomeIcon icon={faBox} className="text-2xl text-white/15" aria-hidden="true" />
                    )}
                </div>
                <p className={`mt-4 break-words font-bold ${name ? "text-white" : "text-white/30"}`}>{name || t("Diamond rank")}</p>
                {description && <p className="mt-1 line-clamp-3 whitespace-pre-line break-words text-xs font-medium leading-5 text-white/50">{description}</p>}
                <p className="mt-3 flex flex-wrap items-baseline gap-x-2 tabular-nums">
                    {priceText ? <span className="text-lg font-semibold tracking-[-0.02em] text-white">{priceText}</span> : <span className="text-sm font-bold text-white/30">{t("Set a price")}</span>}
                    {was && <s className="text-xs font-bold text-white/35">{was}</s>}
                </p>
                <span className="mt-4 block truncate rounded-lg bg-purple-500/80 px-3 py-2 text-center text-xs font-bold text-white">{storefrontText(locale, "addToCart")}</span>
            </div>
            <p className="mt-3 text-xs font-medium text-white/35" aria-live="polite">
                {form.hidden ? t("Hidden from your store until you switch it on.") : t("Updates as you type. Your theme sets the final look.")}
            </p>
        </div>
    );
}

function FormSkeleton() {
    return (
        <div className="mt-8 rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8" aria-hidden="true">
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
    const t = useT();

    const [form, setForm] = useState(EMPTY);
    const [commands, setCommands] = useState(() => createCommandRows(""));
    const [saved, setSaved] = useState(() => snapshot(EMPTY, []));
    const [currency, setCurrency] = useState(null);
    const [locale, setLocale] = useState("en");
    const [shopName, setShopName] = useState("");
    const [categories, setCategories] = useState([]);
    const [loadState, setLoadState] = useState("loading");
    const [errors, setErrors] = useState({});
    const [attempt, setAttempt] = useState(0);
    const [formError, setFormError] = useState(null);
    const [saving, setSaving] = useState(false);
    const [done, setDone] = useState(false);
    const [catalog, setCatalog] = useState({ products: [], plan: null });
    const [sections, setSections] = useState(() => initialSections(EMPTY));
    const [savedStock, setSavedStock] = useState("");
    const [denial, setDenial] = useState(null);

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
            const [res, cats, copied, list] = await Promise.all([
                main,
                fetch(`/api/shops/${shopId}/categories`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
                source,
                // The store's products (for bundles) and the plan's product features.
                fetch(`/api/shops/${shopId}/products`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
            ]);
            const data = await res.json().catch(() => ({}));
            if (res.status === 404) {
                setLoadState("missing");
                return;
            }
            if (!res.ok || data.error) throw new Error("load");
            if (!cats.error && Array.isArray(cats.categories)) setCategories(cats.categories);
            if (!list.error && Array.isArray(list.products)) setCatalog({ products: list.products, plan: list.plan ?? null });
            if (editing) {
                if (!data.product) throw new Error("product");
                const next = formFields(data.product);
                const rows = createCommandRows(data.product.action ?? "");
                setForm(next);
                setCommands(rows);
                setSaved(snapshot(next, rows));
                setSavedStock(next.stock);
                setSections(initialSections(next));
                setCurrency(data.product.currency || null);
                setShopName(data.product.shopName || "");
            } else {
                setCurrency(data.shop?.currency || null);
                setShopName(data.shop?.name || "");
                if (data.shop?.locale) setLocale(data.shop.locale);
                const original = copied?.product;
                if (original && !copied.error) {
                    const categoryIds = Array.isArray(cats.categories) ? cats.categories.map((category) => category.id) : [];
                    const fields = formFields(original);
                    // A copy keeps the options, bundle, sale and the rest of the settings.
                    setForm({
                        ...fields,
                        name: copyName(original.name, t("(copy)")),
                        categoryId: fields.categoryId && categoryIds.includes(fields.categoryId) ? fields.categoryId : "",
                    });
                    setSections(initialSections(fields));
                    setCommands(createCommandRows(original.action ?? ""));
                }
            }
            setLoadState("ready");
        } catch {
            setLoadState("error");
        }
    }, [editing, productId, shopId, copyFrom, t]);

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
        if (name.error) found.name = `${t.api(name.error)}.`;
        const problem = firstCommandProblem(commands);
        const action = checkProductAction(commandRowsAction(commands));
        if (problem) found.action = t("Fix the command marked in red first.");
        else if (action.error) found.action = `${t.api(action.error)}.`;
        const price = checkProductPrice(form.price, currency);
        if (price.error) found.price = `${t.api(price.error)}.`;
        const description = checkProductDescription(form.description);
        if (description.error) found.description = `${t.api(description.error)}.`;
        const compareAtPrice = checkCompareAtPrice(form.compareAtPrice, price.value, currency);
        if (compareAtPrice.error) found.compareAtPrice = `${t.api(compareAtPrice.error)}.`;
        const maxPerOrder = checkMaxPerOrder(form.maxPerOrder);
        if (maxPerOrder.error) found.maxPerOrder = `${t.api(maxPerOrder.error)}.`;
        const config = configFromForm(form);
        const extras = [form.saleStart, form.saleEnd, form.publishAt, form.unpublishAt].some(badLocalInput)
            ? { error: CONFIG_MESSAGES.date }
            : parseProductConfig(config, { prices: productPriceLimits(currency), price: price.value, productId, maxPerOrder: maxPerOrder.value });
        if (extras.error) found.config = `${t.api(extras.error)}.`;
        const stock = parseStock(form.stock);
        if (stock.error) found.config = found.config ?? `${t.api(stock.error)}.`;
        setErrors(found);
        if (Object.keys(found).length) {
            setAttempt((value) => value + 1);
            return;
        }

        setSaving(true);
        setFormError(null);
        setDenial(null);
        // Stock goes out only when the seller changed it, so saving other fields never puts back units sold meanwhile.
        const sendStock = editing ? String(form.stock) !== String(savedStock) : stock.value != null;
        try {
            const res = await fetch(editing ? `/api/products/${productId}` : `/api/shops/${shopId}/products`, {
                method: editing ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    // The plain fields; the advanced ones go out as config (and stock) below.
                    name: form.name,
                    icon: form.icon,
                    price: form.price,
                    categoryId: form.categoryId,
                    action: action.value ?? "",
                    description: description.value ?? "",
                    compareAtPrice: compareAtPrice.value,
                    maxPerOrder: maxPerOrder.value,
                    hidden: form.hidden === true,
                    config,
                    ...(sendStock ? { stock: stock.value } : {}),
                    ...(editing ? { currency: currency || "$" } : {}),
                }),
            });
            const data = await res.json();
            if (!data.error) {
                setDone(true);
                toast(
                    editing ? t("Product saved") : t("Product added"),
                    form.hidden
                        ? t("{name} is saved and hidden from your store.", { name: String(form.name).trim() })
                        : editing ? t("Your changes are live in the store.") : t("{name} is now in your store.", { name: String(form.name).trim() }),
                    { type: "success" }
                );
                router.push(back);
                return;
            }
            if (isPlanDenial(data)) setDenial(data);
            else setFormError(data.message ? t.api(data.message) : t("Something went wrong. Please try again."));
        } catch {
            setFormError(t("Something went wrong. Please try again."));
        }
        setSaving(false);
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const priceNumber = Number(form.price);
    const preview = currency && Number.isFinite(priceNumber) && priceNumber > 0 ? formatMoney(priceNumber, currency) : null;
    const priceLimits = productPriceLimits(currency);
    const minimum = currency ? minimumOrder(currency) : null;
    const belowMinimum = preview && minimum !== null && priceNumber < minimum;
    const examples = exampleValues({ product: form.name, price: form.price, currency, shop: shopName });
    const compareNumber = Number(form.compareAtPrice);
    const salePreview = preview && Number.isFinite(compareNumber) && compareNumber > priceNumber ? formatMoney(compareNumber, currency) : null;

    const shake = (field) => (errors[field] ? shakeClass(attempt) : "");
    // Bundles hold plain products of this store, never another bundle or the product itself.
    const bundleCandidates = catalog.products.filter((product) => product.id !== productId && !bundleParts(product).length);
    const isPart = Boolean(productId) && catalog.products.some((product) => product.id !== productId && bundleParts(product).some((part) => part.productId === productId));

    return (
        <main className={pageClass}>
            <div className={`mx-auto w-full ${editing ? "max-w-2xl" : "max-w-5xl"}`}>
                <PageHeader
                    back={{ href: back, label: t("Products") }}
                    eyebrow={t("PRODUCTS")}
                    title={editing ? t("Edit product") : copyFrom && form.name ? t("Duplicate product") : t("Add a product")}
                    description={editing ? t("Changes show in your store as soon as you save.") : t("Players can buy it as soon as you save.")}
                    actions={
                        editing && loadState === "ready" ? (
                            <Link href={`/app/shop/${shopId}/products/new?from=${encodeURIComponent(productId)}`} className={secondaryButton}>
                                <FontAwesomeIcon icon={faClone} className="text-xs" /> {t("Duplicate")}
                            </Link>
                        ) : null
                    }
                />

                {loadState === "loading" ? (
                    <FormSkeleton />
                ) : loadState === "missing" ? (
                    <div className="mt-8">
                        <EmptyState icon={faBox} title={editing ? t("This product is not available") : t("This shop is not available")} text={editing ? t("It may have been deleted.") : t("It may have been deleted, or you are no longer on its team.")} action={<Link href={back} className={primaryButton}>{t("Back to products")}</Link>} />
                    </div>
                ) : loadState === "error" ? (
                    <div className="mt-8">
                        <ErrorState title={editing ? t("The product could not be loaded") : t("The form could not be loaded")} text={t("Check your connection and try again.")} onRetry={() => { setLoadState("loading"); load(); }} />
                    </div>
                ) : (
                    <div className={editing ? "" : "lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-8"}>
                        <form onSubmit={submit} noValidate className="mt-8 min-w-0">
                            <Panel className="qs-rise">
                                <div className="flex flex-col gap-6">
                                    <div>
                                        <label htmlFor="name" className="text-sm font-bold text-white">{t("Name")}</label>
                                        <input
                                            id="name"
                                            name="name"
                                            placeholder={t("Diamond rank")}
                                            value={form.name}
                                            onChange={change}
                                            maxLength={PRODUCT_LIMITS.name}
                                            aria-invalid={Boolean(errors.name)}
                                            aria-describedby={errors.name ? "name-error" : undefined}
                                            className={`mt-3 ${inputBase} py-3 ${errors.name ? "border-red-500/50" : ""} ${shake("name")}`}
                                        />
                                        <FieldError id="name-error">{errors.name}</FieldError>
                                    </div>

                                    <div>
                                        <div className="flex items-baseline justify-between gap-3">
                                            <label htmlFor="description" className="text-sm font-bold text-white">
                                                {t("Description")} <span className="font-medium text-white/35">{t("(optional)")}</span>
                                            </label>
                                            <span className={`font-mono text-[11px] tabular-nums ${form.description.length > PRODUCT_LIMITS.description ? "text-red-400" : "text-white/35"}`}>
                                                {form.description.length} / {PRODUCT_LIMITS.description}
                                            </span>
                                        </div>
                                        <textarea
                                            id="description"
                                            name="description"
                                            rows={3}
                                            placeholder={t("Prefix, /fly and a starter kit every week.")}
                                            value={form.description}
                                            onChange={change}
                                            maxLength={PRODUCT_LIMITS.description}
                                            aria-invalid={Boolean(errors.description)}
                                            aria-describedby={errors.description ? "description-error" : "description-help"}
                                            className={`mt-3 ${inputBase} resize-y py-3 leading-6 ${errors.description ? "border-red-500/50" : ""} ${shake("description")}`}
                                        />
                                        <FieldError id="description-error">{errors.description}</FieldError>
                                        {!errors.description && (
                                            <p id="description-help" className="mt-2 text-xs font-medium text-white/35">{t("Shown under the name on your store. Line breaks are kept.")}</p>
                                        )}
                                    </div>

                                    <div>
                                        <p className="text-sm font-bold text-white">{t("Product image")}</p>
                                        <div className="mt-3">
                                            <LogoUpload
                                                value={form.icon}
                                                onChange={(url) => setForm((prev) => ({ ...prev, icon: url }))}
                                                kind="products"
                                                shopId={shopId}
                                                onError={(message) => toast(t("Upload failed"), t.api(message), { type: "error" })}
                                            />
                                        </div>
                                        <p className="mt-2 text-xs font-medium text-white/35">{t("Shown next to the product on your store page.")}</p>
                                    </div>

                                    {categories.length > 0 && (
                                        <div>
                                            <label htmlFor="categoryId" className="text-sm font-bold text-white">{t("Server mode")}</label>
                                            <select id="categoryId" name="categoryId" value={form.categoryId} onChange={change} className={`mt-3 ${inputBase} py-3`}>
                                                <option value="">{t("No specific mode, shows in All")}</option>
                                                {categories.map((category) => (
                                                    <option key={category.id} value={category.id}>{category.name}</option>
                                                ))}
                                            </select>
                                            <p className="mt-2 text-xs font-medium text-white/35">{t("Orders go to the server of this mode.")}</p>
                                        </div>
                                    )}

                                    <div className={shake("action")}>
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
                                            {t("Run in your server console when the order is delivered, top to bottom, once for every unit bought. Type {brace} for variables such as {example}. Enter adds a command, Alt+Up and Alt+Down move it.", {
                                                brace: <code className="rounded bg-white/10 px-1 font-mono text-purple-300">{"{"}</code>,
                                                example: <code className="rounded bg-white/10 px-1 font-mono text-purple-300">{"{player}"}</code>,
                                            })}
                                        </p>
                                    </div>

                                    <div>
                                        <label htmlFor="price" className="text-sm font-bold text-white">{t("Price")}</label>
                                        <div className="mt-3 flex items-center gap-3">
                                            <input
                                                id="price"
                                                type="number"
                                                step={priceLimits.step}
                                                min={priceLimits.min}
                                                max={priceLimits.max}
                                                inputMode="decimal"
                                                name="price"
                                                placeholder="9.99"
                                                value={form.price}
                                                onChange={change}
                                                aria-invalid={Boolean(errors.price)}
                                                aria-describedby={errors.price ? "price-error" : "price-preview"}
                                                className={`${inputBase} py-3 tabular-nums ${errors.price ? "border-red-500/50" : ""} ${shake("price")}`}
                                            />
                                            <span className="shrink-0 font-mono text-sm font-bold text-white/40">{currency || ""}</span>
                                        </div>
                                        <FieldError id="price-error">{errors.price}</FieldError>
                                        {!errors.price && (
                                            <p id="price-preview" className="mt-2 text-xs font-medium text-white/35" aria-live="polite">
                                                {preview ? (salePreview ? t("Players pay {price}, shown next to {was} crossed out.", { price: preview, was: salePreview }) : t("Players pay {price}.", { price: preview })) : priceLimits.step >= 1 ? t("Whole numbers only, for example 1500.") : t("Use a dot for cents, for example 9.99.")}
                                                {belowMinimum && ` ${t("Paid orders must total at least {amount}, so players buy more than one, or get it with a voucher.", { amount: formatMoney(minimum, currency) })}`}
                                            </p>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                                        <div>
                                            <label htmlFor="compareAtPrice" className="text-sm font-bold text-white">
                                                {t("Original price")} <span className="font-medium text-white/35">{t("(optional)")}</span>
                                            </label>
                                            <div className="mt-3 flex items-center gap-3">
                                                <input
                                                    id="compareAtPrice"
                                                    type="number"
                                                    step={priceLimits.step}
                                                    min={priceLimits.min}
                                                    max={priceLimits.max}
                                                    inputMode="decimal"
                                                    name="compareAtPrice"
                                                    placeholder="14.99"
                                                    value={form.compareAtPrice}
                                                    onChange={change}
                                                    aria-invalid={Boolean(errors.compareAtPrice)}
                                                    aria-describedby={errors.compareAtPrice ? "compareAtPrice-error" : "compareAtPrice-help"}
                                                    className={`${inputBase} py-3 tabular-nums ${errors.compareAtPrice ? "border-red-500/50" : ""} ${shake("compareAtPrice")}`}
                                                />
                                                <span className="shrink-0 font-mono text-sm font-bold text-white/40">{currency || ""}</span>
                                            </div>
                                            <FieldError id="compareAtPrice-error">{errors.compareAtPrice}</FieldError>
                                            {!errors.compareAtPrice && (
                                                <p id="compareAtPrice-help" className="mt-2 text-xs font-medium text-white/35">{t("Shown crossed out next to the price, for a sale.")}</p>
                                            )}
                                        </div>
                                        <div>
                                            <label htmlFor="maxPerOrder" className="text-sm font-bold text-white">
                                                {t("Limit per order")} <span className="font-medium text-white/35">{t("(optional)")}</span>
                                            </label>
                                            <input
                                                id="maxPerOrder"
                                                type="number"
                                                step="1"
                                                min={1}
                                                max={PRODUCT_LIMITS.maxPerOrder}
                                                inputMode="numeric"
                                                name="maxPerOrder"
                                                placeholder={t("No limit")}
                                                value={form.maxPerOrder}
                                                onChange={change}
                                                aria-invalid={Boolean(errors.maxPerOrder)}
                                                aria-describedby={errors.maxPerOrder ? "maxPerOrder-error" : "maxPerOrder-help"}
                                                className={`mt-3 ${inputBase} py-3 tabular-nums ${errors.maxPerOrder ? "border-red-500/50" : ""} ${shake("maxPerOrder")}`}
                                            />
                                            <FieldError id="maxPerOrder-error">{errors.maxPerOrder}</FieldError>
                                            {!errors.maxPerOrder && (
                                                <p id="maxPerOrder-help" className="mt-2 text-xs font-medium text-white/35">{t("Use 1 for ranks a player only needs once.")}</p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-start justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                                        <div>
                                            <p id="visible-label" className="text-sm font-bold text-white">{t("Show in store")}</p>
                                            <p id="visible-help" className="mt-1 text-xs font-medium text-white/40">
                                                {form.hidden
                                                    ? t("Hidden: players cannot see or buy it. Vouchers for it still work.")
                                                    : t("Players can see and buy it.")}
                                            </p>
                                        </div>
                                        <Switch
                                            checked={!form.hidden}
                                            onChange={(visible) => setForm((prev) => ({ ...prev, hidden: !visible }))}
                                            aria-labelledby="visible-label"
                                            aria-describedby="visible-help"
                                        />
                                    </div>
                                </div>

                                <div className="mt-8">
                                    <ProductAdvanced
                                        form={form}
                                        setForm={(update) => {
                                            setForm(update);
                                            if (errors.config) setErrors((prev) => ({ ...prev, config: undefined }));
                                        }}
                                        currency={currency}
                                        limits={priceLimits}
                                        candidates={bundleCandidates}
                                        features={catalog.plan?.features}
                                        sections={sections}
                                        setSections={setSections}
                                        isPart={isPart}
                                    />
                                    <FieldError id="config-error">{errors.config}</FieldError>
                                </div>

                                {denial && <UpgradePrompt denial={denial} onDismiss={() => setDenial(null)} className="mt-6" />}

                                {formError && (
                                    <p role="alert" className="qs-error-in mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                                        {formError}
                                    </p>
                                )}

                                <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                    <Link href={back} className={`${secondaryButton} qs-press`}>{t("Cancel")}</Link>
                                    <button type="submit" disabled={saving} className={`${primaryButton} qs-press py-2.5 sm:px-8`}>
                                        {done ? (
                                            <FontAwesomeIcon icon={faCheck} className="qs-mark text-xs" aria-hidden="true" />
                                        ) : (
                                            saving && <span className="loader-sm" aria-hidden="true" />
                                        )}
                                        {done ? (editing ? t("Saved") : t("Added")) : saving ? t("Saving...") : editing ? t("Save changes") : t("Add product")}
                                    </button>
                                </div>
                            </Panel>
                        </form>
                        {!editing && (
                            <aside className="qs-rise mt-8 hidden lg:sticky lg:top-10 lg:block" style={{ "--i": 2 }}>
                                <p className={`mb-3 ${labelClass}`}>{t("STORE PREVIEW")}</p>
                                <ProductPreview form={form} currency={currency} locale={locale} />
                            </aside>
                        )}
                    </div>
                )}
            </div>

            <ConfirmDialog
                open={Boolean(guard.leaving)}
                title={t("Leave without saving?")}
                confirmLabel={t("Leave")}
                cancelLabel={t("Stay")}
                danger
                onConfirm={guard.leave}
                onCancel={guard.stay}
            >
                {editing ? t("Your changes to this product are not saved yet.") : t("This product is not added yet.")}
            </ConfirmDialog>
        </main>
    );
}
