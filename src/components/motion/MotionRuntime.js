"use client";

import { useEffect } from "react";

const REVEAL = "[data-reveal]:not([data-shown]), [data-reveal-stagger]:not([data-shown])";
const SCROLLED = "[data-scroll]";
const SETTLE_MS = 2000;

function show(node) {
  node.setAttribute("data-shown", "");
  window.setTimeout(() => node.setAttribute("data-settled", ""), SETTLE_MS);
}

/**
 * One observer for every reveal on the page, one scroll listener for every scroll-linked element and one pointer
 * listener for every spotlight and tilt, so the attributes in motion.css work in server components without a client
 * component each. Nothing here renders: it only writes attributes and custom properties.
 */
export default function MotionRuntime() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          show(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );

    // data-scroll elements get --vp: 0 while their top is below the viewport, 1 once their bottom has left it at
    // the top. Only the ones near the viewport are measured, at most once a frame, all reads before any write.
    // Under reduced motion --vp is never set, and the CSS falls back to the finished state.
    const near = new Set();
    let measureFrame = 0;
    const measure = () => {
      measureFrame = 0;
      const height = window.innerHeight;
      const nodes = Array.from(near);
      const values = nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return Math.min(1, Math.max(0, (height - rect.top) / (height + rect.height)));
      });
      nodes.forEach((node, index) => node.style.setProperty("--vp", values[index].toFixed(4)));
    };
    const queueMeasure = () => {
      if (!measureFrame && near.size) measureFrame = requestAnimationFrame(measure);
    };
    const proximity = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // A node that leaves is measured once more, so it rests at 0 or 1 and not where the last frame left it.
          near.add(entry.target);
          if (!entry.isIntersecting) {
            measure();
            near.delete(entry.target);
          }
        }
        queueMeasure();
      },
      { rootMargin: "25% 0px 25% 0px" },
    );

    // Per run, so a remount (Strict Mode, Fast Refresh) watches every node again.
    const watched = new WeakSet();
    const scrolled = new WeakSet();
    const scan = () => {
      if (!reduced.matches) {
        for (const node of document.querySelectorAll(SCROLLED)) {
          if (scrolled.has(node)) continue;
          scrolled.add(node);
          proximity.observe(node);
        }
      }
      for (const node of document.querySelectorAll(REVEAL)) {
        if (watched.has(node)) continue;
        watched.add(node);
        if (node.hasAttribute("data-reveal-stagger")) {
          Array.from(node.children).forEach((child, index) => child.style.setProperty("--i", String(Math.min(index, 12))));
        }
        if (reduced.matches) show(node);
        else observer.observe(node);
      }
    };

    let queued = 0;
    const queueScan = () => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        scan();
      });
    };

    scan();
    const mutations = new MutationObserver(queueScan);
    mutations.observe(document.body, { childList: true, subtree: true });

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let tilted = null;
    let frame = 0;
    let last = null;

    const untilt = () => {
      if (!tilted) return;
      tilted.style.setProperty("--rx", "0deg");
      tilted.style.setProperty("--ry", "0deg");
      tilted = null;
    };

    const apply = () => {
      frame = 0;
      const event = last;
      if (!event) return;
      const target = event.target instanceof Element ? event.target : null;

      const spot = target?.closest("[data-spotlight]");
      if (spot) {
        const rect = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", `${event.clientX - rect.left}px`);
        spot.style.setProperty("--my", `${event.clientY - rect.top}px`);
      }

      const tilt = reduced.matches ? null : target?.closest("[data-tilt]");
      if (tilt !== tilted) untilt();
      if (tilt) {
        const rect = tilt.getBoundingClientRect();
        const strength = Number(tilt.getAttribute("data-tilt")) || 4;
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        tilt.style.setProperty("--ry", `${(x * strength).toFixed(2)}deg`);
        tilt.style.setProperty("--rx", `${(-y * strength).toFixed(2)}deg`);
        tilted = tilt;
      }
    };

    const onMove = (event) => {
      if (!fine.matches) return;
      last = event;
      if (!frame) frame = requestAnimationFrame(apply);
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", untilt);
    window.addEventListener("scroll", queueMeasure, { passive: true });
    window.addEventListener("resize", queueMeasure, { passive: true });

    return () => {
      observer.disconnect();
      proximity.disconnect();
      cancelAnimationFrame(measureFrame);
      window.removeEventListener("scroll", queueMeasure);
      window.removeEventListener("resize", queueMeasure);
      mutations.disconnect();
      cancelAnimationFrame(queued);
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", untilt);
    };
  }, []);

  return null;
}
