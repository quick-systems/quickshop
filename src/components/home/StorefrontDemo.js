"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faDesktop, faLock, faMobileScreen } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { livePreviewPath } from "@/lib/gallery";

const DESKTOP = { width: 1440, height: 1000 };
const PHONE = { width: 390, height: 780 };

function Swatch({ palette, active, onClick, name }) {
  const s = palette.swatch ?? {};
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${name} palette`}
      title={palette.name}
      className={`qs-press relative grid h-7 w-7 cursor-pointer grid-cols-2 overflow-hidden rounded-full border transition-[transform,border-color,box-shadow] duration-300 ${
        active ? "scale-110 border-white shadow-[0_0_0_3px_rgba(168,85,247,0.45)]" : "border-white/20 hover:scale-105 hover:border-white/50"
      } ${focusRing}`}
    >
      {[s.bg, s.card, s.accent, s.accent2].map((color, index) => (
        <span key={index} className="block" style={{ background: color }} />
      ))}
    </button>
  );
}

function useNear(ref) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return near;
}

function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

export default function StorefrontDemo({ themes }) {
  const list = Array.isArray(themes) ? themes : [];
  const [themeId, setThemeId] = useState(list[0]?.id ?? null);
  const [palette, setPalette] = useState("default");
  const [device, setDevice] = useState("desktop");
  const [frames, setFrames] = useState([]);
  const stage = useRef(null);
  const near = useNear(stage);
  const width = useWidth(stage);
  const seq = useRef(0);

  const theme = list.find((item) => item.id === themeId) ?? list[0] ?? null;
  const src = theme ? livePreviewPath(theme.id, palette) : null;
  const narrow = width > 0 && width < 640;
  const mode = narrow ? "phone" : device;

  useEffect(() => {
    if (!near || !src) return;
    setFrames((current) => {
      if (current.at(-1)?.src === src) return current;
      seq.current += 1;
      return [...current.filter((frame) => frame.ready).slice(-1), { key: seq.current, src, ready: false }];
    });
  }, [near, src]);

  const onLoad = useCallback((key) => {
    setFrames((current) => current.map((frame) => (frame.key === key ? { ...frame, ready: true } : frame)));
  }, []);

  // Keep the old store under the new one until the crossfade is over, then drop it.
  const newest = frames.at(-1);
  useEffect(() => {
    if (!newest?.ready || frames.length < 2) return undefined;
    const timer = window.setTimeout(() => setFrames((current) => current.filter((frame) => frame.key >= newest.key)), 600);
    return () => window.clearTimeout(timer);
  }, [newest, frames.length]);

  const chooseTheme = (id) => {
    setThemeId(id);
    setPalette("default");
  };

  const size = mode === "phone" ? PHONE : DESKTOP;
  const stageHeight = mode === "phone" ? Math.min(640, Math.max(520, width * 1.3)) : width * (DESKTOP.height / DESKTOP.width);
  const scale = width
    ? mode === "phone"
      ? Math.min(1, (stageHeight - 40) / PHONE.height)
      : width / DESKTOP.width
    : 0;
  const loading = !frames.some((frame) => frame.ready) || frames.at(-1)?.ready === false;

  if (!theme) return null;

  return (
    <div className="relative">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">Theme</p>
          <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="group" aria-label="Theme">
            {list.map((item) => {
              const active = item.id === theme.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => chooseTheme(item.id)}
                  aria-pressed={active}
                  className={`qs-press inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors duration-300 ${
                    active ? "border-purple-400/60 bg-purple-500/15 text-white" : "border-white/10 bg-white/[0.03] text-white/55 hover:border-white/25 hover:text-white"
                  } ${focusRing}`}
                >
                  {item.name}
                  {item.proOnly && <span className="rounded bg-purple-500/25 px-1.5 py-px font-mono text-[9px] font-bold uppercase tracking-wider text-purple-200">Pro</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-4">
          {theme.palettes.length > 1 && (
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">Palette</p>
              <div className="mt-2 flex items-center gap-2" role="group" aria-label="Palette">
                {theme.palettes.map((item) => (
                  <Swatch key={item.id} palette={item} name={item.name} active={palette === item.id} onClick={() => setPalette(item.id)} />
                ))}
              </div>
            </div>
          )}
          <div className="hidden sm:block">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">Device</p>
            <div className="relative mt-2 inline-flex rounded-full border border-white/10 bg-white/[0.03] p-0.5" role="group" aria-label="Device">
              <span
                aria-hidden="true"
                className="qs-indicator rounded-full bg-white/10"
                style={{ "--w": "2.25rem", "--x": device === "phone" ? "calc(2.25rem + 2px)" : "2px", "--top": "2px", "--h": "calc(100% - 4px)" }}
              />
              {[
                { id: "desktop", icon: faDesktop, label: "Desktop" },
                { id: "phone", icon: faMobileScreen, label: "Phone" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDevice(item.id)}
                  aria-pressed={device === item.id}
                  aria-label={item.label}
                  className={`relative flex h-8 w-9 cursor-pointer items-center justify-center rounded-full text-sm transition-colors duration-300 ${device === item.id ? "text-white" : "text-white/40 hover:text-white/80"} ${focusRing}`}
                >
                  <FontAwesomeIcon icon={item.icon} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="qs-panel mt-6 overflow-hidden p-0">
        <div className="flex items-center gap-3 border-b border-white/[0.06] bg-white/[0.02] px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          </span>
          <span className="mx-auto flex min-w-0 items-center gap-2 truncate rounded-md border border-white/[0.06] bg-black/40 px-3 py-1 font-mono text-[11px] text-white/45">
            <FontAwesomeIcon icon={faLock} className="text-[9px] text-emerald-400/80" aria-hidden="true" />
            <span className="truncate">{theme.name} · live preview</span>
          </span>
          {src && (
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold text-white/50 transition-colors hover:bg-white/5 hover:text-white ${focusRing}`}
            >
              <span className="hidden sm:inline">Open</span>
              <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-[10px]" aria-hidden="true" />
              <span className="sr-only">the live preview in a new tab</span>
            </a>
          )}
        </div>

        <div
          ref={stage}
          className="relative w-full overflow-hidden bg-[#08080b] transition-[height] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ height: width ? `${stageHeight}px` : undefined, aspectRatio: width ? undefined : "16 / 10" }}
        >
          <div
            className={`absolute left-1/2 top-1/2 origin-center transition-[width,height,border-radius,box-shadow] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              mode === "phone" ? "overflow-hidden rounded-[2.6rem] border-[10px] border-[#1c1c22] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]" : ""
            }`}
            style={{
              width: size.width + (mode === "phone" ? 20 : 0),
              height: size.height + (mode === "phone" ? 20 : 0),
              transform: `translate(-50%, -50%) scale(${scale || 0.0001})`,
            }}
          >
            {frames.map((frame, index) => (
              <iframe
                key={frame.key}
                src={frame.src}
                title={`${theme.name} theme, live storefront preview`}
                onLoad={() => onLoad(frame.key)}
                tabIndex={index === frames.length - 1 ? 0 : -1}
                aria-hidden={index === frames.length - 1 ? undefined : true}
                className={`absolute inset-0 h-full w-full border-0 bg-[#0b0b0f] transition-opacity duration-500 ${frame.ready && index === frames.length - 1 ? "opacity-100" : index === frames.length - 1 ? "opacity-0" : "opacity-100"}`}
                style={{ width: size.width, height: size.height }}
              />
            ))}
          </div>

          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-500 ${loading ? "opacity-100" : "opacity-0"}`}
          >
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-black/60 px-5 py-4 backdrop-blur-md">
              <span className="loader" />
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/50">Loading {theme.name}</span>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-4 text-center text-sm font-medium text-white/40">
        The real storefront with the demo catalog. Browse and fill the cart; checkout is switched off in previews.
      </p>
    </div>
  );
}
