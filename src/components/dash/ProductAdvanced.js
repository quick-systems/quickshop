"use client";

// The product editor's advanced settings, each in its own collapsible section so a plain product stays a short
// form: options with their own prices, bundles, quantity and stock, a scheduled sale and publish window, and the
// badge and placement. Paid sections carry a plan lock; the server decides (see src/lib/product-save.js).
import { useId, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown, faPlus, faXmark } from "@fortawesome/free-solid-svg-icons";

import { useT } from "@/components/i18n/I18nProvider";
import { PlanLock } from "@/components/dash/UpgradePrompt";
import { Switch, fieldLabel, focusRing, iconDangerButton, inputBase, segmentClass, segmentGroup, smallButton } from "@/components/dash/ui";
import { BADGES, CONFIG_LIMITS, productVariants } from "@/lib/product-config";
import { rowKey } from "@/lib/product-form";
import { formatMoney } from "@/lib/currencies";
import { msg } from "@/lib/msg";

export const BADGE_LABELS = Object.freeze({
  new: msg("New"),
  popular: msg("Popular"),
  limited: msg("Limited"),
  bestValue: msg("Best value"),
  sale: msg("badge::Sale"),
});

function Section({ id, title, summary, lock, open, onToggle, children }) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02]">
      <div className="flex items-center gap-2 pr-3">
        <h3 className="min-w-0 flex-1">
          <button
            type="button"
            id={`${id}-toggle`}
            aria-expanded={open}
            aria-controls={`${id}-body`}
            onClick={onToggle}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-4 py-3.5 text-left ${focusRing}`}
          >
            <FontAwesomeIcon
              icon={faChevronDown}
              aria-hidden="true"
              className={`shrink-0 text-[11px] text-white/40 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-0" : "-rotate-90"}`}
            />
            <span className="min-w-0">
              <span className="block text-sm font-bold text-white">{title}</span>
              {summary && <span className="mt-0.5 block truncate text-xs font-medium text-white/40">{summary}</span>}
            </span>
          </button>
        </h3>
        {lock}
      </div>
      {open && (
        <div id={`${id}-body`} role="region" aria-labelledby={`${id}-toggle`} className="flex flex-col gap-5 border-t border-white/[0.06] px-4 pb-5 pt-4">
          {children}
        </div>
      )}
    </div>
  );
}

const helpClass = "mt-2 text-xs font-medium leading-5 text-white/35";

function MoneyInput({ id, value, onChange, currency, limits, placeholder, invalid, describedBy, label }) {
  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step={limits.step}
        min={limits.min}
        max={limits.max}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={`${inputBase} tabular-nums`}
      />
      {currency && <span className="shrink-0 font-mono text-xs font-bold text-white/40">{currency}</span>}
    </div>
  );
}

function VariantsSection({ form, update, currency, limits, locked, open, onToggle }) {
  const t = useT();
  const rows = form.variants;
  const setRow = (key, patch) => update({ variants: rows.map((row) => (row.key === key ? { ...row, ...patch } : row)) });
  const add = () => update({ variants: [...rows, { key: rowKey(), id: null, name: "", price: "", compareAtPrice: "", commands: "" }] });
  const remove = (key) => update({ variants: rows.filter((row) => row.key !== key) });
  const summary = rows.length ? t.n(rows.length, "{count} option", "{count} options") : t("One price for everyone");
  return (
    <Section id="product-variants" title={t("Options")} summary={summary} lock={locked ? <PlanLock plan="PRO" /> : null} open={open} onToggle={onToggle}>
      <p className="text-xs font-medium leading-5 text-white/45">
        {t("Sell the same product in several versions, such as 7, 30 or 90 days. Buyers pick one before adding it to the cart, and each option can run its own commands.")}
      </p>
      <div>
        <label htmlFor="variantLabel" className={fieldLabel}>{t("Option title")}</label>
        <input
          id="variantLabel"
          value={form.variantLabel}
          maxLength={CONFIG_LIMITS.variantLabel}
          placeholder={t("Duration")}
          onChange={(event) => update({ variantLabel: event.target.value })}
          className={`mt-2 ${inputBase}`}
        />
      </div>
      {rows.length > 0 && (
        <ol className="flex flex-col gap-3">
          {rows.map((row, index) => (
            <li key={row.key} className="rounded-lg border border-white/[0.06] bg-black/20 p-3">
              <div className="flex items-start gap-2">
                <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
                  <div>
                    <label htmlFor={`variant-${row.key}-name`} className={fieldLabel}>{t("Option {number}", { number: index + 1 })}</label>
                    <input
                      id={`variant-${row.key}-name`}
                      value={row.name}
                      maxLength={CONFIG_LIMITS.variantName}
                      placeholder={t("30 days")}
                      onChange={(event) => setRow(row.key, { name: event.target.value })}
                      className={`mt-2 ${inputBase}`}
                    />
                  </div>
                  <div>
                    <label htmlFor={`variant-${row.key}-price`} className={fieldLabel}>{t("Price")}</label>
                    <div className="mt-2">
                      <MoneyInput id={`variant-${row.key}-price`} value={row.price} onChange={(price) => setRow(row.key, { price })} currency={currency} limits={limits} placeholder="9.99" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor={`variant-${row.key}-was`} className={fieldLabel}>{t("Original price")}</label>
                    <div className="mt-2">
                      <MoneyInput id={`variant-${row.key}-was`} value={row.compareAtPrice} onChange={(compareAtPrice) => setRow(row.key, { compareAtPrice })} currency={currency} limits={limits} placeholder={t("(optional)")} />
                    </div>
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor={`variant-${row.key}-commands`} className={fieldLabel}>{t("Commands for this option")}</label>
                    <textarea
                      id={`variant-${row.key}-commands`}
                      rows={2}
                      value={row.commands}
                      placeholder={t("Empty: runs the product's commands")}
                      onChange={(event) => setRow(row.key, { commands: event.target.value })}
                      className={`mt-2 ${inputBase} resize-y font-mono text-xs leading-5`}
                    />
                  </div>
                </div>
                <button type="button" onClick={() => remove(row.key)} aria-label={t("Remove option {number}", { number: index + 1 })} className={`${iconDangerButton} mt-6`}>
                  <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={add} disabled={rows.length >= CONFIG_LIMITS.variants} className={smallButton}>
          <FontAwesomeIcon icon={faPlus} className="text-[10px]" aria-hidden="true" /> {t("Add an option")}
        </button>
        <span className="text-xs font-medium text-white/35">{t("Up to {count} options. The product price above shows before one is picked.", { count: CONFIG_LIMITS.variants })}</span>
      </div>
    </Section>
  );
}

function BundleSection({ form, update, candidates, locked, open, onToggle, isPart }) {
  const t = useT();
  const [pick, setPick] = useState("");
  const byId = useMemo(() => new Map(candidates.map((product) => [product.id, product])), [candidates]);
  const chosen = new Set(form.bundle.map((part) => part.productId));
  const available = candidates.filter((product) => !chosen.has(product.id));
  const add = () => {
    if (!pick) return;
    update({ bundle: [...form.bundle, { productId: pick, quantity: "1" }] });
    setPick("");
  };
  const summary = form.bundle.length ? t.n(form.bundle.length, "{count} product inside", "{count} products inside") : t("Not a bundle");
  return (
    <Section id="product-bundle" title={t("Bundle")} summary={summary} lock={locked ? <PlanLock plan="PRO" /> : null} open={open} onToggle={onToggle}>
      <p className="text-xs font-medium leading-5 text-white/45">
        {t("Every unit bought also delivers these products. Each runs its own commands on the server of its own mode.")}
      </p>
      {isPart ? (
        <p className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2 text-xs font-medium text-amber-200">
          {t("This product is part of another bundle, so it cannot be a bundle itself.")}
        </p>
      ) : (
        <>
          {form.bundle.length > 0 && (
            <ul className="flex flex-col gap-2">
              {form.bundle.map((part) => {
                const product = byId.get(part.productId);
                return (
                  <li key={part.productId} className="flex items-center gap-3 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2">
                    <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${product ? "text-white" : "text-white/40 line-through"}`}>
                      {product ? product.name : t("Deleted product")}
                    </span>
                    <label className="flex items-center gap-2 text-xs font-semibold text-white/50">
                      <span>{t("Units")}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={CONFIG_LIMITS.bundleQuantity}
                        step={1}
                        value={part.quantity}
                        onChange={(event) => update({ bundle: form.bundle.map((item) => (item.productId === part.productId ? { ...item, quantity: event.target.value } : item)) })}
                        className={`${inputBase} w-20 tabular-nums`}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => update({ bundle: form.bundle.filter((item) => item.productId !== part.productId) })}
                      aria-label={t("Remove {name} from the bundle", { name: product?.name ?? part.productId })}
                      className={iconDangerButton}
                    >
                      <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {form.bundle.length < CONFIG_LIMITS.bundle && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="bundle-pick" className="sr-only">{t("Product to add to the bundle")}</label>
              <select id="bundle-pick" value={pick} onChange={(event) => setPick(event.target.value)} className={`${inputBase} sm:flex-1`} disabled={!available.length}>
                <option value="">{available.length ? t("Choose a product") : t("No other plain products in this store")}</option>
                {available.map((product) => (
                  <option key={product.id} value={product.id}>{product.name}</option>
                ))}
              </select>
              <button type="button" onClick={add} disabled={!pick} className={smallButton}>
                <FontAwesomeIcon icon={faPlus} className="text-[10px]" aria-hidden="true" /> {t("Add to bundle")}
              </button>
            </div>
          )}
        </>
      )}
    </Section>
  );
}

function QuantitySection({ form, update, stockLocked, open, onToggle }) {
  const t = useT();
  const parts = [];
  if (form.minPerOrder && Number(form.minPerOrder) > 1) parts.push(t("At least {count} per order", { count: form.minPerOrder }));
  if (form.stock !== "") parts.push(Number(form.stock) === 0 ? t("Sold out") : t("{count} left", { count: form.stock }));
  return (
    <Section id="product-quantity" title={t("Quantity and stock")} summary={parts.join(" · ") || t("No minimum, unlimited stock")} open={open} onToggle={onToggle}>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="minPerOrder" className={fieldLabel}>{t("Minimum per order")}</label>
          <input
            id="minPerOrder"
            type="number"
            inputMode="numeric"
            min={1}
            max={CONFIG_LIMITS.minPerOrder}
            step={1}
            value={form.minPerOrder}
            placeholder="1"
            onChange={(event) => update({ minPerOrder: event.target.value })}
            aria-describedby="minPerOrder-help"
            className={`mt-2 ${inputBase} tabular-nums`}
          />
          <p id="minPerOrder-help" className={helpClass}>{t("Fewest units one order can hold, for example 5 crate keys.")}</p>
        </div>
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="stock" className={fieldLabel}>{t("Stock")}</label>
            {stockLocked && <PlanLock plan="PRO" />}
          </div>
          <input
            id="stock"
            type="number"
            inputMode="numeric"
            min={0}
            max={CONFIG_LIMITS.stockMax}
            step={1}
            value={form.stock}
            placeholder={t("Unlimited")}
            onChange={(event) => update({ stock: event.target.value })}
            aria-describedby="stock-help"
            className={`mt-2 ${inputBase} tabular-nums`}
          />
          <p id="stock-help" className={helpClass}>
            {t("Units left to sell. Each paid order takes its units; at 0 the product shows as sold out. Empty means unlimited.")}
          </p>
        </div>
      </div>
    </Section>
  );
}

function ScheduleSection({ form, update, currency, limits, locked, open, onToggle }) {
  const t = useT();
  const zone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {
      return "";
    }
  }, []);
  const hasVariants = productVariants({ config: { variants: form.variants.map((row) => ({ ...row, id: row.key })) } }).length > 0;
  const parts = [];
  if (form.saleOn) parts.push(form.saleMode === "price" && form.salePrice ? t("Sale at {price}", { price: currency ? formatMoney(Number(form.salePrice) || 0, currency) : form.salePrice }) : t("Sale {percent}% off", { percent: form.salePercent || "?" }));
  if (form.publishAt || form.unpublishAt) parts.push(t("Publish window set"));
  return (
    <Section id="product-schedule" title={t("Sale and schedule")} summary={parts.join(" · ") || t("No sale, always shown")} lock={locked ? <PlanLock plan="PRO" /> : null} open={open} onToggle={onToggle}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p id="sale-label" className="text-sm font-bold text-white">{t("Scheduled sale")}</p>
          <p id="sale-help" className="mt-1 text-xs font-medium text-white/40">{t("Lowers the price on its own between the dates you set, and puts it back afterwards.")}</p>
        </div>
        <Switch checked={form.saleOn} onChange={(saleOn) => update({ saleOn })} aria-labelledby="sale-label" aria-describedby="sale-help" />
      </div>
      {form.saleOn && (
        <div className="flex flex-col gap-4 rounded-lg border border-white/[0.06] bg-black/20 p-3">
          <div className="flex flex-wrap items-end gap-3">
            <div role="radiogroup" aria-label={t("Sale type")} className={segmentGroup}>
              <button type="button" role="radio" aria-checked={form.saleMode === "percent"} onClick={() => update({ saleMode: "percent" })} className={segmentClass(form.saleMode === "percent")}>
                {t("Percent off")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={form.saleMode === "price"}
                disabled={hasVariants}
                title={hasVariants ? t("A product with options takes a sale percent, not a sale price") : undefined}
                onClick={() => update({ saleMode: "price" })}
                className={segmentClass(form.saleMode === "price")}
              >
                {t("Sale price")}
              </button>
            </div>
            <div className="min-w-[8rem] flex-1">
              {form.saleMode === "price" && !hasVariants ? (
                <MoneyInput id="salePrice" value={form.salePrice} onChange={(salePrice) => update({ salePrice })} currency={currency} limits={limits} placeholder="4.99" label={t("Sale price")} />
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    id="salePercent"
                    type="number"
                    inputMode="numeric"
                    min={CONFIG_LIMITS.salePercentMin}
                    max={CONFIG_LIMITS.salePercentMax}
                    step={1}
                    value={form.salePercent}
                    placeholder="20"
                    aria-label={t("Percent off")}
                    onChange={(event) => update({ salePercent: event.target.value })}
                    className={`${inputBase} tabular-nums`}
                  />
                  <span className="shrink-0 font-mono text-xs font-bold text-white/40">%</span>
                </div>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="saleStart" className={fieldLabel}>{t("Starts")}</label>
              <input id="saleStart" type="datetime-local" value={form.saleStart} onChange={(event) => update({ saleStart: event.target.value })} className={`mt-2 ${inputBase}`} />
              <p className={helpClass}>{t("Empty: starts when you save.")}</p>
            </div>
            <div>
              <label htmlFor="saleEnd" className={fieldLabel}>{t("Ends")}</label>
              <input id="saleEnd" type="datetime-local" value={form.saleEnd} onChange={(event) => update({ saleEnd: event.target.value })} className={`mt-2 ${inputBase}`} />
              <p className={helpClass}>{t("Empty: runs until you switch it off.")}</p>
            </div>
          </div>
          <label className={`flex items-center gap-2 text-xs font-semibold ${form.saleEnd ? "text-white/70" : "text-white/30"}`}>
            <input type="checkbox" checked={form.countdown && Boolean(form.saleEnd)} disabled={!form.saleEnd} onChange={(event) => update({ countdown: event.target.checked })} className="h-4 w-4 accent-purple-500" />
            {t("Show a countdown to the end of the sale")}
          </label>
        </div>
      )}
      <div>
        <p className="text-sm font-bold text-white">{t("Publish window")}</p>
        <p className="mt-1 text-xs font-medium text-white/40">{t("The product shows in your store only between these times. Leave both empty to show it always.")}</p>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="publishAt" className={fieldLabel}>{t("Show from")}</label>
            <input id="publishAt" type="datetime-local" value={form.publishAt} onChange={(event) => update({ publishAt: event.target.value })} className={`mt-2 ${inputBase}`} />
          </div>
          <div>
            <label htmlFor="unpublishAt" className={fieldLabel}>{t("Hide after")}</label>
            <input id="unpublishAt" type="datetime-local" value={form.unpublishAt} onChange={(event) => update({ unpublishAt: event.target.value })} className={`mt-2 ${inputBase}`} />
          </div>
        </div>
      </div>
      {zone && <p className="text-xs font-medium text-white/35">{t("Times are in your time zone, {zone}. Buyers everywhere see the change at the same moment.", { zone })}</p>}
    </Section>
  );
}

function DisplaySection({ form, update, open, onToggle }) {
  const t = useT();
  const parts = [];
  if (form.badge) parts.push(form.badgeText || t(BADGE_LABELS[form.badge] ?? BADGE_LABELS.new));
  if (form.featured) parts.push(t("Featured"));
  return (
    <Section id="product-display" title={t("Badge and placement")} summary={parts.join(" · ") || t("No badge")} open={open} onToggle={onToggle}>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="badge" className={fieldLabel}>{t("Badge")}</label>
          <select id="badge" value={form.badge} onChange={(event) => update({ badge: event.target.value })} className={`mt-2 ${inputBase}`}>
            <option value="">{t("No badge")}</option>
            {BADGES.map((badge) => (
              <option key={badge} value={badge}>{t(BADGE_LABELS[badge])}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="badgeText" className={fieldLabel}>{t("Badge text")} <span className="font-medium text-white/35">{t("(optional)")}</span></label>
          <input
            id="badgeText"
            value={form.badgeText}
            maxLength={CONFIG_LIMITS.badgeText}
            disabled={!form.badge}
            placeholder={form.badge ? t(BADGE_LABELS[form.badge]) : t("Pick a badge first")}
            onChange={(event) => update({ badgeText: event.target.value })}
            className={`mt-2 ${inputBase}`}
          />
        </div>
        <div>
          <label htmlFor="position" className={fieldLabel}>{t("Position")}</label>
          <input
            id="position"
            type="number"
            inputMode="numeric"
            step={1}
            min={-CONFIG_LIMITS.position}
            max={CONFIG_LIMITS.position}
            value={form.position}
            placeholder="0"
            onChange={(event) => update({ position: event.target.value })}
            aria-describedby="position-help"
            className={`mt-2 ${inputBase} tabular-nums`}
          />
          <p id="position-help" className={helpClass}>{t("Lower numbers show first. Products with the same number keep the order they were added in.")}</p>
        </div>
        <div className="flex items-start justify-between gap-4 sm:pt-6">
          <div>
            <p id="featured-label" className="text-sm font-bold text-white">{t("Featured")}</p>
            <p id="featured-help" className="mt-1 text-xs font-medium text-white/40">{t("Shown first and in the featured section of your store.")}</p>
          </div>
          <Switch checked={form.featured} onChange={(featured) => update({ featured })} aria-labelledby="featured-label" aria-describedby="featured-help" />
        </div>
      </div>
    </Section>
  );
}

/** Which sections start open: the ones already holding something. */
export function initialSections(form) {
  return {
    variants: form.variants.length > 0,
    bundle: form.bundle.length > 0,
    quantity: Boolean(form.minPerOrder) || form.stock !== "",
    schedule: form.saleOn || Boolean(form.publishAt || form.unpublishAt),
    display: Boolean(form.badge) || form.featured || Boolean(form.position),
  };
}

export default function ProductAdvanced({ form, setForm, currency, limits, candidates, features, sections, setSections, isPart }) {
  const t = useT();
  const headingId = useId();
  const update = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const toggle = (key) => () => setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  const paid = features ?? {};
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div>
        <h2 id={headingId} className="text-sm font-bold text-white">{t("More settings")}</h2>
        <p className="mt-1 text-xs font-medium text-white/35">{t("All optional. Open a section to set it up.")}</p>
      </div>
      <VariantsSection form={form} update={update} currency={currency} limits={limits} locked={paid.advancedProducts === false} open={sections.variants} onToggle={toggle("variants")} />
      <BundleSection form={form} update={update} candidates={candidates} locked={paid.advancedProducts === false} open={sections.bundle} onToggle={toggle("bundle")} isPart={isPart} />
      <QuantitySection form={form} update={update} stockLocked={paid.advancedProducts === false} open={sections.quantity} onToggle={toggle("quantity")} />
      <ScheduleSection form={form} update={update} currency={currency} limits={limits} locked={paid.scheduledPromotions === false} open={sections.schedule} onToggle={toggle("schedule")} />
      <DisplaySection form={form} update={update} open={sections.display} onToggle={toggle("display")} />
    </section>
  );
}
