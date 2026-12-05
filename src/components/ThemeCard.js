"use client";

import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faImages, faLock } from "@fortawesome/free-solid-svg-icons";

import { Badge } from "@/components/dash/ui";
import PaletteSwatches from "@/components/PaletteSwatches";
import { PreviewImage } from "@/components/PreviewGallery";
import { coverPreview, galleryScenes, themeBadges, themeTags } from "@/lib/theme-catalog";

export default function ThemeCard({ theme, inUse = 0, index = 0 }) {
  if (!theme) return null;
  const cover = coverPreview(theme);
  const scenes = galleryScenes(theme).length;
  const badges = themeBadges(theme, inUse);
  const author = theme.author || theme.data?.author || "Community";
  const tags = themeTags(theme).slice(0, 3);

  return (
    <Link
      href={`/app/themes/${encodeURIComponent(theme.id)}/install`}
      aria-label={`${theme.name} by ${author}${theme.locked ? ", needs Pro" : ""}${inUse ? ", in use" : ""}`}
      style={{ "--i": Math.min(index, 12) }}
      className={`qs-rise group flex flex-col overflow-hidden rounded-2xl border bg-[#0d0d0f] outline-none transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_40px_-18px_rgba(168,85,247,0.45)] focus-visible:ring-2 focus-visible:ring-purple-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        inUse ? "border-emerald-500/30 hover:border-emerald-400/60" : theme.proOnly ? "border-purple-500/30 hover:border-purple-500/70" : "border-white/10 hover:border-purple-500/40"
      }`}
    >
      <div className="relative">
        <PreviewImage
          item={cover}
          alt={cover ? `${theme.name}: ${cover.label}` : ""}
          eager={index < 3}
          sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
          className="transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          frameClassName="border-b border-white/10"
        />
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {badges.map((badge) => (
            <span key={badge.key} className="rounded-full bg-black/75 backdrop-blur-md">
              <Badge tone={badge.tone}>
                {badge.key === "locked" && <FontAwesomeIcon icon={faLock} className="text-[8px]" />}
                {badge.label}
              </Badge>
            </span>
          ))}
        </div>
        {scenes > 1 && (
          <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-2.5 py-1 text-[10px] font-bold text-white/70 backdrop-blur-md">
            <FontAwesomeIcon icon={faImages} className="text-[9px]" />
            {scenes} scenes
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate font-bold text-white">{theme.name}</p>
          {theme.data?.version && <span className="shrink-0 font-mono text-[10px] text-white/30">v{theme.data.version}</span>}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate font-mono text-xs text-white/35">{author}</p>
          <PaletteSwatches palettes={theme.palettes} className="shrink-0" />
        </div>
        <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm font-medium text-white/50">{theme.data?.description || "No description yet."}</p>
        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span key={tag} className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[10px] text-white/45">
                #{tag}
              </span>
            ))}
          </div>
        )}
        <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-sm font-bold">
          <span className={theme.locked ? "text-amber-300/80" : inUse ? "text-emerald-300/90" : "text-purple-300"}>
            {theme.locked ? "Preview, needs Pro" : inUse ? "Manage install" : "Preview and install"}
          </span>
          <FontAwesomeIcon icon={faArrowRight} className="text-xs text-white/40 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-white motion-reduce:transition-none" />
        </div>
      </div>
    </Link>
  );
}

export function ThemeCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d0f]" aria-hidden="true">
      <div className="skeleton aspect-[16/10] w-full rounded-none" />
      <div className="p-5">
        <div className="skeleton h-4 w-32" />
        <div className="skeleton mt-2 h-3 w-20" />
        <div className="skeleton mt-4 h-3 w-full" />
        <div className="skeleton mt-2 h-3 w-3/4" />
        <div className="skeleton mt-6 h-4 w-28" />
      </div>
    </div>
  );
}
