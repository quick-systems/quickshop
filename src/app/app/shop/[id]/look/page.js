"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faCrosshairs, faDesktop, faMagnifyingGlass, faMobileScreenButton, faRotateLeft, faStore, faTag } from "@fortawesome/free-solid-svg-icons";

import ConfirmDialog from "@/components/ConfirmDialog";
import LookBranding from "@/components/dash/LookBranding";
import { PageSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastContext";
import { useT } from "@/components/i18n/I18nProvider";
import ColorPicker from "@/components/ui/ColorPicker";
import useUnsavedGuard from "@/components/useUnsavedGuard";
import { ErrorState, PageHeader, chipClass, fieldLabel, focusRing, pageClass, primaryButton, secondaryButton, segmentClass, segmentGroup } from "@/components/dash/ui";
import { Segmented, Select, Toggle } from "@/components/theme-editor/Controls";
import SectionOrder from "@/components/theme-editor/SectionOrder";
import { ENUMS, FONT_STACKS } from "@/lib/theme-contract";
import { FONT_LABELS } from "@/lib/theme-editor";
import { msg } from "@/lib/msg";

const PREVIEW = "qs-theme-preview";
const READY = "qs-theme-preview-ready";
const STATUS = "qs-theme-preview-status";

// Option names for the theme contract's values; "look::" keeps them apart from the same English words elsewhere.
const OPTION_LABELS = {
  classic: msg("look::Classic"),
  centered: msg("look::Centered"),
  minimal: msg("look::Minimal"),
  bar: msg("look::Bar"),
  gradient: msg("look::Gradient"),
  banner: msg("look::Banner"),
  split: msg("look::Split"),
  poster: msg("look::Poster"),
  none: msg("look::None"),
  grid: msg("look::Grid"),
  list: msg("look::List"),
  solid: msg("look::Solid"),
  glass: msg("look::Glass"),
  outline: msg("look::Outline"),
  flat: msg("look::Flat"),
  compact: msg("look::Compact"),
  cards: msg("look::Cards"),
  tabs: msg("look::Tabs"),
  pills: msg("look::Pills"),
  sidebar: msg("look::Sidebar"),
  ghost: msg("look::Ghost"),
  rounded: msg("look::Rounded"),
  pill: msg("look::Pill"),
  square: msg("look::Square"),
  simple: msg("look::Simple"),
  columns: msg("look::Columns"),
};

const labels = (t, values, names = {}) =>
  values.map((value) => {
    const name = names[value] ?? OPTION_LABELS[value];
    return { value, label: name ? t(name) : String(value).charAt(0).toUpperCase() + String(value).slice(1) };
  });

const GROUPS = [
  { id: "colors", title: msg("Colors") },
  { id: "type", title: msg("Typography") },
  { id: "header", title: msg("Header") },
  { id: "products", title: msg("Products") },
  { id: "controls", title: msg("Navigation and buttons") },
  { id: "sections", title: msg("Sections") },
  { id: "footer", title: msg("Footer and motion") },
];

// Clicking a part of the preview opens the setting that changes it; the first match walking up from the click wins.
const PICK_TARGETS = [
  { selector: ".qs-btn, .qs-btn-ghost", field: "buttonVariant" },
  { selector: ".qs-price-badge, .qs-card-price", field: "priceBadge" },
  { selector: ".qs-card", field: "cardStyle" },
  { selector: ".qs-tabs", field: "navigation" },
  { selector: ".qs-title, .qs-brand, .qs-logo", field: "header" },
  { selector: ".qs-header", field: "hero" },
  { selector: ".qs-top, .qs-motd, .qs-section-motd", field: "sections" },
  { selector: ".qs-catalog, .qs-grid", field: "productLayout" },
  { selector: ".qs-footer", field: "footer" },
];

// Editing a setting scrolls the preview to the part it changes, so the change is visible without looking for it.
const FOCUS_TARGETS = {
  header: ".qs-header",
  stickyHeader: ".qs-header",
  hero: ".qs-header",
  productLayout: ".qs-grid",
  columns: ".qs-grid",
  cardStyle: ".qs-grid",
  productCard: ".qs-grid",
  priceBadge: ".qs-grid",
  buttonVariant: ".qs-grid",
  buttonShape: ".qs-grid",
  navigation: ".qs-tabs, .qs-modes, .qs-modebar, .qs-catalog",
  sections: ".qs-top, .qs-motd, .qs-catalog",
  footer: ".qs-footer",
};

const PREVIEW_WIDTHS = { desktop: 1280, phone: 390 };

const PICK_STYLE = "[data-qs-pick]{outline:2px solid #a855f7 !important;outline-offset:2px !important}html,html *{cursor:crosshair !important}";

/** CSS that shows only the settings whose label (or group title) contains the query. */
function searchCss(query) {
  const q = query.trim().replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  if (!q) return "";
  const field = `[data-field*="${q}" i]`;
  const title = `[data-title*="${q}" i]`;
  return [
    `[data-look-settings] [data-look-group]:not(${title}) [data-look-setting]:not(:has(${field})){display:none !important}`,
    `[data-look-settings] [data-look-group]:not(${title}):not(:has(${field})){display:none !important}`,
    `[data-look-settings]:not(:has(${field}, ${title})) .qs-no-results{display:block !important}`,
  ].join("\n");
}

function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** One setting with a "Reset" link while it differs from the theme. */
function Setting({ field, changed, onReset, disabled, children }) {
  const t = useT();
  return (
    <div className="relative rounded-lg" data-look-setting="" data-look-field={field}>
      {changed && !disabled && (
        <button
          type="button"
          onClick={onReset}
          className={`absolute right-0 top-0 z-[1] inline-flex cursor-pointer items-center gap-1 rounded text-[11px] font-semibold text-purple-300 transition-colors duration-200 hover:text-white [@media(pointer:coarse)]:-mr-2 [@media(pointer:coarse)]:-mt-2.5 [@media(pointer:coarse)]:p-2.5 ${focusRing}`}
        >
          <FontAwesomeIcon icon={faRotateLeft} className="text-[9px]" aria-hidden="true" /> {t("Theme default")}
        </button>
      )}
      {children}
    </div>
  );
}

export default function ShopLook() {
  const t = useT();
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
  const [previewPage, setPreviewPage] = useState("home");
  const [stageBox, setStageBox] = useState(null);
  const stageObserver = useRef(null);
  // The preview mounts after loading, so the size is watched from a callback ref.
  const stage = useCallback((node) => {
    stageObserver.current?.disconnect();
    stageObserver.current = null;
    if (!node || typeof ResizeObserver === "undefined") return;
    stageObserver.current = new ResizeObserver(([entry]) => setStageBox({ width: entry.contentRect.width, height: entry.contentRect.height }));
    stageObserver.current.observe(node);
  }, []);
  const [confirmReset, setConfirmReset] = useState(false);
  const [query, setQuery] = useState("");
  const focusTimer = useRef(null);

  // Waits for the preview to apply the change, then brings the part it changed into the frame.
  const focusPreview = useCallback((key) => {
    const selector = FOCUS_TARGETS[key];
    if (!selector) return;
    clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => {
      const win = frame.current?.contentWindow;
      const target = win?.document?.querySelector(selector);
      if (!target) return;
      const box = target.getBoundingClientRect();
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const top = win.scrollY + box.top - Math.max(12, (win.innerHeight - box.height) / 2);
      win.scrollTo({ top: Math.max(0, top), behavior: still ? "auto" : "smooth" });
    }, 450);
  }, []);
  useEffect(() => () => clearTimeout(focusTimer.current), []);

  const [picking, setPicking] = useState(false);
  const settingsRef = useRef(null);

  // Opens one setting: clears the search, scrolls to it, flashes it and focuses its first control.
  const reveal = useCallback((field) => {
    setQuery("");
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const target = settingsRef.current?.querySelector(`[data-look-field="${field}"]`);
        if (!target) return;
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
        target.classList.remove("qs-flash");
        void target.offsetWidth;
        target.classList.add("qs-flash");
        setTimeout(() => target.classList.remove("qs-flash"), 1500);
        target.querySelector("button:not([disabled]), input:not([disabled]), select:not([disabled])")?.focus({ preventScroll: true });
      }),
    );
  }, []);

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
  // A narrow panel shows the store at its real width, scaled down, so desktop settings such as columns stay visible.
  const frameWidth = PREVIEW_WIDTHS[device];
  const scale = stageBox?.width && stageBox.width < (device === "desktop" ? 1024 : frameWidth) ? stageBox.width / frameWidth : 1;
  const guard = useUnsavedGuard(dirty && !busy);
  const defaults = info?.defaults ?? {};
  const palette = useMemo(() => info?.palettes?.find((entry) => entry.id === draft.palette) ?? info?.palettes?.[0] ?? null, [info, draft.palette]);
  const value = (key) => (Object.hasOwn(draft.appearance, key) ? draft.appearance[key] : key === "accent" || key === "accent2" ? (palette?.swatch?.[key] ?? defaults[key]) : defaults[key]);
  const changed = (key) => Object.hasOwn(draft.appearance, key);
  const set = (key, next) => {
    setDraft((current) => ({ ...current, appearance: { ...current.appearance, [key]: next } }));
    focusPreview(key);
  };
  const clear = (key) => {
    focusPreview(key);
    setDraft((current) => {
      const appearance = { ...current.appearance };
      delete appearance[key];
      return { ...current, appearance };
    });
  };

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
      if (event.data?.type === STATUS) setPreviewError(event.data.ok ? null : event.data.message || msg("Preview failed"));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Pick mode: hovering the preview outlines a store part, clicking it opens its setting.
  useEffect(() => {
    if (!picking || !ready) return undefined;
    const doc = frame.current?.contentDocument;
    if (!doc?.head) return undefined;
    const style = doc.createElement("style");
    style.textContent = PICK_STYLE;
    doc.head.appendChild(style);
    let hovered = null;
    const find = (node) => {
      for (let element = node; element && element !== doc.documentElement; element = element.parentElement) {
        const hit = PICK_TARGETS.find((entry) => element.matches?.(entry.selector));
        if (hit) return { element, hit };
      }
      return null;
    };
    const over = (event) => {
      const element = find(event.target)?.element ?? null;
      if (element === hovered) return;
      hovered?.removeAttribute("data-qs-pick");
      hovered = element;
      element?.setAttribute("data-qs-pick", "");
    };
    const click = (event) => {
      event.preventDefault();
      event.stopPropagation();
      setPicking(false);
      reveal(find(event.target)?.hit.field ?? "accent");
    };
    const key = (event) => {
      if (event.key === "Escape") setPicking(false);
    };
    doc.addEventListener("mouseover", over, true);
    doc.addEventListener("click", click, true);
    doc.addEventListener("keydown", key, true);
    window.addEventListener("keydown", key);
    return () => {
      doc.removeEventListener("mouseover", over, true);
      doc.removeEventListener("click", click, true);
      doc.removeEventListener("keydown", key, true);
      window.removeEventListener("keydown", key);
      hovered?.removeAttribute("data-qs-pick");
      style.remove();
    };
  }, [picking, ready, reveal]);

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
      if (!res.ok || data.error) throw new Error(data.message || msg("Could not save the look."));
      const next = { appearance: data.appearance ?? {}, palette: data.palette ?? "default" };
      setDraft(next);
      setSaved(next);
      toast(t("Look saved"), t("It is live on your store."), { type: "success" });
    } catch (error) {
      toast(t("Couldn't save"), t.api(error?.message, "Please try again."), { type: "error" });
    }
    setBusy(false);
  }, [dirty, busy, canEdit, id, draft, toast, t]);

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
      back={{ href: `/app/shop/${id}`, label: t("Shop") }}
      eyebrow={t("LOOK")}
      title={t("Make the store yours")}
      description={
        info?.theme
          ? t("Your settings sit on top of {theme}. The theme itself stays as it is, so its updates still reach your store.", { theme: info.theme.name })
          : t("Your settings sit on top of the default look. They stay when you install a theme later.")
      }
      actions={
        <>
          <Link href={`/shop/${id}`} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
            <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" /> {t("View store")}
          </Link>
          {canEdit && (
            <button type="button" className={secondaryButton} disabled={busy || !Object.keys(draft.appearance).length} onClick={() => setConfirmReset(true)}>
              <FontAwesomeIcon icon={faRotateLeft} className="text-xs" aria-hidden="true" /> {t("Reset all")}
            </button>
          )}
          {canEdit && (
            <button type="button" className={primaryButton} disabled={!dirty || busy} onClick={save} title={t("Save (Ctrl+S)")}>
              {/* Sized for its longest label in either language, so the row does not reflow under the color picker when the first change lands. */}
              <span className="grid justify-items-center">
                {[t("Save changes"), t("Saving..."), t("Saved")].map((label) => (
                  <span key={label} className="invisible col-start-1 row-start-1" aria-hidden="true">
                    {label}
                  </span>
                ))}
                <span className="col-start-1 row-start-1">{busy ? t("Saving...") : dirty ? t("Save changes") : t("Saved")}</span>
              </span>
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
            <ErrorState title={t("The look could not be loaded")} text={t.api(info?.message, "Please try again.")} onRetry={() => setAttempt((count) => count + 1)} />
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
          <div data-field={t("Palette")} data-look-setting="" data-look-field="palette" className="rounded-lg">
            <p className={`mb-1.5 ${fieldLabel}`}>{t("Palette")}</p>
            <div role="group" aria-label={t("Palette")} className="flex flex-wrap gap-1.5">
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
          { key: "accent", label: t("Accent"), hint: t("Buttons, prices and links. Text on buttons adjusts so it stays readable.") },
          { key: "accent2", label: t("Highlight"), hint: t("Glows, focus rings and second accents.") },
        ].map((field) => (
          <Setting key={field.key} field={field.key} changed={changed(field.key)} onReset={() => clear(field.key)} disabled={disabled}>
            <div data-field={field.label}>
              <ColorPicker
                label={field.label}
                hint={field.hint}
                value={value(field.key) ?? ""}
                onChange={(next) => (typeof next === "string" && /^#[0-9a-f]{6}$/i.test(next.trim()) ? set(field.key, next.trim().toLowerCase()) : null)}
                disabled={disabled}
                hexOnly
                contrastWith={field.key === "accent" ? palette?.swatch?.bg : undefined}
                contrastLabel={t("Contrast with the page")}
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
        <Setting field="font" changed={changed("font")} onReset={() => clear("font")} disabled={disabled}>
          <div data-field={t("Font")}>
            <p className={`mb-1.5 ${fieldLabel}`}>{t("Font")}</p>
            <div role="group" aria-label={t("Font")} className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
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
                  {FONT_LABELS[family] ? t(FONT_LABELS[family]) : family}
                </button>
              ))}
            </div>
          </div>
        </Setting>
        <Setting field="headingFont" changed={changed("headingFont")} onReset={() => clear("headingFont")} disabled={disabled}>
          <Select
            label={t("Heading font")}
            value={value("headingFont") ?? ""}
            options={[{ value: "", label: t("Same as the body font") }, ...fonts.map((family) => ({ value: family, label: FONT_LABELS[family] ? t(FONT_LABELS[family]) : family }))]}
            disabled={disabled}
            onChange={(next) => (next ? set("headingFont", next) : clear("headingFont"))}
          />
        </Setting>
      </>
    ),
    header: (
      <>
        <Setting field="header" changed={changed("header")} onReset={() => clear("header")} disabled={disabled}>
          <Segmented label={t("Header")} value={value("header")} options={labels(t, ENUMS.headerStyle)} disabled={disabled} onChange={(next) => set("header", next)} />
        </Setting>
        <Setting field="stickyHeader" changed={changed("stickyHeader")} onReset={() => clear("stickyHeader")} disabled={disabled}>
          <Toggle label={t("Sticky header")} hint={t("Keeps the header visible while scrolling")} checked={Boolean(value("stickyHeader"))} disabled={disabled} onChange={(next) => set("stickyHeader", next)} />
        </Setting>
        <Setting field="hero" changed={changed("hero")} onReset={() => clear("hero")} disabled={disabled}>
          <Segmented label={t("Hero")} value={value("hero")} options={labels(t, ENUMS.heroStyle)} disabled={disabled} onChange={(next) => set("hero", next)} />
        </Setting>
      </>
    ),
    products: (
      <>
        <Setting field="productLayout" changed={changed("productLayout")} onReset={() => clear("productLayout")} disabled={disabled}>
          <Segmented
            label={t("Product layout")}
            value={value("productLayout")}
            options={labels(t, ENUMS.productsLayout, { feature: msg("Featured first") })}
            disabled={disabled}
            onChange={(next) => set("productLayout", next)}
          />
        </Setting>
        <Setting field="columns" changed={changed("columns")} onReset={() => clear("columns")} disabled={disabled}>
          <Segmented
            label={t("Columns")}
            value={value("columns")}
            options={labels(t, [2, 3, 4])}
            disabled={disabled || value("productLayout") === "list"}
            hint={value("productLayout") === "list" ? t("A list shows one product per row, so columns apply to the grid and feature layouts.") : undefined}
            onChange={(next) => set("columns", next)}
          />
        </Setting>
        <Setting field="cardStyle" changed={changed("cardStyle")} onReset={() => clear("cardStyle")} disabled={disabled}>
          <Segmented label={t("Card style")} value={value("cardStyle")} options={labels(t, ENUMS.cardStyle)} disabled={disabled} onChange={(next) => set("cardStyle", next)} />
        </Setting>
        <Setting field="productCard" changed={changed("productCard")} onReset={() => clear("productCard")} disabled={disabled}>
          <Segmented label={t("Product card")} value={value("productCard")} options={labels(t, ENUMS.productCardVariant)} disabled={disabled} onChange={(next) => set("productCard", next)} />
        </Setting>
        <Setting field="priceBadge" changed={changed("priceBadge")} onReset={() => clear("priceBadge")} disabled={disabled}>
          <Toggle
            label={t("Price badge on cards")}
            hint={t("Shows the price as a badge on the product image")}
            checked={Boolean(value("priceBadge"))}
            disabled={disabled}
            onChange={(next) => set("priceBadge", next)}
          />
        </Setting>
      </>
    ),
    controls: (
      <>
        <Setting field="navigation" changed={changed("navigation")} onReset={() => clear("navigation")} disabled={disabled}>
          <Segmented label={t("Category navigation")} value={value("navigation")} options={labels(t, ENUMS.navigation)} disabled={disabled} onChange={(next) => set("navigation", next)} />
        </Setting>
        <Setting field="buttonVariant" changed={changed("buttonVariant")} onReset={() => clear("buttonVariant")} disabled={disabled}>
          <Segmented label={t("Button")} value={value("buttonVariant")} options={labels(t, ENUMS.buttonVariant)} disabled={disabled} onChange={(next) => set("buttonVariant", next)} />
        </Setting>
        <Setting field="buttonShape" changed={changed("buttonShape")} onReset={() => clear("buttonShape")} disabled={disabled}>
          <Segmented label={t("Button shape")} value={value("buttonShape")} options={labels(t, ENUMS.buttonShape)} disabled={disabled} onChange={(next) => set("buttonShape", next)} />
        </Setting>
      </>
    ),
    sections: (
      <Setting field="sections" changed={changed("sections")} onReset={() => clear("sections")} disabled={disabled}>
        <SectionOrder sections={value("sections") ?? []} onChange={(next) => set("sections", next)} disabled={disabled} />
      </Setting>
    ),
    footer: (
      <>
        <Setting field="footer" changed={changed("footer")} onReset={() => clear("footer")} disabled={disabled}>
          <Segmented label={t("Footer")} value={value("footer")} options={labels(t, ENUMS.footerStyle)} disabled={disabled} onChange={(next) => set("footer", next)} />
        </Setting>
        <Setting field="entrance" changed={changed("entrance")} onReset={() => clear("entrance")} disabled={disabled}>
          <Toggle label={t("Entrance animation")} hint={t("Products fade in as the store loads")} checked={value("entrance") !== false} disabled={disabled} onChange={(next) => set("entrance", next)} />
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
            {t("Only the shop owner can change the look. You can see the current settings here.")}
          </p>
        )}
        {info?.theme && !info.theme.applied && (
          <p className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-200">
            {t("Your premium theme is paused because the plan no longer includes it, so the store shows the default look. These settings apply to that look until the theme is back.")}
          </p>
        )}

        <div className="mt-8 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:items-start">
          <div ref={settingsRef} data-look-settings="" className="flex flex-col gap-4 lg:order-1">
            <label className="relative block">
              <span className="sr-only">{t("Search settings")}</span>
              <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-white/35" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setQuery("");
                }}
                placeholder={t("Search settings")}
                className={`h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] pl-9 pr-3 text-sm font-medium text-white placeholder:text-white/35 outline-none transition-colors duration-200 hover:border-white/20 focus:border-purple-500/60 ${focusRing}`}
              />
            </label>
            {query.trim() && <style>{searchCss(query)}</style>}
            <p className="qs-no-results hidden rounded-2xl border border-white/[0.08] px-5 py-6 text-center text-xs font-medium text-white/40">{t("No setting matches “{query}”.", { query: query.trim() })}</p>
            {GROUPS.map((group) => (
              <section key={group.id} data-look-group="" data-title={t(group.title)} aria-labelledby={`look-${group.id}`} className="rounded-2xl border border-white/[0.08] qs-surface p-5">
                <h2 id={`look-${group.id}`} className="mb-4 text-sm font-semibold text-white">
                  {t(group.title)}
                </h2>
                <div className="flex flex-col gap-5">{groups[group.id]}</div>
              </section>
            ))}
            <LookBranding shopId={id} />
            {canEdit && dirty && (
              // The header buttons scroll away while editing, so unsaved changes keep a save bar at the bottom of the settings.
              <div className="qs-fade sticky bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))_+_var(--qs-consent-h,0px))] z-20 flex items-center justify-between gap-3 rounded-2xl border border-purple-500/30 bg-[#111014]/95 py-2.5 pl-4 pr-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md">
                <p className="text-sm font-semibold text-white/80">{t("Unsaved changes")}</p>
                <div className="flex shrink-0 gap-2">
                  <button type="button" className={secondaryButton} disabled={busy} onClick={() => setDraft(saved)}>
                    {t("Discard")}
                  </button>
                  <button type="button" className={primaryButton} disabled={busy} onClick={save}>
                    {busy ? t("Saving...") : t("Save")}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="sticky top-16 z-10 order-first lg:top-6 lg:order-2">
            <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0b0d] shadow-[0_12px_32px_rgba(0,0,0,0.5)] lg:shadow-none">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-3 py-2">
                <p className="truncate text-xs font-semibold text-white/50" role="status">
                  {previewError ? <span className="text-red-300">{t.api(previewError)}</span> : dirty ? t("Preview of unsaved changes") : t("Your store as it is live")}
                </p>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPicking((value) => !value)}
                    disabled={!ready}
                    aria-pressed={picking}
                    title={t("Click a part of the store to open its setting (Esc to stop)")}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${picking ? "border-purple-500/60 bg-purple-500/20 text-white" : "border-white/[0.08] bg-white/[0.04] text-white/70 hover:text-white"} ${focusRing}`}
                  >
                    <FontAwesomeIcon icon={faCrosshairs} className="text-[11px]" aria-hidden="true" />
                    <span className="hidden sm:inline">{picking ? t("Click the preview") : t("Pick in preview")}</span>
                  </button>
                  <div role="group" aria-label={t("Preview page")} className={segmentGroup}>
                    {[
                      { key: "home", label: msg("Store page"), icon: faStore },
                      { key: "product", label: msg("Product page"), icon: faTag },
                    ].map((entry) => (
                      <button
                        key={entry.key}
                        type="button"
                        aria-pressed={previewPage === entry.key}
                        onClick={() => {
                          if (previewPage === entry.key) return;
                          // The frame reloads with the other page and asks for the unsaved settings again.
                          setReady(false);
                          setPreviewPage(entry.key);
                        }}
                        className={segmentClass(previewPage === entry.key)}
                        title={t(entry.label)}
                      >
                        <FontAwesomeIcon icon={entry.icon} className="text-xs" aria-hidden="true" />
                        <span className="sr-only">{t(entry.label)}</span>
                      </button>
                    ))}
                  </div>
                  <div role="group" aria-label={t("Preview size")} className={segmentGroup}>
                    <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} className={segmentClass(device === "desktop")} title={t("Desktop")}>
                      <FontAwesomeIcon icon={faDesktop} className="text-xs" aria-hidden="true" />
                      <span className="sr-only">{t("Desktop")}</span>
                    </button>
                    <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")} className={segmentClass(device === "phone")} title={t("Phone")}>
                      <FontAwesomeIcon icon={faMobileScreenButton} className="text-xs" aria-hidden="true" />
                      <span className="sr-only">{t("Phone")}</span>
                    </button>
                  </div>
                </div>
              </div>
              <div ref={stage} className="relative flex h-[38svh] justify-center overflow-hidden bg-black/30 lg:h-[calc(100svh-9rem)]">
                <iframe
                  ref={frame}
                  title={t("Store preview")}
                  src={`/shop/theme-preview/store/${encodeURIComponent(id)}${previewPage === "product" ? "?view=product" : ""}`}
                  className={`border-0 bg-transparent ${scale < 1 ? "absolute left-0 top-0" : "h-full transition-[width] duration-300 motion-reduce:transition-none"}`}
                  style={scale < 1 ? { width: `${frameWidth}px`, height: `${stageBox.height / scale}px`, transform: `scale(${scale})`, transformOrigin: "top left" } : { width: device === "phone" ? `${frameWidth}px` : "100%", maxWidth: "100%" }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title={t("Reset every look setting?")}
        confirmLabel={t("Reset to the theme")}
        cancelLabel={t("Keep them")}
        danger
        onConfirm={() => {
          setConfirmReset(false);
          setDraft((current) => ({ ...current, appearance: {} }));
        }}
        onCancel={() => setConfirmReset(false)}
      >
        <p>{t("The store goes back to how the theme looks. Nothing changes until you save.")}</p>
      </ConfirmDialog>
      <ConfirmDialog open={Boolean(guard.leaving)} title={t("Leave without saving?")} confirmLabel={t("Leave without saving")} cancelLabel={t("Stay here")} danger onConfirm={guard.leave} onCancel={guard.stay}>
        <p>{t("Your look changes are not saved yet. If you leave now they are lost.")}</p>
      </ConfirmDialog>
    </main>
  );
}
