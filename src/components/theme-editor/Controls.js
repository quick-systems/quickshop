"use client";

import { useId, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";

import ColorPicker from "@/components/ui/ColorPicker";
import { Switch, chipClass, fieldLabel, focusRing, inputBase } from "@/components/dash/ui";

export const inputClass = `${inputBase} disabled:cursor-not-allowed disabled:opacity-50`;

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
    <div className="border-b border-white/10" data-group={id} data-title={title}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full cursor-pointer items-center gap-3 px-5 py-4 text-left text-sm font-bold text-white outline-none transition-colors duration-200 hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/60"
        >
          {icon && <FontAwesomeIcon icon={icon} className="w-4 text-xs text-purple-500" />}
          <span className="flex-1">{title}</span>
          {badge}
          <FontAwesomeIcon icon={faChevronDown} className={`text-[10px] text-white/40 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
        </button>
      </h3>
      <div id={panelId} hidden={!open} data-group-panel="" className="flex flex-col gap-5 px-5 pb-6">
        {children}
      </div>
    </div>
  );
}

export function Field({ label, hint, error, children, htmlFor }) {
  return (
    <div data-field={label}>
      <label htmlFor={htmlFor} className={`mb-1.5 block ${fieldLabel}`}>
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-[11px] font-medium text-white/30">{hint}</p>}
      <FieldError message={error} />
    </div>
  );
}

export function Segmented({ label, value, options, onChange, disabled, error, hint }) {
  const labelId = useId();
  return (
    <div data-field={label}>
      <p id={labelId} className={`mb-1.5 ${fieldLabel}`}>
        {label}
      </p>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const optionValue = typeof option === "object" ? option.value : option;
          const optionLabel = typeof option === "object" ? option.label : String(option);
          const active = optionValue === value;
          return (
            <button key={String(optionValue)} type="button" disabled={disabled} aria-pressed={active} onClick={() => onChange(optionValue)} className={`${chipClass(active)} capitalize`}>
              {optionLabel}
            </button>
          );
        })}
      </div>
      {hint ? <p className="mt-1 text-[11px] leading-snug text-white/40">{hint}</p> : null}
      <FieldError message={error} />
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange, disabled }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4" data-field={label}>
      <div>
        <label htmlFor={id} className={fieldLabel}>
          {label}
        </label>
        {hint && <p className="mt-0.5 text-[11px] font-medium text-white/30">{hint}</p>}
      </div>
      <Switch id={id} checked={checked} onChange={onChange} disabled={disabled} />
    </div>
  );
}

export function Range({ label, value, min, max, step = 1, unit = "", onChange, disabled, error, format, hint }) {
  const id = useId();
  const shown = format ? format(value) : `${value}${unit}`;
  return (
    <div data-field={label}>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className={fieldLabel}>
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
      {hint ? <p className="mt-1 text-[11px] leading-snug text-white/40">{hint}</p> : null}
      <FieldError message={error} />
    </div>
  );
}

export function Select({ label, value, options, onChange, disabled, error }) {
  const id = useId();
  return (
    <Field label={label} error={error} htmlFor={id}>
      <select id={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} className={`${inputClass} cursor-pointer pr-9`}>
        {options.map((option) => (
          <option key={String(option.value)} value={option.value}>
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

export function ColorField({ label, value, onChange, disabled, error, placeholder, hint, defaultValue, contrastWith, contrastLabel, contrastMin }) {
  return (
    <div data-field={label}>
      <ColorPicker
        label={label}
        value={value}
        onChange={onChange}
        disabled={disabled}
        error={error}
        placeholder={placeholder}
        hint={hint}
        defaultValue={defaultValue}
        contrastWith={contrastWith}
        contrastLabel={contrastLabel}
        contrastMin={contrastMin}
        alpha
        recentKey="theme-editor"
      />
    </div>
  );
}
