"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronLeft, faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { useT } from "@/components/i18n/I18nProvider";

const DRAG_START = 6;
const FADE = 56;
const EDGE = 8;

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function ArrowButton({ side, visible, onClick, controls }) {
  const left = side === "left";
  const t = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={left ? t("Scroll left") : t("Scroll right")}
      aria-controls={controls}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={`absolute top-[calc(50%-0.5rem)] z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#141416]/90 text-white/80 shadow-lg shadow-black/40 backdrop-blur transition-[opacity,background-color,color] duration-200 hover:bg-[#1f1f23] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60 motion-reduce:transition-none ${
        left ? "left-1" : "right-1"
      } ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      <FontAwesomeIcon icon={left ? faChevronLeft : faChevronRight} className="text-xs" />
    </button>
  );
}

export default function ScrollRail({ children, label, className = "" }) {
  const id = useId();
  const ref = useRef(null);
  const drag = useRef(null);
  const swallowClick = useRef(false);
  const [edges, setEdges] = useState({ start: false, end: false });
  const [dragging, setDragging] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const start = el.scrollLeft > EDGE;
    const end = el.scrollLeft < max - EDGE;
    setEdges((current) => (current.start === start && current.end === end ? current : { start, end }));
  }, []);

  useEffect(measure);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    el.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [measure]);

  const step = (direction) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(160, el.clientWidth * 0.8), behavior: reducedMotion() ? "auto" : "smooth" });
  };

  const onPointerDown = (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const el = ref.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    drag.current = { x: event.clientX, left: el.scrollLeft, pointer: event.pointerId, moved: false };
  };

  const onPointerMove = (event) => {
    const state = drag.current;
    const el = ref.current;
    if (!state || !el || event.pointerId !== state.pointer) return;
    const dx = event.clientX - state.x;
    if (!state.moved) {
      if (Math.abs(dx) < DRAG_START) return;
      state.moved = true;
      setDragging(true);
      el.setPointerCapture?.(event.pointerId);
    }
    el.scrollLeft = state.left - dx;
  };

  const endDrag = (event) => {
    const state = drag.current;
    if (!state || event.pointerId !== state.pointer) return;
    drag.current = null;
    if (state.moved) {
      swallowClick.current = true;
      ref.current?.releasePointerCapture?.(event.pointerId);
      setDragging(false);
      setTimeout(() => {
        swallowClick.current = false;
      }, 0);
    }
  };

  const onClickCapture = (event) => {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const mask = `linear-gradient(to right, ${edges.start ? "transparent" : "#000"} 0, #000 ${FADE}px, #000 calc(100% - ${FADE}px), ${edges.end ? "transparent" : "#000"} 100%)`;

  return (
    <div className={`relative min-w-0 ${className}`}>
      <div
        ref={ref}
        id={id}
        role="group"
        aria-label={label}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
        onDragStart={(event) => event.preventDefault()}
        style={{ maskImage: mask, WebkitMaskImage: mask }}
        className={`-mx-1 flex gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-px-1 px-1 pb-3 pt-1 ${
          dragging ? "cursor-grabbing select-none snap-none" : "snap-x snap-proximity sm:cursor-grab"
        }`}
      >
        {children}
      </div>
      <ArrowButton side="left" visible={edges.start} onClick={() => step(-1)} controls={id} />
      <ArrowButton side="right" visible={edges.end} onClick={() => step(1)} controls={id} />
    </div>
  );
}
