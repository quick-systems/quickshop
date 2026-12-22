"use client";

import { useCallback, useRef, useState } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faExpand } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { useNear, useSize } from "@/components/home/hooks";
import { DESKTOP, showcasePath } from "@/components/home/store-frame";
import { StoreFrame, StoreViewer } from "@/components/home/StoreFrame";

/**
 * The real demo storefront in a fixed 16:10 box. The box has its size before anything loads, so
 * nothing below it moves (no layout shift); the theme's screenshot shows first and the store
 * itself loads only when the box comes near the screen, so it never competes with the page's
 * largest paint. The button opens the store full screen, where it can be clicked through.
 */
export default function LiveDemo({ themes, locale = "en", t }) {
  const boxRef = useRef(null);
  const near = useNear(boxRef, { margin: "300px", once: true });
  const size = useSize(boxRef);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const theme = themes[index] ?? null;
  const src = theme ? showcasePath(locale, theme.id) : null;
  const scale = size ? size.width / DESKTOP.width : 0;
  const poster = theme?.shots?.hero ?? null;

  return (
    <figure className="mx-auto w-full max-w-5xl" data-reveal="fade">
      <div className="qs-card overflow-hidden rounded-[22px] p-2 sm:p-3">
        <div className="flex h-9 items-center gap-2 px-2">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          </span>
          <p className="min-w-0 flex-1 truncate text-center font-mono text-[11px] text-white/40">{t.label}</p>
          {src && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[11px] font-semibold text-purple-200 hover:bg-white/[0.06] hover:text-white ${focusRing}`}
            >
              <FontAwesomeIcon icon={faExpand} className="text-[10px]" aria-hidden="true" />
              {t.open}
            </button>
          )}
        </div>
        <div ref={boxRef} className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#0a0a0d]">
          {poster && (
            <Image
              src={poster.url}
              alt={t.poster.replace("{theme}", theme.name)}
              fill
              sizes="(min-width: 1024px) 1000px, 100vw"
              className={`object-cover object-top transition-opacity duration-500 ${loaded ? "opacity-0" : "opacity-100"}`}
            />
          )}
          {!poster && !loaded && <div className="absolute inset-0 animate-pulse bg-white/[0.03]" aria-hidden="true" />}
          {src && near && scale > 0 && (
            <StoreFrame
              key={src}
              src={src}
              title={t.frame.replace("{theme}", theme.name)}
              width={DESKTOP.width}
              height={Math.round(size.height / scale)}
              scale={scale}
              interactive={false}
              onStore={(store) => setLoaded(Boolean(store))}
              className={`transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
            />
          )}
        </div>
      </div>
      {themes.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2" role="group" aria-label={t.themes}>
          {themes.map((item, k) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={k === index}
              onClick={() => {
                setLoaded(false);
                setIndex(k);
              }}
              className={`h-8 cursor-pointer rounded-full px-3 text-[12px] font-semibold transition-colors ${k === index ? "bg-white text-black" : "bg-white/[0.04] text-white/60 ring-1 ring-white/10 hover:text-white"} ${focusRing}`}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}
      <figcaption className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[13px] font-medium text-white/40">
        {t.caption}
        {src && (
          <a href={src} target="_blank" rel="noopener noreferrer nofollow" className={`inline-flex items-center gap-1 rounded text-purple-300 hover:text-white ${focusRing}`}>
            {t.newTab}
            <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-[10px]" aria-hidden="true" />
          </a>
        )}
      </figcaption>
      <StoreViewer open={open} onClose={close} src={src} title={t.label} closeLabel={t.close} newTabLabel={t.newTab} />
    </figure>
  );
}
