"use client";

import Image from "next/image";

import Link from "next/link";
import React, { useEffect, useState } from "react";

export default function ThemeCard({ id }) {
  const [theme, setTheme] = useState(null);
  const [previewError, setPreviewError] = useState(false);

  useEffect(() => {
    async function fetchTheme() {
      try {
        const res = await fetch(`/api/themes/${id}`);
        if (!res.ok) throw new Error("Failed to fetch theme");
        const data = await res.json();
        if (!data.error) {
          setTheme(data.theme);
        }
      } catch (error) {
        console.error(error);
      }
    }
    fetchTheme();
  }, [id]);

  if (!theme) {
    return (
      <div className="animate-pulse rounded-2xl border border-white/10 bg-[#0d0d0f] p-5">
        <div className="h-5 w-32 rounded bg-white/5"></div>
        <div className="mt-2 h-3 w-24 rounded bg-white/5"></div>
        <div className="mt-4 aspect-video w-full rounded-xl bg-white/5"></div>
        <div className="mt-4 h-10 w-full rounded-xl bg-white/5"></div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col rounded-2xl border bg-[#0d0d0f] p-5 transition-colors duration-200 ${
        theme.proOnly ? "border-purple-500/40 hover:border-purple-500" : "border-white/10 hover:border-purple-500/40"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-bold text-white">{theme.name}</p>
        {theme.proOnly && (
          <span className="shrink-0 rounded-full border border-purple-500/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-purple-500">
            Pro
          </span>
        )}
      </div>
      <p className="mt-1 font-mono text-xs text-white/30">
        {theme.author || theme.data?.author || "Community"}
      </p>

      <div className="mt-4 flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/5">
        {!previewError && theme.image ? (
          <Image unoptimized width={640} height={360}
            src={theme.image}
            alt={`${theme.name} preview`}
            className="h-full w-full object-cover"
            onError={() => setPreviewError(true)}
          />
        ) : (
          <span className="text-xs font-medium text-white/25">No preview</span>
        )}
      </div>

      <p className="mt-4 line-clamp-2 text-sm font-medium text-white/50">{theme.data?.description}</p>

      <div className="mt-auto pt-5">
        <Link
          href={`/app/themes/${id}/install`}
          className="flex w-full items-center justify-center rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
        >
          Install
        </Link>
      </div>
    </div>
  );
}
