"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEye, faPlus, faTrash } from "@fortawesome/free-solid-svg-icons";

import { ColorField, FieldError, Segmented, TextField } from "@/components/theme-editor/Controls";
import { COLOR_FIELDS, newPalette, PALETTE_SWATCH } from "@/lib/theme-editor";
import { MAX_PALETTES } from "@/lib/theme-contract";
import { themePalettes } from "@/lib/theme-schema";

const SCHEMES = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
];

const smallButton =
  "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 text-xs font-bold text-white/70 transition-colors duration-200 hover:border-purple-500/40 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 disabled:cursor-not-allowed disabled:opacity-40";

function Swatch({ colors }) {
  return (
    <span aria-hidden="true" className="flex h-5 shrink-0 overflow-hidden rounded-md border border-white/15">
      {PALETTE_SWATCH.map((key) => (
        <span key={key} className="block h-full w-3" style={{ background: colors[key] }} />
      ))}
    </span>
  );
}

export default function Palettes({ theme, disabled, errors, previewPalette, onPreview, onChange }) {
  const extra = Array.isArray(theme.palettes) ? theme.palettes : [];
  const resolved = themePalettes(theme);
  const byId = new Map(resolved.map((palette) => [palette.id, palette]));
  const base = resolved[0];
  const error = (path) => errors[path];

  const setExtra = (next) => onChange(["palettes"], next.length ? next : undefined);
  const update = (index, key, value) => setExtra(extra.map((palette, position) => (position === index ? { ...palette, [key]: value } : palette)));
  const updateColor = (index, key, value) =>
    setExtra(
      extra.map((palette, position) => {
        if (position !== index) return palette;
        const colors = { ...(palette.colors ?? {}) };
        if (value) colors[key] = value;
        else delete colors[key];
        return { ...palette, colors };
      })
    );
  const remove = (index) => {
    const gone = extra[index]?.id;
    setExtra(extra.filter((_, position) => position !== index));
    if (gone && previewPalette === gone) onPreview("default");
  };
  const add = () => {
    const palette = newPalette(theme);
    setExtra([...extra, palette]);
    onPreview(palette.id);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[11px] font-medium text-white/40">
        Palettes are optional color sets a shop owner can switch between. Layout never changes with the palette. Empty colors use the default palette.
      </p>
      <div className="rounded-xl border border-white/10 p-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 text-xs font-bold text-white">
            <Swatch colors={base.colors} />
            <span className="truncate">{base.name}</span>
            <span className="font-mono text-[10px] text-white/35">default</span>
          </span>
          <button type="button" className={smallButton} aria-pressed={previewPalette === "default"} onClick={() => onPreview("default")}>
            <FontAwesomeIcon icon={faEye} className="text-[10px]" /> Preview
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="Name"
            value={theme.tokens?.palette?.name ?? ""}
            placeholder="Default"
            maxLength={40}
            disabled={disabled}
            error={error("tokens.palette.name")}
            onChange={(value) => onChange(["tokens", "palette", "name"], value || undefined)}
          />
          <Segmented
            label="Scheme"
            value={theme.tokens?.palette?.scheme ?? null}
            options={SCHEMES}
            disabled={disabled}
            onChange={(value) => onChange(["tokens", "palette", "scheme"], theme.tokens?.palette?.scheme === value ? undefined : value)}
          />
        </div>
      </div>

      {extra.map((palette, index) => {
        const shown = byId.get(palette.id) ?? base;
        const prefix = `palettes[${index}]`;
        return (
          <fieldset key={index} className="rounded-xl border border-white/10 p-3">
            <legend className="sr-only">{palette.name || `Palette ${index + 2}`}</legend>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-xs font-bold text-white">
                <Swatch colors={shown.colors} />
                <span className="truncate">{palette.name || "Untitled palette"}</span>
              </span>
              <span className="flex gap-1.5">
                <button type="button" className={smallButton} aria-pressed={previewPalette === palette.id} onClick={() => onPreview(palette.id)} disabled={!byId.has(palette.id)}>
                  <FontAwesomeIcon icon={faEye} className="text-[10px]" /> Preview
                </button>
                <button type="button" className={smallButton} onClick={() => remove(index)} disabled={disabled} aria-label={`Remove ${palette.name || "palette"}`}>
                  <FontAwesomeIcon icon={faTrash} className="text-[10px]" />
                </button>
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField label="Name" value={palette.name} maxLength={40} disabled={disabled} error={error(`${prefix}.name`)} onChange={(value) => update(index, "name", value)} />
              <TextField
                label="Id"
                value={palette.id}
                maxLength={24}
                disabled={disabled}
                hint="Lowercase letters, digits and hyphens"
                error={error(`${prefix}.id`)}
                onChange={(value) => {
                  const next = value.toLowerCase();
                  if (previewPalette === palette.id) onPreview(next);
                  update(index, "id", next);
                }}
              />
            </div>
            <div className="mt-3">
              <Segmented label="Scheme" value={palette.scheme} options={SCHEMES} disabled={disabled} error={error(`${prefix}.scheme`)} onChange={(value) => update(index, "scheme", value)} />
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-xs font-bold text-white/60 hover:text-white">Colors</summary>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {COLOR_FIELDS.map((field) => (
                  <ColorField
                    key={field.key}
                    label={field.label}
                    value={palette.colors?.[field.key] ?? ""}
                    placeholder={shown.colors[field.key]}
                    disabled={disabled}
                    error={error(`${prefix}.colors.${field.key}`)}
                    onChange={(value) => updateColor(index, field.key, value)}
                  />
                ))}
              </div>
            </details>
            <FieldError message={error(prefix)} />
          </fieldset>
        );
      })}

      <div className="flex items-center justify-between gap-3">
        <button type="button" className={smallButton} onClick={add} disabled={disabled || extra.length >= MAX_PALETTES}>
          <FontAwesomeIcon icon={faPlus} className="text-[10px]" /> Add palette
        </button>
        <span className="text-[11px] font-medium text-white/30">
          {extra.length} of {MAX_PALETTES} extra palettes
        </span>
      </div>
      <FieldError message={error("palettes")} />
    </div>
  );
}
