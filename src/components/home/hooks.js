"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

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

function subscribeVisibility(callback) {
  document.addEventListener("visibilitychange", callback);
  return () => document.removeEventListener("visibilitychange", callback);
}

/** Whether the tab is in the background, so loops can stop. */
export function useDocumentHidden() {
  return useSyncExternalStore(subscribeVisibility, () => document.visibilityState === "hidden", () => false);
}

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
