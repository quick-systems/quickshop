"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faDesktop, faMobileScreenButton, faRotateLeft } from "@fortawesome/free-solid-svg-icons";

import ConfirmDialog from "@/components/ConfirmDialog";
import { PageSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastContext";
import ColorPicker from "@/components/ui/ColorPicker";
import useUnsavedGuard from "@/components/useUnsavedGuard";
import { ErrorState, PageHeader, chipClass, fieldLabel, focusRing, pageClass, primaryButton, secondaryButton, segmentClass, segmentGroup } from "@/components/dash/ui";
import { Segmented, Select, Toggle } from "@/components/theme-editor/Controls";
import SectionOrder from "@/components/theme-editor/SectionOrder";
import { ENUMS, FONT_STACKS } from "@/lib/theme-contract";
import { FONT_LABELS } from "@/lib/theme-editor";

const PREVIEW = "qs-theme-preview";
const READY = "qs-theme-preview-ready";
const STATUS = "qs-theme-preview-status";

const labels = (values, names = {}) => values.map((value) => ({ value, label: names[value] ?? String(value).charAt(0).toUpperCase() + String(value).slice(1) }));

const GROUPS = [
  { id: "colors", title: "Colors" },
  { id: "type", title: "Typography" },
  { id: "header", title: "Header" },
  { id: "products", title: "Products" },
  { id: "controls", title: "Navigation and buttons" },
  { id: "sections", title: "Sections" },
  { id: "footer", title: "Footer and motion" },
];

function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** One setting with a "Reset" link while it differs from the theme. */
function Setting({ changed, onReset, disabled, children }) {
  return (
    <div className="relative">
      {changed && !disabled && (
        <button
          type="button"
          onClick={onReset}
          className={`absolute right-0 top-0 z-[1] inline-flex cursor-pointer items-center gap-1 rounded text-[11px] font-semibold text-purple-300 transition-colors duration-200 hover:text-white ${focusRing}`}
        >
          <FontAwesomeIcon icon={faRotateLeft} className="text-[9px]" aria-hidden="true" /> Theme default
        </button>
      )}
      {children}
    </div>
  );
}

export default function ShopLook() {
  const { status } = useSession();
  const { id } = useParams();
  const { toast } = useToast();
  const frame = useRef(null);
  const [state, setState] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [info, setInfo] = useState(null);
  const [draft, setDraft] = useState({ appearance: {}, palette: "default" });
  const [saved, setSaved] = useState({ appearance: {}, palette: "default" });
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [previewError, setPreviewError] = useState(null);
  const [device, setDevice] = useState("desktop");
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      signIn("discord", { callbackUrl: window.location.href });
      return undefined;
    }
    if (status !== "authenticated") return undefined;
    let active = true;
    fetch(`/api/shops/${encodeURIComponent(id)}/appearance`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.error) {
          setState("error");
          setInfo({ message: data.message });
          return;
        }
        const loaded = { appearance: data.appearance ?? {}, palette: data.palette ?? "default" };
        setInfo(data);
        setDraft(loaded);
        setSaved(loaded);
        setState("ready");
      })
      .catch(() => active && setState("error"));
    return () => {
      active = false;
    };
  }, [status, id, attempt]);

  const canEdit = Boolean(info?.canEdit);
  const dirty = state === "ready" && !same(draft, saved);
  const guard = useUnsavedGuard(dirty && !busy);
  const defaults = info?.defaults ?? {};
  const palette = useMemo(() => info?.palettes?.find((entry) => entry.id === draft.palette) ?? info?.palettes?.[0] ?? null, [info, draft.palette]);
  const value = (key) => (Object.hasOwn(draft.appearance, key) ? draft.appearance[key] : key === "accent" || key === "accent2" ? (palette?.swatch?.[key] ?? defaults[key]) : defaults[key]);
  const changed = (key) => Object.hasOwn(draft.appearance, key);
  const set = (key, next) => setDraft((current) => ({ ...current, appearance: { ...current.appearance, [key]: next } }));
  const clear = (key) =>
    setDraft((current) => {
      const appearance = { ...current.appearance };
      delete appearance[key];
      return { ...current, appearance };
    });

  // Every change goes to the preview frame, which asks the server for the new look.
  const post = useCallback(() => {
    if (!canEdit) return;
    frame.current?.contentWindow?.postMessage({ type: PREVIEW, appearance: draft.appearance, palette: draft.palette }, window.location.origin);
  }, [canEdit, draft]);

  useEffect(() => {
    if (!ready) return undefined;
    const timer = setTimeout(post, 120);
    return () => clearTimeout(timer);
  }, [ready, post]);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === READY) setReady(true);
      if (event.data?.type === STATUS) setPreviewError(event.data.ok ? null : event.data.message || "Preview failed");
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const save = useCallback(async () => {
    if (!dirty || busy || !canEdit) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/shops/${encodeURIComponent(id)}/appearance`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appearance: draft.appearance, palette: draft.palette }),
      });
      const data = await res.json().catch(() => ({ error: true }));
      if (!res.ok || data.error) throw new Error(data.message || "Could not save the look.");
      const next = { appearance: data.appearance ?? {}, palette: data.palette ?? "default" };
      setDraft(next);
      setSaved(next);
      toast("Look saved", "It is live on your store.", { type: "success" });
    } catch (error) {
      toast("Couldn't save", error?.message || "Please try again.", { type: "error" });
    }
    setBusy(false);
  }, [dirty, busy, canEdit, id, draft, toast]);

  useEffect(() => {
    const onKey = (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      save();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  if (state === "loading") return <PageSkeleton rows={3} wide />;

  const header = (
    <PageHeader
      back={{ href: `/app/shop/${id}`, label: "Shop" }}
      eyebrow="LOOK"
      title="Make the store yours"
      description={
        info?.theme
          ? `Your settings sit on top of ${info.theme.name}. The theme itself stays as it is, so its updates still reach your store.`
          : "Your settings sit on top of the default look. They stay when you install a theme later."
      }
      actions={
        <>
          <Link href={`/shop/${id}`} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
            <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" /> View store
          </Link>
          {canEdit && (
            <button type="button" className={secondaryButton} disabled={busy || !Object.keys(draft.appearance).length} onClick={() => setConfirmReset(true)}>
              <FontAwesomeIcon icon={faRotateLeft} className="text-xs" aria-hidden="true" /> Reset all
            </button>
          )}
          {canEdit && (
            <button type="button" className={primaryButton} disabled={!dirty || busy} onClick={save} title="Save (Ctrl+S)">
              {busy ? "Saving..." : dirty ? "Save changes" : "Saved"}
            </button>
          )}
        </>
      }
    />
  );

  if (state === "error") {
    return (
      <main className={pageClass}>
        <div className="mx-auto w-full max-w-6xl">
          {header}
          <div className="mt-8">
            <ErrorState title="The look could not be loaded" text={info?.message || "Please try again."} onRetry={() => setAttempt((count) => count + 1)} />
          </div>
        </div>
      </main>
    );
  }

  const disabled = !canEdit || busy;
  const palettes = info?.palettes ?? [];
  const fonts = Object.keys(FONT_STACKS);

  const groups = {
    colors: (
      <>
        {palettes.length > 1 && (
          <div data-field="Palette">
            <p className={`mb-1.5 ${fieldLabel}`}>Palette</p>
            <div role="group" aria-label="Palette" className="flex flex-wrap gap-1.5">
              {palettes.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={draft.palette === entry.id}
                  onClick={() => setDraft((current) => ({ ...current, palette: entry.id }))}
                  className={`${chipClass(draft.palette === entry.id)} gap-2`}
                >
                  <span aria-hidden="true" className="flex h-4 overflow-hidden rounded border border-white/15">
                    {["bg", "card", "accent", "accent2"].map((key) => (
                      <span key={key} className="block h-full w-2.5" style={{ background: entry.swatch?.[key] }} />
                    ))}
                  </span>
                  {entry.name}
                </button>
              ))}
            </div>
          </div>
        )}
        {[
          { key: "accent", label: "Accent", hint: "Buttons, prices and links. Text on buttons adjusts so it stays readable." },
          { key: "accent2", label: "Highlight", hint: "Glows, focus rings and second accents." },
        ].map((field) => (
          <Setting key={field.key} changed={changed(field.key)} onReset={() => clear(field.key)} disabled={disabled}>
            <div data-field={field.label}>
              <ColorPicker
                label={field.label}
                hint={field.hint}
                value={value(field.key) ?? ""}
                onChange={(next) => (typeof next === "string" && /^#[0-9a-f]{6}$/i.test(next.trim()) ? set(field.key, next.trim().toLowerCase()) : null)}
                disabled={disabled}
                hexOnly
                contrastWith={field.key === "accent" ? palette?.swatch?.bg : undefined}
                contrastLabel="Contrast with the page"
                contrastMin={3}
                recentKey="shop-look"
              />
            </div>
          </Setting>
        ))}
      </>
    ),
    type: (
      <>
        <Setting changed={changed("font")} onReset={() => clear("font")} disabled={disabled}>
          <div data-field="Font">
            <p className={`mb-1.5 ${fieldLabel}`}>Font</p>
            <div role="group" aria-label="Font" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {fonts.map((family) => (
                <button
                  key={family}
                  type="button"
                  disabled={disabled}
                  aria-pressed={value("font") === family}
                  onClick={() => set("font", family)}
                  style={{ fontFamily: FONT_STACKS[family] }}
                  className={`cursor-pointer truncate rounded-lg border px-3 py-2 text-left text-sm transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing} ${
                    value("font") === family ? "border-purple-500/60 bg-purple-500/15 text-white" : "border-white/[0.08] bg-white/5 text-white/55 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {FONT_LABELS[family] ?? family}
                </button>
              ))}
            </div>
          </div>
        </Setting>
        <Setting changed={changed("headingFont")} onReset={() => clear("headingFont")} disabled={disabled}>
          <Select
            label="Heading font"
            value={value("headingFont") ?? ""}
            options={[{ value: "", label: "Same as the body font" }, ...fonts.map((family) => ({ value: family, label: FONT_LABELS[family] ?? family }))]}
            disabled={disabled}
            onChange={(next) => (next ? set("headingFont", next) : clear("headingFont"))}
          />
        </Setting>
      </>
    ),
    header: (
      <>
        <Setting changed={changed("header")} onReset={() => clear("header")} disabled={disabled}>
          <Segmented label="Header" value={value("header")} options={labels(ENUMS.headerStyle)} disabled={disabled} onChange={(next) => set("header", next)} />
        </Setting>
        <Setting changed={changed("stickyHeader")} onReset={() => clear("stickyHeader")} disabled={disabled}>
          <Toggle label="Sticky header" hint="Keeps the header visible while scrolling" checked={Boolean(value("stickyHeader"))} disabled={disabled} onChange={(next) => set("stickyHeader", next)} />
        </Setting>
        <Setting changed={changed("hero")} onReset={() => clear("hero")} disabled={disabled}>
          <Segmented label="Hero" value={value("hero")} options={labels(ENUMS.heroStyle)} disabled={disabled} onChange={(next) => set("hero", next)} />
        </Setting>
      </>
    ),
    products: (
      <>
        <Setting changed={changed("productLayout")} onReset={() => clear("productLayout")} disabled={disabled}>
          <Segmented
            label="Product layout"
            value={value("productLayout")}
            options={labels(ENUMS.productsLayout, { feature: "Featured first" })}
            disabled={disabled}
            onChange={(next) => set("productLayout", next)}
          />
        </Setting>
        <Setting changed={changed("columns")} onReset={() => clear("columns")} disabled={disabled}>
          <Segmented label="Columns" value={value("columns")} options={labels([2, 3, 4])} disabled={disabled} onChange={(next) => set("columns", next)} />
        </Setting>
        <Setting changed={changed("cardStyle")} onReset={() => clear("cardStyle")} disabled={disabled}>
          <Segmented label="Card style" value={value("cardStyle")} options={labels(ENUMS.cardStyle)} disabled={disabled} onChange={(next) => set("cardStyle", next)} />
        </Setting>
        <Setting changed={changed("productCard")} onReset={() => clear("productCard")} disabled={disabled}>
          <Segmented label="Product card" value={value("productCard")} options={labels(ENUMS.productCardVariant)} disabled={disabled} onChange={(next) => set("productCard", next)} />
        </Setting>
        <Setting changed={changed("priceBadge")} onReset={() => clear("priceBadge")} disabled={disabled}>
          <Toggle
            label="Price badge on cards"
            hint="Shows the price as a badge on the product image"
            checked={Boolean(value("priceBadge"))}
            disabled={disabled}
            onChange={(next) => set("priceBadge", next)}
          />
        </Setting>
      </>
    ),
    controls: (
      <>
        <Setting changed={changed("navigation")} onReset={() => clear("navigation")} disabled={disabled}>
          <Segmented label="Category navigation" value={value("navigation")} options={labels(ENUMS.navigation)} disabled={disabled} onChange={(next) => set("navigation", next)} />
        </Setting>
        <Setting changed={changed("buttonVariant")} onReset={() => clear("buttonVariant")} disabled={disabled}>
          <Segmented label="Button" value={value("buttonVariant")} options={labels(ENUMS.buttonVariant)} disabled={disabled} onChange={(next) => set("buttonVariant", next)} />
        </Setting>
        <Setting changed={changed("buttonShape")} onReset={() => clear("buttonShape")} disabled={disabled}>
          <Segmented label="Button shape" value={value("buttonShape")} options={labels(ENUMS.buttonShape)} disabled={disabled} onChange={(next) => set("buttonShape", next)} />
        </Setting>
      </>
    ),
    sections: (
      <Setting changed={changed("sections")} onReset={() => clear("sections")} disabled={disabled}>
        <SectionOrder sections={value("sections") ?? []} onChange={(next) => set("sections", next)} disabled={disabled} />
      </Setting>
    ),
    footer: (
      <>
        <Setting changed={changed("footer")} onReset={() => clear("footer")} disabled={disabled}>
          <Segmented label="Footer" value={value("footer")} options={labels(ENUMS.footerStyle)} disabled={disabled} onChange={(next) => set("footer", next)} />
        </Setting>
        <Setting changed={changed("entrance")} onReset={() => clear("entrance")} disabled={disabled}>
          <Toggle label="Entrance animation" hint="Products fade in as the store loads" checked={value("entrance") !== false} disabled={disabled} onChange={(next) => set("entrance", next)} />
        </Setting>
      </>
    ),
  };

  return (
    <main className={pageClass}>
      <div className="mx-auto w-full max-w-7xl">
        {header}

        {!canEdit && (
          <p className="mt-6 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm font-medium text-white/60">
            Only the shop owner can change the look. You can see the current settings here.
          </p>
        )}
        {info?.theme && !info.theme.applied && (
          <p className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-200">
            Your premium theme is paused because the plan no longer includes it, so the store shows the default look. These settings apply to that look until the theme is back.
          </p>
        )}

        <div className="mt-8 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:items-start">
          <div className="flex flex-col gap-4 lg:order-1">
            {GROUPS.map((group) => (
              <section key={group.id} aria-labelledby={`look-${group.id}`} className="rounded-2xl border border-white/[0.08] qs-surface p-5">
                <h2 id={`look-${group.id}`} className="mb-4 text-sm font-semibold text-white">
                  {group.title}
                </h2>
                <div className="flex flex-col gap-5">{groups[group.id]}</div>
              </section>
            ))}
          </div>

          <div className="sticky top-16 z-10 order-first lg:top-6 lg:order-2">
            <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0b0d] shadow-[0_12px_32px_rgba(0,0,0,0.5)] lg:shadow-none">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-3 py-2">
                <p className="truncate text-xs font-semibold text-white/50" role="status">
                  {previewError ? <span className="text-red-300">{previewError}</span> : dirty ? "Preview of unsaved changes" : "Your store as it is live"}
                </p>
                <div role="group" aria-label="Preview size" className={segmentGroup}>
                  <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} className={segmentClass(device === "desktop")} title="Desktop">
                    <FontAwesomeIcon icon={faDesktop} className="text-xs" aria-hidden="true" />
                    <span className="sr-only">Desktop</span>
                  </button>
                  <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")} className={segmentClass(device === "phone")} title="Phone">
                    <FontAwesomeIcon icon={faMobileScreenButton} className="text-xs" aria-hidden="true" />
                    <span className="sr-only">Phone</span>
                  </button>
                </div>
              </div>
              <div className="flex h-[38svh] justify-center bg-black/30 lg:h-[calc(100svh-9rem)]">
                <iframe
                  ref={frame}
                  title="Store preview"
                  src={`/shop/theme-preview/store/${encodeURIComponent(id)}`}
                  className="h-full border-0 bg-transparent transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: device === "phone" ? "390px" : "100%", maxWidth: "100%" }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset every look setting?"
        confirmLabel="Reset to the theme"
        cancelLabel="Keep them"
        danger
        onConfirm={() => {
          setConfirmReset(false);
          setDraft((current) => ({ ...current, appearance: {} }));
        }}
        onCancel={() => setConfirmReset(false)}
      >
        <p>The store goes back to how the theme looks. Nothing changes until you save.</p>
      </ConfirmDialog>
      <ConfirmDialog open={Boolean(guard.leaving)} title="Leave without saving?" confirmLabel="Leave without saving" cancelLabel="Stay here" danger onConfirm={guard.leave} onCancel={guard.stay}>
        <p>Your look changes are not saved yet. If you leave now they are lost.</p>
      </ConfirmDialog>
    </main>
  );
}
