"use client";

import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown, faChevronUp, faEye, faEyeSlash, faGripVertical } from "@fortawesome/free-solid-svg-icons";

import { SECTION_LABELS, dropSection, hiddenSections, moveSection, toggleSection } from "@/lib/theme-editor";
import { FieldError } from "@/components/theme-editor/Controls";
import { fieldLabel, focusRing } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";

const iconButton = `flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 text-white/40 transition-colors duration-200 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30 ${focusRing}`;

export default function SectionOrder({ sections, onChange, disabled, error }) {
  const t = useT();
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);
  const hidden = hiddenSections(sections);
  const label = (id) => (SECTION_LABELS[id] ? t(SECTION_LABELS[id]) : id);

  return (
    <div data-field={t("Section order")}>
      <p className={`mb-1.5 ${fieldLabel}`}>{t("Section order")}</p>
      <p className="mb-2 text-[11px] font-medium text-white/30">
        {t("Drag or use the arrows. Tagline and Server address and players sit in the header when they come first.")}
      </p>
      <ol className="flex flex-col gap-1.5" aria-label={t("Visible sections in order")}>
        {sections.map((id, index) => (
          <li
            key={id}
            draggable={!disabled}
            onDragStart={(event) => {
              setDragging(index);
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", String(index));
            }}
            onDragOver={(event) => {
              if (dragging === null) return;
              event.preventDefault();
              setOver(index);
            }}
            onDragLeave={() => setOver((current) => (current === index ? null : current))}
            onDrop={(event) => {
              event.preventDefault();
              if (dragging !== null) onChange(dropSection(sections, dragging, index));
              setDragging(null);
              setOver(null);
            }}
            onDragEnd={() => {
              setDragging(null);
              setOver(null);
            }}
            className={`flex items-center gap-2 rounded-xl border bg-white/5 px-2 py-1.5 transition-colors duration-150 ${
              over === index && dragging !== index ? "border-purple-500" : "border-white/10"
            } ${dragging === index ? "opacity-50" : ""}`}
          >
            <FontAwesomeIcon icon={faGripVertical} className="cursor-grab px-1 text-xs text-white/25" aria-hidden="true" />
            <span className="flex-1 text-xs font-bold text-white/80">{label(id)}</span>
            <button
              type="button"
              className={iconButton}
              disabled={disabled || index === 0}
              aria-label={t("Move {section} up", { section: label(id) })}
              onClick={() => onChange(moveSection(sections, index, -1))}
            >
              <FontAwesomeIcon icon={faChevronUp} className="text-[10px]" />
            </button>
            <button
              type="button"
              className={iconButton}
              disabled={disabled || index === sections.length - 1}
              aria-label={t("Move {section} down", { section: label(id) })}
              onClick={() => onChange(moveSection(sections, index, 1))}
            >
              <FontAwesomeIcon icon={faChevronDown} className="text-[10px]" />
            </button>
            <button
              type="button"
              className={iconButton}
              disabled={disabled || id === "products"}
              aria-label={id === "products" ? t("Products are always shown") : t("Hide {section}", { section: label(id) })}
              title={id === "products" ? t("Products are always shown") : t("Hide")}
              onClick={() => onChange(toggleSection(sections, id))}
            >
              <FontAwesomeIcon icon={faEye} className="text-[10px]" />
            </button>
          </li>
        ))}
      </ol>
      {hidden.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-[11px] font-bold text-white/40">{t("sections::Hidden")}</p>
          <ul className="flex flex-wrap gap-1.5">
            {hidden.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange(toggleSection(sections, id))}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-white/15 px-3 py-1 text-[11px] font-bold text-white/50 transition-colors duration-200 hover:border-purple-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
                  aria-label={t("Show {section}", { section: label(id) })}
                >
                  <FontAwesomeIcon icon={faEyeSlash} className="text-[9px]" />
                  {label(id)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <FieldError message={error} />
    </div>
  );
}
