"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faArrowRotateLeft,
  faCircleInfo,
  faCode,
  faCrosshairs,
  faCubes,
  faDesktop,
  faFloppyDisk,
  faFont,
  faKeyboard,
  faLock,
  faMagnifyingGlass,
  faMobileScreenButton,
  faPalette,
  faPaperPlane,
  faRotateLeft,
  faRotateRight,
  faSwatchbook,
  faTableCellsLarge,
  faTabletScreenButton,
  faTag,
  faTriangleExclamation,
} from "@fortawesome/free-solid-svg-icons";

import ConfirmDialog from "@/components/ConfirmDialog";
import { usePopup } from "@/components/PopUpContext";
import { useToast } from "@/components/ToastContext";
import { Badge, EmptyState, ErrorState, RedirectingNotice, focusRing, labelClass, secondaryButton, segmentClass, segmentGroup, smallButton } from "@/components/dash/ui";
import { ColorField, Group, Range, Segmented, Select, TextField, Toggle } from "@/components/theme-editor/Controls";
import CssEditor from "@/components/theme-editor/CssEditor";
import Palettes from "@/components/theme-editor/Palettes";
import SectionOrder from "@/components/theme-editor/SectionOrder";
import SubmitDialog from "@/components/theme-editor/SubmitDialog";
import { contrastWarnings } from "@/lib/color-contrast";
import { GITHUB_RESULTS, PR_STATE_LABELS } from "@/lib/submission-status";
import { ENUMS, FONT_STACKS } from "@/lib/theme-contract";
import { defaultTheme, themeFromData, themePalettes } from "@/lib/theme-schema";
import { COLOR_FIELDS, DEVICES, FONT_LABELS, MOTION_LABELS, createHistory, errorsByPath, getIn, pushHistory, redo, resetToBase, setIn, undo } from "@/lib/theme-editor";

const VALIDATE_DELAY = 400;
const PREVIEW_DELAY = 250;
const SAVE_DELAY = 1500;

const DEVICE_ICONS = { desktop: faDesktop, tablet: faTabletScreenButton, mobile: faMobileScreenButton };

const STATUS_LABELS = {
  draft: "Draft",
  submitted: "Submitted",
  in_review: "In review",
  approved: "Approved",
  rejected: "Rejected",
  published: "Published",
  withdrawn: "Withdrawn",
};

const STATUS_TONES = { draft: "free", submitted: "info", in_review: "warning", approved: "success", rejected: "danger", published: "pro", withdrawn: "muted" };

const UNSAVED = new Set(["dirty", "saving", "invalid", "error"]);

const SHORTCUTS = [
  ["Ctrl or Cmd + S", "Save now"],
  ["Ctrl or Cmd + Z", "Undo"],
  ["Ctrl or Cmd + Shift + Z", "Redo"],
  ["Ctrl or Cmd + Y", "Redo"],
];

const GROUP_KEYS = ["details", "colors", "palettes", "typography", "layout", "components", "responsive", "css"];

// "Pick in preview": the store part under the pointer, mapped to the setting that styles it.
// Checked from the clicked element outwards, so a button inside a card picks the button.
const PICK_TARGETS = [
  { selector: ".qs-btn, .qs-btn-ghost", group: "components", field: "Button" },
  { selector: ".qs-input", group: "components", field: "Inputs" },
  { selector: ".qs-card", group: "components", field: "Product card" },
  { selector: ".qs-tabs", group: "layout", field: "Category navigation" },
  { selector: ".qs-banner", group: "layout", field: "Banners" },
  { selector: ".qs-title, .qs-brand, .qs-logo", group: "layout", field: "Header" },
  { selector: ".qs-header", group: "layout", field: "Hero" },
  { selector: ".qs-top", group: "layout", field: "Section order" },
  { selector: ".qs-catalog, .qs-catalog-main", group: "layout", field: "Product layout" },
  { selector: ".qs-footer", group: "layout", field: "Footer" },
  { selector: ".qs-motd", group: "typography", field: "Font" },
];

const PICK_STYLE = "[data-qs-pick]{outline:2px solid #a855f7 !important;outline-offset:2px !important}html,html *{cursor:crosshair !important}";

/** CSS that shows only the settings whose label (or group title) contains the query. */
function searchCss(query) {
  const q = query.trim().replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  if (!q) return "";
  const field = `[data-field*="${q}" i]`;
  const title = `[data-title*="${q}" i]`;
  return [
    `aside[data-searching] [data-group]:not(${title}) [data-field]:not(${field}){display:none !important}`,
    `aside[data-searching] [data-group]:not(${title}):not(:has(${field})){display:none !important}`,
    `aside[data-searching]:not(:has(${field}, ${title})) .qs-no-results{display:block !important}`,
  ].join("\n");
}

function EditorSkeleton() {
  return (
    <div className="flex h-full min-h-0 flex-col pt-16 qs-dash-pad md:pt-0" aria-busy="true" aria-label="Loading editor">
      <div className="flex items-center gap-3 border-b border-white/[0.08] px-5 py-3">
        <div className="skeleton h-9 w-9 rounded-xl" />
        <div className="flex-1">
          <div className="skeleton h-3.5 w-40" />
          <div className="skeleton mt-2 h-3 w-28" />
        </div>
        <div className="skeleton h-9 w-40 rounded-xl" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-[400px] shrink-0 flex-col gap-4 border-r border-white/[0.08] qs-surface p-5 md:flex">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton h-10 w-full rounded-xl" />
          ))}
        </div>
        <div className="flex flex-1 p-3">
          <div className="skeleton h-full min-h-[480px] w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

const SAVE_LABELS = {
  saved: { text: "All changes saved", tone: "text-emerald-400" },
  dirty: { text: "Unsaved changes", tone: "text-white/50" },
  saving: { text: "Saving...", tone: "text-white/50" },
  invalid: { text: "Not saved: fix the errors", tone: "text-red-400" },
  error: { text: "Save failed, retrying on the next change", tone: "text-red-400" },
  locked: { text: "Read only", tone: "text-white/50" },
};

const toolButton = `${smallButton} h-9`;

const toolPrimary = `inline-flex h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-purple px-3 text-xs font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

const selectClass =
  "h-[34px] cursor-pointer rounded-xl border border-white/[0.08] bg-white/5 pl-3 pr-9 text-xs font-bold text-white/75 outline-none transition-[color,background-color,border-color,box-shadow] duration-200 hover:border-white/25 focus:border-purple-500/60 focus-visible:ring-2 focus-visible:ring-purple-500/30";

const options = (values, labels = {}) => values.map((value) => ({ value, label: labels[value] ?? String(value) }));

const jsonHeaders = { "Content-Type": "application/json" };

const INLINE_PATH = /^(meta\.(name|description|version|tags)|tokens\.colors\.|tokens\.palette\.|palettes(\[\d+\](\.(name|id|scheme|colors\.[a-zA-Z0-9]+))?)?$|tokens\.typography\.baseSize$|layout\.sections)/;

export default function ThemeEditor() {
  const { id } = useParams();
  const router = useRouter();
  const { status } = useSession();
  const { toast } = useToast();
  const { showPopup } = usePopup();

  const [state, setState] = useState("loading");
  const [draft, setDraft] = useState(null);
  const [history, setHistory] = useState(null);
  const [saveState, setSaveState] = useState("saved");
  const [errors, setErrors] = useState([]);
  const [cssErrors, setCssErrors] = useState([]);
  const [checking, setChecking] = useState(false);
  const [device, setDevice] = useState("desktop");
  const [mobileView, setMobileView] = useState("edit");
  const [open, setOpen] = useState({ details: true, colors: true });
  const [slugInput, setSlugInput] = useState("");
  const [slugError, setSlugError] = useState(null);
  const [previewNote, setPreviewNote] = useState(null);
  const [tagsDraft, setTagsDraft] = useState(null);
  const [review, setReview] = useState(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submission, setSubmission] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [leaving, setLeaving] = useState(null);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [previewPalette, setPreviewPalette] = useState("default");
  const [previewSync, setPreviewSync] = useState("loading");
  const [previewKey, setPreviewKey] = useState(0);
  const [query, setQuery] = useState("");
  const [picking, setPicking] = useState(false);
  const asideRef = useRef(null);

  const frame = useRef(null);
  const savedJson = useRef("");
  const latest = useRef(null);
  const saving = useRef(false);
  const pending = useRef(false);
  const lastTheme = useRef(null);
  const saveRef = useRef(null);
  const paletteRef = useRef("default");

  const theme = history?.present ?? null;
  const editable = Boolean(draft?.editable);
  const disabled = !editable;
  const baseThemeId = draft?.baseThemeId ?? null;

  useEffect(() => {
    latest.current = theme;
  }, [theme]);

  useEffect(() => {
    if (status === "unauthenticated") signIn("discord", { callbackUrl: `/app/themes/editor/${id}` });
  }, [status, id]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    fetch(`/api/theme-drafts/${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.status === 404) return setState("missing");
        if (!res.ok || !data.draft) return setState("error");
        setDraft(data.draft);
        setSlugInput(data.draft.slug);
        setHistory(createHistory(data.draft.theme));
        savedJson.current = JSON.stringify(data.draft.theme);
        lastTheme.current = data.draft.theme;
        setSaveState(data.draft.editable ? "saved" : "locked");
        setState("ready");
      })
      .catch(() => active && setState("error"));
    return () => {
      active = false;
    };
  }, [status, id, attempt]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    Promise.all([fetch("/api/github/status", { cache: "no-store" }), fetch("/api/theme-submissions", { cache: "no-store" })])
      .then(async ([statusRes, listRes]) => {
        const statusData = await statusRes.json().catch(() => ({}));
        const listData = await listRes.json().catch(() => ({}));
        if (!active) return;
        setReview(statusRes.ok ? statusData : { enabled: false });
        const url = new URL(window.location.href);
        const result = url.searchParams.get("github");
        if (result) {
          const info = GITHUB_RESULTS[result] ?? GITHUB_RESULTS.error;
          toast(info.title, info.text, { type: info.type });
          if (result === "connected") setSubmitOpen(true);
          url.searchParams.delete("github");
          window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        }
        const mine = Array.isArray(listData.submissions) ? listData.submissions.filter((item) => item.draftId === id) : [];
        setSubmission(mine[0] ?? null);
      })
      .catch(() => active && setReview({ enabled: false }));
    return () => {
      active = false;
    };
  }, [status, id, toast]);

  const onSubmitted = useCallback((created) => {
    setSubmitOpen("done");
    setSubmission(created);
    setDraft((current) => (current ? { ...current, status: "submitted", editable: false } : current));
    setSaveState("locked");
  }, []);

  const sendPreview = useCallback((value) => {
    const target = frame.current?.contentWindow;
    if (!target || !value) return;
    target.postMessage({ type: "qs-theme-preview", theme: value, palette: paletteRef.current }, window.location.origin);
    setPreviewSync("updating");
  }, []);

  useEffect(() => {
    if (paletteRef.current === previewPalette) return;
    paletteRef.current = previewPalette;
    sendPreview(latest.current);
  }, [previewPalette, sendPreview]);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const message = event.data;
      if (message?.type === "qs-theme-preview-ready") {
        setPreviewReady(true);
        sendPreview(latest.current);
      }
      if (message?.type === "qs-theme-preview-status") {
        setPreviewNote(message.ok ? null : "Preview shows the last valid version");
        setPreviewSync(message.ok ? "current" : "invalid");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [sendPreview]);

  // Opens a group, brings one of its settings into view and flashes it.
  const reveal = useCallback((group, field) => {
    setQuery("");
    setMobileView("edit");
    setOpen((current) => ({ ...current, [group]: true }));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const box = asideRef.current?.querySelector(`[data-group="${group}"]`);
        const target = (field && box?.querySelector(`[data-field="${field.replace(/"/g, '\\"')}"]`)) || box;
        if (!target) return;
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
        target.classList.remove("qs-flash");
        void target.offsetWidth;
        target.classList.add("qs-flash");
        setTimeout(() => target.classList.remove("qs-flash"), 1500);
        target.querySelector("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])")?.focus({ preventScroll: true });
      }),
    );
  }, []);

  // Pick mode: hovering the preview outlines a store part, clicking it opens its setting.
  useEffect(() => {
    if (!picking || !previewReady) return undefined;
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
      const found = find(event.target);
      setPicking(false);
      reveal(found?.hit.group ?? "colors", found?.hit.field ?? null);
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
  }, [picking, previewReady, previewKey, reveal]);

  const save = useCallback(
    async (snapshot) => {
      if (!snapshot || !editable) return;
      if (saving.current) {
        pending.current = true;
        return;
      }
      const json = JSON.stringify(snapshot);
      if (json === savedJson.current) {
        setSaveState("saved");
        return;
      }
      saving.current = true;
      setSaveState("saving");
      try {
        const res = await fetch(`/api/theme-drafts/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: jsonHeaders,
          body: JSON.stringify({ theme: snapshot }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.draft) {
          savedJson.current = json;
          setDraft((current) => ({ ...current, name: data.draft.name, updatedAt: data.draft.updatedAt }));
          setSaveState(JSON.stringify(latest.current) === json ? "saved" : "dirty");
        } else if (res.status === 400 || res.status === 413) {
          setErrors(Array.isArray(data.errors) ? data.errors : []);
          setCssErrors(Array.isArray(data.cssErrors) ? data.cssErrors : []);
          setSaveState("invalid");
        } else if (res.status === 409) {
          setDraft((current) => ({ ...current, editable: false }));
          setSaveState("locked");
          toast("Draft is locked", data.message || "This draft can no longer be edited.", { type: "error" });
        } else {
          setSaveState("error");
        }
      } catch {
        setSaveState("error");
      } finally {
        saving.current = false;
        if (pending.current) {
          pending.current = false;
          if (JSON.stringify(latest.current) !== savedJson.current) setTimeout(() => saveRef.current?.(latest.current), 0);
        }
      }
    },
    [editable, id, toast],
  );

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    if (!theme || theme === lastTheme.current) return;
    lastTheme.current = theme;
    const dirty = JSON.stringify(theme) !== savedJson.current;
    if (editable) setSaveState(dirty ? "dirty" : "saved");

    const previewTimer = setTimeout(() => sendPreview(theme), PREVIEW_DELAY);
    setChecking(true);
    const controller = new AbortController();
    const validateTimer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/theme-drafts/${encodeURIComponent(id)}/validate`, {
          method: "POST",
          headers: jsonHeaders,
          body: JSON.stringify({ theme }),
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          setErrors(Array.isArray(data.errors) ? data.errors : []);
          setCssErrors(Array.isArray(data.cssErrors) ? data.cssErrors : []);
        } else if (res.status === 413) {
          setErrors([{ path: "", message: data.message || "Theme is too large" }]);
        }
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
      setChecking(false);
    }, VALIDATE_DELAY);
    const saveTimer = dirty && editable ? setTimeout(() => save(theme), SAVE_DELAY) : null;
    return () => {
      clearTimeout(previewTimer);
      clearTimeout(validateTimer);
      if (saveTimer) clearTimeout(saveTimer);
      controller.abort();
    };
  }, [theme, editable, id, save, sendPreview]);

  useEffect(() => {
    const onBeforeUnload = (event) => {
      if (UNSAVED.has(saveState)) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveState]);

  useEffect(() => {
    if (!editable || !UNSAVED.has(saveState)) return;
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target?.closest?.("a[href]");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      setLeaving(`${url.pathname}${url.search}${url.hash}`);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [editable, saveState]);

  const leave = useCallback(
    async (withSave) => {
      const target = leaving;
      if (!target) return;
      if (withSave) {
        setLeaveBusy(true);
        await saveRef.current?.(latest.current);
        setLeaveBusy(false);
        if (JSON.stringify(latest.current) !== savedJson.current) {
          setLeaving(null);
          toast("Not saved yet", "Wait a moment and try again, or fix the errors in the theme first.", { type: "error" });
          return;
        }
      }
      setLeaving(null);
      router.push(target);
    },
    [leaving, router, toast],
  );

  const change = useCallback((path, value) => {
    setHistory((current) => {
      if (!current || getIn(current.present, path) === value) return current;
      return pushHistory(current, setIn(current.present, path, value), { key: path.join(".") });
    });
  }, []);

  const doUndo = useCallback(() => setHistory((current) => (current ? undo(current) : current)), []);
  const doRedo = useCallback(() => setHistory((current) => (current ? redo(current) : current)), []);

  useEffect(() => {
    const onKey = (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        save(latest.current);
        return;
      }
      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || event.target?.isContentEditable) return;
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        doUndo();
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        event.preventDefault();
        doRedo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doUndo, doRedo, save]);

  const resetTheme = useCallback(async () => {
    let base = defaultTheme();
    if (baseThemeId) {
      try {
        const res = await fetch(`/api/themes/${encodeURIComponent(baseThemeId)}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.theme) throw new Error("missing");
        if (data.theme.locked || data.theme.proOnly) {
          toast("Base theme unavailable", "Premium themes can't be used as a base. Nothing was changed.", { type: "error" });
          return;
        }
        base = themeFromData(data.theme.data);
      } catch {
        toast("Base theme unavailable", "The base theme could not be loaded. Nothing was changed.", { type: "error" });
        return;
      }
    }
    setHistory((current) => (current ? pushHistory(current, resetToBase(current.present, base)) : current));
    toast("Theme reset", "Use Undo to bring your changes back.", { type: "success" });
  }, [baseThemeId, toast]);

  const confirmReset = () =>
    showPopup(
      "Reset to base?",
      baseThemeId
        ? "Every style setting goes back to the base theme. Name, description and tags stay. You can undo this."
        : "Every style setting goes back to the quickshop defaults. Name, description and tags stay. You can undo this.",
      null,
      null,
      resetTheme,
      "Reset",
      "Cancel",
      true,
    );

  const saveSlug = async () => {
    if (!draft || !editable || slugInput === draft.slug) return;
    setSlugError(null);
    try {
      const res = await fetch(`/api/theme-drafts/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: jsonHeaders,
        body: JSON.stringify({ slug: slugInput }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.draft) {
        setDraft((current) => ({ ...current, slug: data.draft.slug }));
        setSlugInput(data.draft.slug);
        toast("Slug updated", "", { type: "success" });
      } else {
        setSlugError(data.message || "Could not change the slug");
      }
    } catch {
      setSlugError("Could not change the slug");
    }
  };

  const fieldErrors = useMemo(() => errorsByPath(errors), [errors]);
  const warnings = useMemo(() => contrastWarnings(theme?.tokens?.colors), [theme?.tokens?.colors]);
  const groupErrors = useMemo(() => {
    const count = (prefix) => errors.filter((error) => String(error.path).startsWith(prefix)).length;
    return {
      details: count("meta"),
      colors: count("tokens.colors"),
      palettes: count("palettes") + count("tokens.palette"),
      typography: count("tokens.typography"),
      layout: count("layout"),
      components: count("components") + count("tokens.radius") + count("tokens.shadow") + count("tokens.spacing") + count("tokens.motion"),
      responsive: count("responsive"),
      css: cssErrors.length,
    };
  }, [errors, cssErrors]);

  if (status === "unauthenticated") return <RedirectingNotice status={status} />;

  if (status !== "authenticated" || state === "loading") return <EditorSkeleton />;

  if (state === "missing" || state === "error") {
    return (
      <div className="flex h-full items-center justify-center px-4 pt-20 sm:px-6 qs-dash-pad-wide md:pt-0">
        <div className="w-full max-w-lg">
          {state === "missing" ? (
            <EmptyState
              title="Draft not found"
              text="It may have been deleted, or it belongs to another account."
              action={
                <Link href="/app/themes/editor" className={secondaryButton}>
                  <FontAwesomeIcon icon={faArrowLeft} className="text-[10px]" />
                  Back to your drafts
                </Link>
              }
            />
          ) : (
            <ErrorState
              title="This draft could not be loaded"
              text="Check your connection and try again."
              onRetry={() => {
                setState("loading");
                setAttempt((value) => value + 1);
              }}
            />
          )}
        </div>
      </div>
    );
  }

  const toggleGroup = (key) => setOpen((current) => ({ ...current, [key]: !current[key] }));
  // While searching every group is open, so matching settings anywhere can show.
  const isOpen = (key) => Boolean(open[key] || query.trim());

  const allOpen = GROUP_KEYS.every((key) => open[key]);
  const toggleAll = () => setOpen(Object.fromEntries(GROUP_KEYS.map((key) => [key, !allOpen])));
  const errorTotal = errors.length + cssErrors.length;
  const badge = (key) =>
    groupErrors[key] ? (
      <Badge tone="danger">
        {groupErrors[key]}
        <span className="sr-only"> errors</span>
      </Badge>
    ) : null;
  const t = theme;
  const saveLabel = SAVE_LABELS[saveState] ?? SAVE_LABELS.saved;
  const deviceWidth = DEVICES.find((entry) => entry.key === device)?.width;
  const otherErrors = errors.filter((error) => !error.path || !INLINE_PATH.test(error.path));
  let submitNote = null;
  if (!review) submitNote = "Checking whether theme submissions are available...";
  else if (!review.enabled) submitNote = "Submitting themes for review is turned off right now. Your draft stays saved here.";
  else if (!review.configured) submitNote = "Theme submissions are not configured on this server yet. Your draft stays saved here.";
  else if (!editable) submitNote = "This draft has already been submitted. It can be edited again if the review asks for changes.";
  else if (errors.length || cssErrors.length) submitNote = "Fix the errors in the theme before submitting it.";
  else if (saveState !== "saved") submitNote = "Wait until all changes are saved, then submit.";

  return (
    <div className="flex h-full min-h-0 flex-col pt-16 qs-dash-pad md:pt-0">
      <header className="flex flex-wrap items-center gap-3 border-b border-white/[0.08] bg-black/60 px-5 py-3">
        <Link href="/app/themes/editor" className={toolButton} aria-label="Back to your drafts">
          <FontAwesomeIcon icon={faArrowLeft} className="text-[10px]" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-white">{t.meta?.name || "Untitled theme"}</p>
          <p className="flex items-center gap-2 text-[11px] font-medium">
            <Badge tone={STATUS_TONES[draft.status] ?? "free"}>{STATUS_LABELS[draft.status] ?? draft.status}</Badge>
            <span className={saveLabel.tone} role="status" aria-live="polite">
              {saveLabel.text}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={toolButton} onClick={doUndo} disabled={disabled || !history.past.length} aria-label="Undo" title="Undo (Ctrl+Z)">
            <FontAwesomeIcon icon={faRotateLeft} className="text-[11px]" />
          </button>
          <button type="button" className={toolButton} onClick={doRedo} disabled={disabled || !history.future.length} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
            <FontAwesomeIcon icon={faRotateRight} className="text-[11px]" />
          </button>
          <span className="relative">
            <button
              type="button"
              className={toolButton}
              aria-expanded={shortcutsOpen}
              aria-controls="qs-shortcuts"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts"
              onClick={() => setShortcutsOpen((value) => !value)}
              onBlur={(event) => {
                if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) setShortcutsOpen(false);
              }}
            >
              <FontAwesomeIcon icon={faKeyboard} className="text-[11px]" />
            </button>
            {shortcutsOpen && (
              <span id="qs-shortcuts" role="note" className="qs-pop absolute right-0 top-11 z-30 block w-64 rounded-xl border border-white/[0.08] qs-surface p-3 shadow-xl">
                <span className={`mb-2 block ${labelClass}`}>SHORTCUTS</span>
                {SHORTCUTS.map(([keys, action]) => (
                  <span key={keys} className="flex items-center justify-between gap-3 py-1 text-[11px]">
                    <kbd className="rounded-md border border-white/[0.08] bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/70">{keys}</kbd>
                    <span className="font-medium text-white/50">{action}</span>
                  </span>
                ))}
                <span className="mt-2 block text-[10px] font-medium text-white/30">Undo and redo work outside text fields. Changes save on their own after a short pause.</span>
              </span>
            )}
          </span>
          <button type="button" className={toolButton} onClick={confirmReset} disabled={disabled}>
            <FontAwesomeIcon icon={faArrowRotateLeft} className="text-[11px]" />
            <span className="hidden sm:inline">Reset to base</span>
          </button>
          <button type="button" className={toolButton} onClick={() => save(latest.current)} disabled={disabled || saveState === "saving" || saveState === "saved"} title="Save (Ctrl+S)">
            <FontAwesomeIcon icon={faFloppyDisk} className="text-[11px]" />
            Save
          </button>
          {submitNote ? (
            <span className="group relative inline-flex" tabIndex={0} aria-describedby="qs-submit-note">
              <button type="button" disabled className={toolPrimary}>
                <FontAwesomeIcon icon={faPaperPlane} className="text-[11px]" />
                Submit for review
              </button>
              <span
                id="qs-submit-note"
                role="tooltip"
                className="pointer-events-none absolute right-0 top-11 z-20 w-64 rounded-xl border border-white/[0.08] qs-surface p-3 text-[11px] font-medium text-white/60 opacity-0 shadow-xl transition-opacity duration-200 group-hover:opacity-100 group-focus:opacity-100"
              >
                {submitNote}
              </span>
            </span>
          ) : (
            <button type="button" onClick={() => setSubmitOpen(true)} className={`${toolPrimary} qs-press`}>
              <FontAwesomeIcon icon={faPaperPlane} className="text-[11px]" />
              Submit for review
            </button>
          )}
        </div>
      </header>

      {!editable && (
        <div className="flex items-center gap-2 border-b border-white/[0.08] bg-purple-500/10 px-5 py-2 text-xs font-medium text-white/70">
          <FontAwesomeIcon icon={faLock} className="text-[10px] text-purple-400" />
          This draft is {STATUS_LABELS[draft.status]?.toLowerCase() ?? draft.status} and cannot be edited.
          {submission?.prUrl && (
            <a href={submission.prUrl} target="_blank" rel="noopener noreferrer" className={`rounded font-bold text-purple-300 underline-offset-2 hover:underline ${focusRing}`}>
              Pull request #{submission.prNumber}
              {submission.prState ? ` (${PR_STATE_LABELS[submission.prState] ?? submission.prState})` : ""}
            </a>
          )}
          <Link href="/app/themes/submissions" className={`rounded font-bold text-white/60 underline-offset-2 hover:text-white hover:underline ${focusRing}`}>
            My submissions
          </Link>
        </div>
      )}

      {review?.enabled && review?.configured && (submitOpen === "done" || (submitOpen && editable)) && (
        <SubmitDialog draft={draft} theme={t} github={review.github} repo={review.repo} onClose={() => setSubmitOpen(false)} onSubmitted={onSubmitted} />
      )}

      <div className="flex border-b border-white/[0.08] md:hidden" role="tablist" aria-label="Editor view">
        {["edit", "preview"].map((view) => (
          <button
            key={view}
            type="button"
            role="tab"
            aria-selected={mobileView === view}
            onClick={() => setMobileView(view)}
            className={`flex-1 cursor-pointer border-b-2 py-2.5 text-xs font-bold capitalize outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/60 ${mobileView === view ? "border-purple-500 text-white" : "border-transparent text-white/40 hover:text-white"}`}
          >
            {view}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1">
        <aside
          ref={asideRef}
          aria-label="Theme settings"
          data-searching={query.trim() ? "" : undefined}
          className={`${mobileView === "edit" ? "flex" : "hidden"} relative w-full shrink-0 flex-col overflow-y-auto border-r border-white/[0.08] qs-surface md:flex md:w-[400px]`}
        >
          <div className="sticky top-0 z-10 border-b border-white/[0.08] bg-[#0d0d0f]/95 backdrop-blur">
            <div className="flex items-center justify-between gap-3 px-5 pt-2.5">
              <p className={`text-[11px] font-bold ${errorTotal ? "text-red-400" : checking ? "text-white/40" : "text-emerald-400/80"}`} aria-live="polite">
                {errorTotal ? `${errorTotal} problem${errorTotal === 1 ? "" : "s"} to fix` : checking ? "Checking..." : "No problems found"}
              </p>
              <button type="button" onClick={toggleAll} className={`cursor-pointer rounded text-[11px] font-bold text-white/45 transition-colors duration-200 hover:text-white ${focusRing}`}>
                {allOpen ? "Collapse all" : "Expand all"}
              </button>
            </div>
            <div className="px-4 pb-2.5 pt-2">
              <label className="relative block">
                <span className="sr-only">Find a setting</span>
                <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-white/30" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setQuery("");
                  }}
                  placeholder="Find a setting, for example button or footer"
                  className={`h-9 w-full rounded-lg border border-white/[0.08] bg-white/[0.04] pl-8 pr-3 text-xs font-medium text-white placeholder:text-white/30 focus:border-purple-500/60 ${focusRing}`}
                />
              </label>
            </div>
          </div>
          {query.trim() && <style>{searchCss(query)}</style>}
          <p className="qs-no-results hidden px-5 py-6 text-center text-xs font-medium text-white/40">No setting matches &ldquo;{query.trim()}&rdquo;.</p>

          {otherErrors.length > 0 && (
            <div role="alert" className="m-4 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
              <p className="mb-1 text-xs font-bold text-red-400">The theme has errors</p>
              <ul className="list-inside list-disc text-[11px] font-medium text-red-300/80">
                {otherErrors.slice(0, 8).map((error, index) => (
                  <li key={index}>{error.path ? `${error.path}: ${error.message}` : error.message}</li>
                ))}
              </ul>
            </div>
          )}

          <Group id="details" title="Details" icon={faTag} open={isOpen("details")} onToggle={() => toggleGroup("details")} badge={badge("details")}>
            <TextField label="Theme name" value={t.meta?.name} maxLength={100} disabled={disabled} error={fieldErrors["meta.name"]} onChange={(value) => change(["meta", "name"], value)} />
            <div>
              <TextField
                label="Slug"
                value={slugInput}
                maxLength={40}
                disabled={disabled}
                error={slugError}
                hint="Lowercase letters, digits and hyphens. Used for the theme folder when it is submitted."
                onChange={(value) => {
                  setSlugError(null);
                  setSlugInput(value.toLowerCase());
                }}
              />
              {slugInput !== draft.slug && editable && (
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={saveSlug} className={toolButton}>
                    Save slug
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSlugInput(draft.slug);
                      setSlugError(null);
                    }}
                    className={toolButton}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            <TextField label="Description" multiline maxLength={500} value={t.meta?.description} disabled={disabled} error={fieldErrors["meta.description"]} onChange={(value) => change(["meta", "description"], value)} />
            <TextField
              label="Version"
              value={t.meta?.version}
              maxLength={32}
              disabled={disabled}
              error={fieldErrors["meta.version"]}
              hint="Semantic version, for example 1.0.0"
              onChange={(value) => change(["meta", "version"], value)}
            />
            <TextField
              label="Tags"
              value={tagsDraft ?? (t.meta?.tags ?? []).join(", ")}
              onBlur={() => setTagsDraft(null)}
              disabled={disabled}
              error={Object.entries(fieldErrors).find(([path]) => path.startsWith("meta.tags"))?.[1]}
              hint="Up to 8, comma separated, lowercase"
              onChange={(value) => {
                setTagsDraft(value);
                change(
                  ["meta", "tags"],
                  value
                    .split(",")
                    .map((tag) => tag.trim().toLowerCase())
                    .filter(Boolean),
                );
              }}
            />
          </Group>

          <Group id="colors" title="Colors" icon={faPalette} open={isOpen("colors")} onToggle={() => toggleGroup("colors")} badge={badge("colors")}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {COLOR_FIELDS.map((field) => (
                <ColorField
                  key={field.key}
                  label={field.label}
                  value={t.tokens.colors[field.key] ?? (field.optional ? "" : undefined)}
                  placeholder={field.optional ? themePalettes(t)[0].colors[field.key] : undefined}
                  hint={field.hint}
                  disabled={disabled}
                  error={fieldErrors[`tokens.colors.${field.key}`]}
                  onChange={(value) => change(["tokens", "colors", field.key], field.optional ? value || undefined : value)}
                />
              ))}
            </div>
            {warnings.length > 0 && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3" role="status">
                <p className="mb-1.5 flex items-center gap-2 text-xs font-bold text-amber-400">
                  <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                  Low contrast
                </p>
                <ul className="flex flex-col gap-1 text-[11px] font-medium text-amber-200/70">
                  {warnings.map((warning) => (
                    <li key={warning.label}>
                      {warning.label}: {warning.ratio}:1 (aim for at least {warning.min}:1)
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Group>

          <Group id="palettes" title="Palettes" icon={faSwatchbook} open={isOpen("palettes")} onToggle={() => toggleGroup("palettes")} badge={badge("palettes")}>
            <Palettes theme={t} disabled={disabled} errors={fieldErrors} previewPalette={previewPalette} onPreview={setPreviewPalette} onChange={change} />
          </Group>

          <Group id="typography" title="Typography" icon={faFont} open={isOpen("typography")} onToggle={() => toggleGroup("typography")} badge={badge("typography")}>
            <div>
              <p className="mb-1.5 text-xs font-bold text-white/60" id="qs-font-label">
                Font
              </p>
              <div role="group" aria-labelledby="qs-font-label" className="grid grid-cols-2 gap-1.5">
                {Object.keys(FONT_STACKS).map((family) => (
                  <button
                    key={family}
                    type="button"
                    disabled={disabled}
                    aria-pressed={t.tokens.typography.family === family}
                    onClick={() => change(["tokens", "typography", "family"], family)}
                    style={{ fontFamily: FONT_STACKS[family] }}
                    className={`cursor-pointer rounded-lg border px-3 py-2 text-left text-sm transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing} ${
                      t.tokens.typography.family === family ? "border-purple-500/60 bg-purple-500/15 text-white" : "border-white/[0.08] bg-white/5 text-white/55 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {FONT_LABELS[family] ?? family}
                  </button>
                ))}
              </div>
            </div>
            <Select
              label="Heading font"
              value={t.tokens.typography.headingFamily ?? ""}
              options={[{ value: "", label: "Same as the body font" }, ...Object.keys(FONT_STACKS).map((family) => ({ value: family, label: FONT_LABELS[family] ?? family }))]}
              disabled={disabled}
              error={fieldErrors["tokens.typography.headingFamily"]}
              onChange={(value) => change(["tokens", "typography", "headingFamily"], value || undefined)}
            />
            <Range
              label="Base size"
              value={t.tokens.typography.baseSize}
              min={12}
              max={20}
              unit="px"
              disabled={disabled}
              error={fieldErrors["tokens.typography.baseSize"]}
              onChange={(value) => change(["tokens", "typography", "baseSize"], value)}
            />
            <Segmented
              label="Heading weight"
              value={t.tokens.typography.headingWeight}
              options={[400, 500, 600, 700, 800, 900]}
              disabled={disabled}
              onChange={(value) => change(["tokens", "typography", "headingWeight"], value)}
            />
            <Range
              label="Heading letter spacing"
              value={t.tokens.typography.letterSpacing}
              min={-0.05}
              max={0.1}
              step={0.005}
              disabled={disabled}
              format={(value) => `${Number(value).toFixed(3)}em`}
              onChange={(value) => change(["tokens", "typography", "letterSpacing"], value)}
            />
          </Group>

          <Group id="layout" title="Layout" icon={faTableCellsLarge} open={isOpen("layout")} onToggle={() => toggleGroup("layout")} badge={badge("layout")}>
            <Segmented label="Header" value={t.layout.header.style} options={ENUMS.headerStyle} disabled={disabled} onChange={(value) => change(["layout", "header", "style"], value)} />
            <Toggle label="Sticky header" hint="Keeps the header visible while scrolling" checked={t.layout.header.sticky} disabled={disabled} onChange={(value) => change(["layout", "header", "sticky"], value)} />
            <Segmented label="Hero" value={t.layout.hero.style} options={ENUMS.heroStyle} disabled={disabled} onChange={(value) => change(["layout", "hero", "style"], value)} />
            <Segmented
              label="Product layout"
              value={t.layout.products.layout ?? "grid"}
              options={options(ENUMS.productsLayout, { grid: "Grid", list: "List", feature: "Featured first" })}
              disabled={disabled}
              onChange={(value) => change(["layout", "products", "layout"], value === "grid" && t.layout.products.layout === undefined ? undefined : value)}
            />
            <Segmented
              label="Product columns"
              value={t.layout.products.columns}
              options={[2, 3, 4]}
              disabled={disabled || t.layout.products.layout === "list"}
              hint={t.layout.products.layout === "list" ? "A list shows one product per row, so columns apply to the grid and feature layouts." : undefined}
              onChange={(value) => change(["layout", "products", "columns"], value)}
            />
            <Range label="Grid gap" value={t.layout.products.gap} min={8} max={32} unit="px" disabled={disabled} onChange={(value) => change(["layout", "products", "gap"], value)} />
            <Segmented label="Card style" value={t.layout.products.cardStyle} options={ENUMS.cardStyle} disabled={disabled} onChange={(value) => change(["layout", "products", "cardStyle"], value)} />
            <Segmented label="Category navigation" value={t.layout.navigation.style} options={ENUMS.navigation} disabled={disabled} onChange={(value) => change(["layout", "navigation", "style"], value)} />
            <Segmented label="Footer" value={t.layout.footer.style} options={ENUMS.footerStyle} disabled={disabled} onChange={(value) => change(["layout", "footer", "style"], value)} />
            <Segmented label="Banners" value={t.layout.banners.style} options={ENUMS.bannerStyle} disabled={disabled} onChange={(value) => change(["layout", "banners", "style"], value)} />
            <SectionOrder
              sections={t.layout.sections}
              disabled={disabled}
              error={Object.entries(fieldErrors).find(([path]) => path.startsWith("layout.sections"))?.[1]}
              onChange={(value) => change(["layout", "sections"], value)}
            />
          </Group>

          <Group id="components" title="Components" icon={faCubes} open={isOpen("components")} onToggle={() => toggleGroup("components")} badge={badge("components")}>
            <Segmented label="Button" value={t.components.button.variant} options={ENUMS.buttonVariant} disabled={disabled} onChange={(value) => change(["components", "button", "variant"], value)} />
            <Segmented label="Button shape" value={t.components.button.shape} options={ENUMS.buttonShape} disabled={disabled} onChange={(value) => change(["components", "button", "shape"], value)} />
            <Segmented label="Button shadow" value={t.tokens.shadow.button} options={ENUMS.buttonShadow} disabled={disabled} onChange={(value) => change(["tokens", "shadow", "button"], value)} />
            <Segmented label="Inputs" value={t.components.input.style} options={ENUMS.inputStyle} disabled={disabled} onChange={(value) => change(["components", "input", "style"], value)} />
            <Segmented label="Product card" value={t.components.productCard.variant} options={ENUMS.productCardVariant} disabled={disabled} onChange={(value) => change(["components", "productCard", "variant"], value)} />
            <Toggle label="Price badge on cards" checked={t.components.productCard.showPriceBadge} disabled={disabled} onChange={(value) => change(["components", "productCard", "showPriceBadge"], value)} />
            <Segmented label="Card shadow" value={t.tokens.shadow.card} options={ENUMS.shadow} disabled={disabled} onChange={(value) => change(["tokens", "shadow", "card"], value)} />
            <Segmented label="Badges" value={t.components.badge.style} options={ENUMS.badgeStyle} disabled={disabled} onChange={(value) => change(["components", "badge", "style"], value)} />
            <Segmented label="Notices" value={t.components.notice.variant} options={ENUMS.noticeVariant} disabled={disabled} onChange={(value) => change(["components", "notice", "variant"], value)} />
            <Range label="Card corners" value={t.tokens.radius.card} min={0} max={40} unit="px" disabled={disabled} onChange={(value) => change(["tokens", "radius", "card"], value)} />
            <Range
              label="Button corners"
              value={t.tokens.radius.button}
              min={0}
              max={40}
              unit="px"
              disabled={disabled || t.components.button.shape !== "rounded"}
              hint={t.components.button.shape === "rounded" ? undefined : "Pill and square buttons have fixed corners. Pick the rounded shape to set them here."}
              onChange={(value) => change(["tokens", "radius", "button"], value)}
            />
            <Range
              label="Input corners"
              value={t.tokens.radius.input}
              min={0}
              max={40}
              unit="px"
              disabled={disabled || t.components.input.style === "underline"}
              hint={t.components.input.style === "underline" ? "Underlined inputs have no corners. Pick the filled or outline input style to round them." : undefined}
              onChange={(value) => change(["tokens", "radius", "input"], value)}
            />
            <Segmented label="Spacing" value={t.tokens.spacing.scale} options={ENUMS.spacing} disabled={disabled} onChange={(value) => change(["tokens", "spacing", "scale"], value)} />
            <Segmented
              label="Motion"
              value={t.tokens.motion.level ?? "subtle"}
              options={options(ENUMS.motionLevel, MOTION_LABELS)}
              disabled={disabled}
              onChange={(value) => change(["tokens", "motion", "level"], value === "subtle" && t.tokens.motion.level === undefined ? undefined : value)}
            />
            <Toggle label="Entrance animation" checked={t.tokens.motion.entrance} disabled={disabled} onChange={(value) => change(["tokens", "motion", "entrance"], value)} />
          </Group>

          <Group id="responsive" title="Responsive" icon={faMobileScreenButton} open={isOpen("responsive")} onToggle={() => toggleGroup("responsive")} badge={badge("responsive")}>
            <p className="flex items-start gap-2 text-[11px] font-medium text-white/40">
              <FontAwesomeIcon icon={faCircleInfo} className="mt-0.5 text-[10px]" />
              Switch the preview to Mobile to see these settings.
            </p>
            <Segmented
              label="Mobile breakpoint"
              value={t.responsive.breakpoint}
              options={options(ENUMS.breakpoints, Object.fromEntries(ENUMS.breakpoints.map((value) => [value, `${value}px`])))}
              disabled={disabled}
              onChange={(value) => change(["responsive", "breakpoint"], value)}
            />
            <Segmented
              label="Mobile columns"
              value={t.responsive.mobile.columns}
              options={options(["auto", 1, 2], { auto: "Auto" })}
              disabled={disabled}
              onChange={(value) => change(["responsive", "mobile", "columns"], value)}
            />
            <Select
              label="Mobile header"
              value={t.responsive.mobile.headerStyle}
              options={options(["inherit", ...ENUMS.headerStyle], { inherit: "Same as desktop", classic: "Classic", centered: "Centered", minimal: "Minimal", bar: "Bar" })}
              disabled={disabled}
              onChange={(value) => change(["responsive", "mobile", "headerStyle"], value)}
            />
          </Group>

          <Group id="css" title="Custom CSS" icon={faCode} open={isOpen("css")} onToggle={() => toggleGroup("css")} badge={badge("css")}>
            <CssEditor value={t.customCss} errors={cssErrors} checking={checking && open.css} disabled={disabled} onChange={(value) => change(["customCss"], value)} />
          </Group>
        </aside>

        <section aria-label="Live preview" className={`${mobileView === "preview" ? "flex" : "hidden"} min-w-0 flex-1 flex-col bg-black md:flex`}>
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-2">
            <div role="group" aria-label="Preview width" className={segmentGroup}>
              {DEVICES.map((entry) => (
                <button key={entry.key} type="button" aria-pressed={device === entry.key} onClick={() => setDevice(entry.key)} title={entry.label} className={segmentClass(device === entry.key)}>
                  <FontAwesomeIcon icon={DEVICE_ICONS[entry.key]} className="text-[11px]" />
                  <span className="hidden lg:inline">{entry.label}</span>
                </button>
              ))}
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setPicking((value) => !value)}
                disabled={!previewReady}
                aria-pressed={picking}
                title="Click a part of the store to open its setting (Esc to stop)"
                className={`${smallButton} shrink-0 ${picking ? "!border-purple-500/60 !bg-purple-500/20 !text-white" : ""}`}
              >
                <FontAwesomeIcon icon={faCrosshairs} className="text-[11px]" />
                <span className="hidden xl:inline">{picking ? "Click the preview" : "Pick in preview"}</span>
              </button>
              {Array.isArray(t.palettes) && t.palettes.length ? (
                <select aria-label="Preview palette" value={previewPalette} onChange={(event) => setPreviewPalette(event.target.value)} className={`${selectClass} max-w-[10rem]`}>
                  <option value="default">{t.tokens?.palette?.name || "Default palette"}</option>
                  {t.palettes.map((palette) => (
                    <option key={palette.id} value={palette.id}>
                      {palette.name || palette.id}
                    </option>
                  ))}
                </select>
              ) : null}
              <span
                className={`flex items-center gap-1.5 truncate text-[11px] font-semibold ${previewSync === "current" ? "text-emerald-400/90" : previewSync === "invalid" ? "text-amber-400" : "text-white/40"}`}
                aria-live="polite"
                title="Draft preview only. Official store screenshots are rendered after the theme is merged and published."
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${previewSync === "current" ? "bg-emerald-400" : previewSync === "invalid" ? "bg-amber-400" : "animate-pulse bg-white/40 motion-reduce:animate-none"}`}
                  aria-hidden="true"
                />
                {previewSync === "current"
                  ? "Preview matches your draft"
                  : previewSync === "invalid"
                    ? (previewNote ?? "Preview shows the last valid version")
                    : previewSync === "loading"
                      ? "Loading preview..."
                      : "Updating preview..."}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPreviewReady(false);
                  setPreviewSync("loading");
                  setPreviewKey((value) => value + 1);
                }}
                className={`${smallButton} shrink-0`}
                title="Reload the preview"
              >
                Refresh
              </button>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 justify-center overflow-auto p-3">
            {!previewReady && (
              <div className="pointer-events-none absolute inset-3 z-[1] flex flex-col gap-3 rounded-xl border border-white/[0.08] qs-surface p-6" aria-hidden="true">
                <div className="skeleton mx-auto h-16 w-16 rounded-2xl" />
                <div className="skeleton mx-auto h-6 w-64 max-w-full" />
                <div className="skeleton mx-auto h-3 w-48 max-w-full" />
                <div className="skeleton mt-4 h-32 w-full rounded-xl" />
                <div className="grid grid-cols-3 gap-3">
                  <div className="skeleton h-28 rounded-xl" />
                  <div className="skeleton h-28 rounded-xl" />
                  <div className="skeleton h-28 rounded-xl" />
                </div>
              </div>
            )}
            <iframe
              key={previewKey}
              ref={frame}
              title="Storefront preview"
              src={`/shop/theme-preview/${encodeURIComponent(id)}`}
              sandbox="allow-scripts allow-same-origin"
              referrerPolicy="no-referrer"
              style={{ width: deviceWidth ? `${deviceWidth}px` : "100%" }}
              className="h-full min-h-[480px] max-w-full shrink-0 rounded-xl border border-white/[0.08] qs-surface transition-[width] duration-300 motion-reduce:transition-none"
            />
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(leaving)}
        title={saveState === "invalid" ? "Leave with unsaved changes?" : "Save before leaving?"}
        confirmLabel={saveState === "invalid" ? "Leave without saving" : "Save and leave"}
        cancelLabel="Stay here"
        danger={saveState === "invalid"}
        busy={leaveBusy}
        onConfirm={() => leave(saveState !== "invalid")}
        onCancel={() => !leaveBusy && setLeaving(null)}
      >
        <p>{saveState === "invalid" ? "The theme has errors, so the latest changes are not saved. If you leave now they are lost." : "Some changes are not saved yet. Save them now, or stay and keep editing."}</p>
      </ConfirmDialog>
    </div>
  );
}
