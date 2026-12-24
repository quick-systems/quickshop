"use client";

import { useMemo, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";

import { fieldLabel, focusRing } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";
import { cssMessage } from "@/lib/css-message";
import { DOM_CONTRACT } from "@/lib/theme-contract";

const MAX_CSS = 64 * 1024;
const LINE_HEIGHT = 20;

export default function CssEditor({ value, onChange, errors = [], checking = false, disabled = false }) {
  const t = useT();
  const area = useRef(null);
  const gutter = useRef(null);
  const [filter, setFilter] = useState("");
  const text = value ?? "";
  const lines = useMemo(() => Math.max(1, text.split("\n").length), [text]);
  const errorLines = useMemo(() => new Set(errors.map((error) => error.line)), [errors]);
  const classes = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return DOM_CONTRACT.classes.filter((name) => name.startsWith("qs-") && (!query || name.includes(query)));
  }, [filter]);
  const attributes = useMemo(() => Object.entries(DOM_CONTRACT.dataAttributes), []);

  const replaceRange = (start, end, insert, caret = start + insert.length) => {
    const next = `${text.slice(0, start)}${insert}${text.slice(end)}`;
    if (next.length > MAX_CSS) return;
    onChange(next);
    requestAnimationFrame(() => {
      const node = area.current;
      if (!node) return;
      node.focus();
      node.setSelectionRange(caret, caret);
    });
  };

  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      event.currentTarget.blur();
      return;
    }
    if (event.key !== "Tab" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const { selectionStart, selectionEnd } = event.currentTarget;
    replaceRange(selectionStart, selectionEnd, "  ");
  };

  const jumpTo = (offset) => {
    const node = area.current;
    if (!node) return;
    const caret = Math.max(0, Math.min(text.length, offset));
    node.focus();
    node.setSelectionRange(caret, caret);
    const line = text.slice(0, caret).split("\n").length;
    node.scrollTop = Math.max(0, (line - 3) * LINE_HEIGHT);
  };

  const insertSnippet = (selector) => {
    const node = area.current;
    const at = node ? node.selectionEnd : text.length;
    const lead = at > 0 && text[at - 1] !== "\n" ? "\n" : "";
    const snippet = `${lead}${selector} {\n  \n}\n`;
    replaceRange(at, at, snippet, at + lead.length + selector.length + 5);
  };

  return (
    <div className="flex flex-col gap-4" data-field={t("Custom CSS")}>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="qs-custom-css" className={fieldLabel}>
            {t("Custom CSS")}
          </label>
          <span className="font-mono text-[11px] text-white/30">
            {text.length.toLocaleString("en-US")} / {MAX_CSS.toLocaleString("en-US")}
          </span>
        </div>
        <div
          className={`flex overflow-hidden rounded-xl border bg-black/60 ${errors.length ? "border-red-500/40" : "border-white/10"} transition-[border-color,box-shadow] duration-200 focus-within:border-purple-500/60 focus-within:ring-2 focus-within:ring-purple-500/30`}
        >
          <div
            ref={gutter}
            aria-hidden="true"
            className="h-72 w-10 shrink-0 select-none overflow-hidden border-r border-white/10 bg-white/[0.02] py-3 pr-2 text-right font-mono text-[11px] text-white/25"
          >
            {Array.from({ length: lines }, (_, index) => (
              <div key={index} style={{ height: LINE_HEIGHT, lineHeight: `${LINE_HEIGHT}px` }} className={errorLines.has(index + 1) ? "font-bold text-red-400" : ""}>
                {index + 1}
              </div>
            ))}
          </div>
          <textarea
            id="qs-custom-css"
            ref={area}
            value={text}
            disabled={disabled}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            aria-invalid={errors.length > 0}
            aria-describedby="qs-custom-css-help qs-custom-css-errors"
            onKeyDown={onKeyDown}
            onScroll={(event) => {
              if (gutter.current) gutter.current.scrollTop = event.currentTarget.scrollTop;
            }}
            onChange={(event) => onChange(event.target.value)}
            placeholder={".qs-store .qs-card {\n  border-width: 2px;\n}"}
            style={{ lineHeight: `${LINE_HEIGHT}px` }}
            className="h-72 min-w-0 flex-1 resize-none bg-transparent px-3 py-3 font-mono text-xs text-white outline-none placeholder:text-white/20 disabled:cursor-not-allowed"
          />
        </div>
        <p id="qs-custom-css-help" className="mt-1.5 text-[11px] font-medium text-white/30">
          {t("Every selector starts with .qs-store and uses classes from the list below. Tab indents, Esc leaves the editor.")}
        </p>
      </div>

      <div id="qs-custom-css-errors" aria-live="polite">
        {checking ? (
          <p className="text-xs font-medium text-white/40">{t("Checking CSS...")}</p>
        ) : errors.length ? (
          <ul className="flex flex-col gap-1.5">
            {errors.map((error, index) => (
              <li key={`${error.offset}-${index}`}>
                <button
                  type="button"
                  onClick={() => jumpTo(error.offset)}
                  className={`flex w-full cursor-pointer items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 px-3 py-2 text-left text-xs font-medium text-red-300 transition-colors duration-200 hover:border-red-500/40 ${focusRing}`}
                >
                  <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5 text-[10px]" />
                  <span className="shrink-0 font-mono text-red-400">
                    {error.line}:{error.column}
                  </span>
                  <span>{cssMessage(t, error.message)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-xs font-medium text-emerald-400/80">
            <FontAwesomeIcon icon={faCircleCheck} className="text-[10px]" />
            {text.trim() ? t("CSS passes the checker.") : t("No custom CSS.")}
          </p>
        )}
      </div>

      <details className="rounded-xl border border-white/10 bg-white/[0.02]">
        <summary className={`cursor-pointer rounded-xl px-4 py-3 text-xs font-bold text-white/70 transition-colors duration-200 hover:text-white ${focusRing}`}>{t("DOM contract reference")}</summary>
        <div className="flex flex-col gap-4 px-4 pb-4">
          <div>
            <label htmlFor="qs-class-filter" className="mb-1.5 block text-[11px] font-bold text-white/50">
              {t("Classes (click to insert a rule)")}
            </label>
            <input
              id="qs-class-filter"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder={t("Filter classes")}
              className="mb-2 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white outline-none transition-[color,background-color,border-color,box-shadow] duration-200 placeholder:text-white/25 focus:border-purple-500/60 focus-visible:ring-2 focus-visible:ring-purple-500/30"
            />
            <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
              {classes.map((name) => (
                <button
                  key={name}
                  type="button"
                  disabled={disabled}
                  onClick={() => insertSnippet(name === "qs-store" ? ".qs-store" : `.qs-store .${name}`)}
                  className={`cursor-pointer rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-purple-400 transition-colors duration-200 hover:bg-purple-500/20 hover:text-white disabled:cursor-not-allowed ${focusRing}`}
                >
                  .{name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-bold text-white/50">{t("Data attributes on .qs-store")}</p>
            <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto font-mono text-[11px] text-white/50">
              {attributes.map(([name, values]) => (
                <li key={name}>
                  <span className="text-purple-400">[{name}]</span> {values.map(String).join(" | ")}
                </li>
              ))}
              {Object.keys(DOM_CONTRACT.dataAttributePatterns).map((name) => (
                <li key={name}>
                  <span className="text-purple-400">[{name}]</span> {t("a palette id of this theme, or default")}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[11px] font-medium text-white/30">
            {t("Not allowed: url(), @import, @font-face, !important, ids, *, position fixed or sticky, quoted content. Read the full rules in SPEC.md of the quickshop-themes repo.")}
          </p>
        </div>
      </details>
    </div>
  );
}
