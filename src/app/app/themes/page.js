"use client";

import { useSession, signIn } from "next-auth/react";
import ThemeCard from "@/components/ThemeCard";
import React, { useEffect, useState, useRef } from "react";

export default function Themes() {
  const { data: session, status } = useSession();
  const [visibleThemes, setVisibleThemes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const loadMoreRef = useRef(null);

  const [showTitle, setShowTitle] = useState(false);
  const [showThemes, setShowThemes] = useState(false);

  const INITIAL_LOAD = 8;
  const LOAD_MORE = 4;

  useEffect(() => {
    if (visibleThemes.length > 0) {
      requestAnimationFrame(() => {
        setTimeout(() => setShowTitle(true), 100);
        setTimeout(() => setShowThemes(true), 300);
      });
    }
  }, [visibleThemes]);

  const fetchingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const offsetRef = useRef(1);

  const stopLoadingMore = () => {
    hasMoreRef.current = false;
    setHasMore(false);
  };

  const loadThemes = async (count) => {
    if (fetchingRef.current || !hasMoreRef.current) return;
    fetchingRef.current = true;
    setLoading(true);

    const start = offsetRef.current;
    const end = start + count - 1;

    try {
      const res = await fetch("/api/themes");
      if (!res.ok) throw new Error("Failed to fetch themes");
      const data = await res.json();

      if (!data.error && Array.isArray(data.themes) && data.themes.length > 0) {
        setVisibleThemes(prev => {
          const known = new Set(prev);
          return [...prev, ...data.themes.map(t => t.id).filter(id => !known.has(id))];
        });

        offsetRef.current = end + 1;
        if (data.themes.length < count) stopLoadingMore();
      } else {
        stopLoadingMore();
      }
    } catch (error) {
      console.error(error);
      stopLoadingMore();
    }

    setLoading(false);
    fetchingRef.current = false;
  };

  useEffect(() => {
    if (status === "unauthenticated") {
      signIn("discord", { callbackUrl: "/app/themes" });
    }
  }, [status]);

  useEffect(() => {
    if (status === "authenticated") {
      loadThemes(INITIAL_LOAD);
    }
  }, [status]);

  useEffect(() => {
    if (!hasMore) return;

    const sentinel = loadMoreRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadThemes(LOAD_MORE);
      },
      { root: null, rootMargin: "200px", threshold: 0 }
    );

    observer.observe(sentinel);
    return () => observer.unobserve(sentinel);
  }, [loading, hasMore]);

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="flex flex-col items-center justify-center h-screen md:pl-72">
        {status === "unauthenticated" && <p className="text-gray-400 mt-2">Redirecting to Discord login...</p>}
      </div>
    );
  }

  return (
    <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
      <div
        className={`mx-auto w-full max-w-5xl transition-[opacity,transform] duration-500 ${
          showTitle ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <div>
          <p className="font-mono text-xs tracking-[0.3em] text-purple-500">THEMES</p>
          <h1 className="mt-3 text-3xl font-black text-white">Themes store</h1>
          <p className="mt-2 max-w-xl text-sm font-medium text-white/40">
            Themes are fetched every 24 hours from our{" "}
            <a
              href="https://github.com/quick-systems/quickshop-themes"
              target="_blank"
              className="font-bold text-purple-500 transition-colors duration-200 hover:text-white"
            >
              GitHub repo
            </a>
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleThemes.map(id => (
            <ThemeCard key={id} id={id} />
          ))}
        </div>
        <div ref={loadMoreRef} className="flex justify-center py-8">
          {loading && <span className="text-sm font-medium text-white/40">Loading more themes...</span>}
          {!hasMore && <span className="text-sm font-medium text-white/25">No more themes</span>}
        </div>
      </div>
    </div>
  );
}
