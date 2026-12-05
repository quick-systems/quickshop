"use client";

import { useId, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";

import { toHex6 } from "@/lib/color-contrast";

export const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/60 disabled:cursor-not-allowed disabled:opacity-50";

export function FieldError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-red-400">
      <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5 text-[10px]" />
      <span>{message}</span>
    </p>
  );
}

export function Group({ id, title, icon, open, onToggle, children, badge }) {
  const panelId = `${id}-panel`;
  return (
    <div className="border-b border-white/10">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full cursor-pointer items-center gap-3 px-5 py-4 text-left text-sm font-bold text-white transition-colors duration-200 hover:bg-white/[0.03] focus-visible:bg-white/[0.05] focus-visible:outline-none"
        >
          {icon && <FontAwesomeIcon icon={icon} className="w-4 text-xs text-purple-500" />}
          <span className="flex-1">{title}</span>
          {badge}
          <FontAwesomeIcon icon={faChevronDown} className={`text-[10px] text-white/40 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </button>
      </h3>
      <div id={panelId} hidden={!open} className="flex flex-col gap-5 px-5 pb-6">
        {children}
      </div>
    </div>
  );
}

export function Field({ label, hint, error, children, htmlFor }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-bold text-white/60">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-[11px] font-medium text-white/30">{hint}</p>}
      <FieldError message={error} />
    </div>
  );
}

export function Segmented({ label, value, options, onChange, disabled, error }) {
  const labelId = useId();
  return (
    <div>
      <p id={labelId} className="mb-1.5 text-xs font-bold text-white/60">
        {label}
      </p>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const optionValue = typeof option === "object" ? option.value : option;
          const optionLabel = typeof option === "object" ? option.label : String(option);
          const active = optionValue === value;
          return (
            <button
              key={String(optionValue)}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onChange(optionValue)}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold capitalize transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 disabled:cursor-not-allowed disabled:opacity-50 ${
                active
                  ? "border-purple-500 bg-purple-500/15 text-white"
                  : "border-white/10 bg-white/5 text-white/60 hover:border-white/25 hover:text-white"
              }`}
            >
              {optionLabel}
            </button>
          );
        })}
      </div>
      <FieldError message={error} />
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange, disabled }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-xs font-bold text-white/60">
          {label}
        </label>
        {hint && <p className="mt-0.5 text-[11px] font-medium text-white/30">{hint}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 disabled:cursor-not-allowed disabled:opacity-50 ${
          checked ? "border-purple-500 bg-purple-500/60" : "border-white/15 bg-white/10"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform duration-200 ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`}
        />
      </button>
    </div>
  );
}

export function Range({ label, value, min, max, step = 1, unit = "", onChange, disabled, error, format }) {
  const id = useId();
  const shown = format ? format(value) : `${value}${unit}`;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="text-xs font-bold text-white/60">
          {label}
        </label>
        <span className="font-mono text-xs text-purple-400">{shown}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full cursor-pointer accent-purple-500 disabled:cursor-not-allowed"
      />
      <FieldError message={error} />
    </div>
  );
}

export function Select({ label, value, options, onChange, disabled, error }) {
  const id = useId();
  return (
    <Field label={label} error={error} htmlFor={id}>
      <select id={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} className={`${inputClass} cursor-pointer`}>
        {options.map((option) => (
          <option key={String(option.value)} value={option.value} className="bg-[#0d0d0f]">
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function TextField({ label, value, onChange, onBlur, disabled, error, hint, maxLength, placeholder, multiline = false }) {
  const id = useId();
  const Tag = multiline ? "textarea" : "input";
  return (
    <Field label={label} error={error} hint={hint} htmlFor={id}>
      <Tag
        id={id}
        value={value ?? ""}
        maxLength={maxLength}
        placeholder={placeholder}
        disabled={disabled}
        rows={multiline ? 3 : undefined}
        aria-invalid={Boolean(error)}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        className={`${inputClass} ${multiline ? "resize-y" : ""}`}
      />
    </Field>
  );
}

export function ColorField({ label, value, onChange, disabled, error, placeholder, hint }) {
  const id = useId();
  const [draft, setDraft] = useState(null);
  const hex = toHex6(value || placeholder) ?? "#000000";
  const shown = draft ?? value ?? "";
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-white/60">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-white/15" style={{ background: value || placeholder }}>
          <input
            type="color"
            aria-label={`${label} picker`}
            value={hex}
            disabled={disabled}
            onChange={(event) => {
              setDraft(null);
              onChange(event.target.value);
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          />
        </span>
        <input
          id={id}
          value={shown}
          maxLength={64}
          placeholder={placeholder}
          disabled={disabled}
          spellCheck={false}
          aria-invalid={Boolean(error)}
          onChange={(event) => {
            setDraft(event.target.value);
            onChange(event.target.value);
          }}
          onBlur={() => setDraft(null)}
          className={`${inputClass} font-mono`}
        />
      </div>
      {hint && !error && <p className="mt-1.5 text-[11px] font-medium text-white/30">{hint}</p>}
      <FieldError message={error} />
    </div>
  );
}
