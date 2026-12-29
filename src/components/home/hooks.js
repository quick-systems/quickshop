"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

function subscribeQuery(query) {
  return (callback) => {
    const list = window.matchMedia(query);
    list.addEventListener("change", callback);
    return () => list.removeEventListener("change", callback);
  };
}

const subscribers = new Map();

/** A media query, false on the server and during hydration. */
export function useMedia(query, serverValue = false) {
  if (!subscribers.has(query)) subscribers.set(query, subscribeQuery(query));
  return useSyncExternalStore(subscribers.get(query), () => window.matchMedia(query).matches, () => serverValue);
}

export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");

/** Whether the element is near the viewport. Once true, stays true when `once` is set. */
export function useNear(ref, { margin = "200px", once = false } = {}) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setNear(entry.isIntersecting);
        if (entry.isIntersecting && once) observer.disconnect();
      },
      { rootMargin: margin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, margin, once]);
  return near;
}

/** The element's content box size, measured after mount. */
export function useSize(ref) {
  const [size, setSize] = useState(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry.contentRect;
      setSize((current) => (current && Math.abs(current.width - box.width) < 0.5 && Math.abs(current.height - box.height) < 0.5 ? current : { width: box.width, height: box.height }));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

// How far the mouse moves before a press on the row becomes a drag instead of a click.
const DRAG_FROM = 6;

/**
 * A row wider than its box: whether there is more on either side, a step for the arrows, dragging with the mouse, and
 * the element marked data-active="true" kept in view whenever `active` changes.
 */
export function useScrollRow(ref, active) {
  const drag = useRef(null);
  const [edges, setEdges] = useState({ overflows: false, before: false, after: false });

  useEffect(() => {
    const row = ref.current;
    if (!row) return undefined;
    const measure = () => {
      const room = row.scrollWidth - row.clientWidth;
      const next = { overflows: room > 1, before: row.scrollLeft > 1, after: row.scrollLeft < room - 1 };
      setEdges((current) => (Object.keys(next).every((key) => current[key] === next[key]) ? current : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    for (const child of row.children) observer.observe(child);
    row.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, [ref]);

  // Scrolls the row itself: scrollIntoView would move the page too.
  const scrollTo = useCallback(
    (left) => ref.current?.scrollTo({ left, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }),
    [ref],
  );

  useEffect(() => {
    const row = ref.current;
    const item = row?.querySelector('[data-active="true"]');
    // Centered, but never past its own start: the row can be narrower than the item before the phone layout applies.
    if (item) scrollTo(Math.min(item.offsetLeft, item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2));
  }, [ref, active, scrollTo]);

  const handlers = {
    onPointerDown: (event) => {
      drag.current = event.pointerType === "mouse" && event.button === 0 ? { x: event.clientX, left: ref.current.scrollLeft, moved: false } : null;
    },
    onPointerMove: (event) => {
      const start = drag.current;
      if (!start || !(event.buttons & 1)) return;
      const by = event.clientX - start.x;
      if (!start.moved) {
        if (Math.abs(by) < DRAG_FROM) return;
        start.moved = true;
        ref.current.setPointerCapture(event.pointerId);
      }
      ref.current.scrollLeft = start.left - by;
    },
    onClickCapture: (event) => {
      if (!drag.current?.moved) return;
      event.preventDefault();
      event.stopPropagation();
      drag.current = null;
    },
    onDragStart: (event) => event.preventDefault(),
  };

  return { handlers, ...edges, step: (direction) => scrollTo(ref.current.scrollLeft + direction * ref.current.clientWidth * 0.7) };
}
