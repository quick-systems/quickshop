"use client";

import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMagnifyingGlass, faPaintbrush, faPaperPlane, faPalette, faXmark } from "@fortawesome/free-solid-svg-icons";

import ThemeCard, { ThemeCardSkeleton } from "@/components/ThemeCard";
import { EmptyState, ErrorState, PageHeader, RedirectingNotice, focusRing, pageClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import { MAX_QUERY, PLAN_FILTERS, THEME_SORTS, filterThemes, inUseCounts, sortThemes, tagCloud } from "@/lib/theme-catalog";

const chip = (active) =>
  `inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold transition-colors duration-200 ${focusRing} ${
    active ? "border-purple-500/60 bg-purple-500/15 text-white" : "border-white/10 bg-white/5 text-white/55 hover:border-white/25 hover:text-white"
  }`;

export default function Themes() {
  const { status } = useSession();
  const [themes, setThemes] = useState([]);
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [plan, setPlan] = useState("all");
  const [tag, setTag] = useState("");
  const [inUseOnly, setInUseOnly] = useState(false);
  const [sort, setSort] = useState("featured");

  useEffect(() => {
    if (status === "unauthenticated") signIn("discord", { callbackUrl: "/app/themes" });
  }, [status]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    Promise.all([fetch("/api/themes", { cache: "no-store" }), fetch("/api/shops", { cache: "no-store" }).catch(() => null)])
      .then(async ([themesRes, shopsRes]) => {
        const data = await themesRes.json().catch(() => ({}));
        if (!themesRes.ok || data.error || !Array.isArray(data.themes)) throw new Error("themes");
        const shopData = shopsRes ? await shopsRes.json().catch(() => ({})) : {};
        if (!active) return;
        setThemes(data.themes);
        setShops(Array.isArray(shopData.shops) ? shopData.shops : []);
        setError(null);
      })
      .catch(() => active && setError("The theme store could not be loaded. Check your connection and try again."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [status, attempt]);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  const inUse = useMemo(() => inUseCounts(shops), [shops]);
  const tags = useMemo(() => tagCloud(themes, 10), [themes]);
  const visible = useMemo(() => sortThemes(filterThemes(themes, { query, plan, tag, inUseOnly }, inUse), sort, inUse), [themes, query, plan, tag, inUseOnly, sort, inUse]);
  const filtered = Boolean(query.trim() || plan !== "all" || tag || inUseOnly);
  const proCount = themes.filter((theme) => theme.proOnly).length;
  const usedCount = themes.filter((theme) => inUse.get(theme.id) > 0).length;

  const clearFilters = () => {
    setQuery("");
    setPlan("all");
    setTag("");
    setInUseOnly(false);
  };

  if (status !== "authenticated") return <RedirectingNotice status={status} />;

  return (
    <div className={pageClass}>
      <div className="mx-auto w-full max-w-6xl">
        <PageHeader
          eyebrow="THEMES"
          title="Theme store"
          description={
            <>
              Pick a look for your storefront. Every theme is reviewed and published from the{" "}
              <a
                href="https://github.com/quick-systems/quickshop-themes"
                target="_blank"
                rel="noopener noreferrer"
                className={`rounded font-bold text-purple-400 transition-colors duration-200 hover:text-white ${focusRing}`}
              >
                themes repository
              </a>
              . Open a theme to see every preview and install it on a shop you own.
            </>
          }
          actions={
            <>
              <Link href="/app/themes/submissions" className={secondaryButton}>
                <FontAwesomeIcon icon={faPaperPlane} className="text-xs" />
                My submissions
              </Link>
              <Link href="/app/themes/editor" className={primaryButton}>
                <FontAwesomeIcon icon={faPaintbrush} className="text-xs" />
                Design your own
              </Link>
            </>
          }
        />

        <section aria-label="Search and filters" className="qs-rise mt-8 rounded-2xl border border-white/10 bg-[#0d0d0f] p-4 sm:p-5" style={{ "--i": 1 }}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Search themes</span>
              <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-white/30" />
              <input
                type="search"
                value={query}
                maxLength={MAX_QUERY}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name, author, style or tag"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-3 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/60 focus-visible:ring-2 focus-visible:ring-purple-500/30"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Plan" className="flex rounded-xl border border-white/10 bg-white/5 p-1">
                {PLAN_FILTERS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={plan === option.value}
                    onClick={() => setPlan(option.value)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-colors duration-200 ${focusRing} ${
                      plan === option.value ? "bg-purple text-white" : "text-white/50 hover:text-white"
                    }`}
                  >
                    {option.label}
                    {option.value === "pro" && proCount > 0 ? <span className="ml-1 text-white/40">{proCount}</span> : null}
                  </button>
                ))}
              </div>
              <button type="button" aria-pressed={inUseOnly} onClick={() => setInUseOnly((value) => !value)} disabled={!usedCount} className={`${chip(inUseOnly)} disabled:cursor-not-allowed disabled:opacity-40`}>
                In use{usedCount ? <span className="text-white/40">{usedCount}</span> : null}
              </button>
              <label className="relative">
                <span className="sr-only">Sort themes</span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                  className="cursor-pointer appearance-none rounded-xl border border-white/10 bg-white/5 py-2 pl-3 pr-8 text-xs font-bold text-white/70 outline-none transition-colors duration-200 hover:border-white/25 focus:border-purple-500/60"
                >
                  {THEME_SORTS.map((option) => (
                    <option key={option.value} value={option.value} className="bg-[#0d0d0f]">
                      {option.label}
                    </option>
                  ))}
                </select>
                <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/40">
                  &#9662;
                </span>
              </label>
            </div>
          </div>
          {tags.length > 0 && (
            <div role="group" aria-label="Tags" className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
              {tags.map(({ tag: value, count }) => (
                <button key={value} type="button" aria-pressed={tag === value} onClick={() => setTag((current) => (current === value ? "" : value))} className={chip(tag === value)}>
                  #{value}
                  <span className="text-white/35">{count}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <div className="mt-6 flex min-h-[28px] flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-white/40" aria-live="polite">
            {loading ? "Loading themes..." : error ? "" : `${visible.length} of ${themes.length} theme${themes.length === 1 ? "" : "s"}`}
          </p>
          {filtered && !loading && (
            <button type="button" onClick={clearFilters} className={`inline-flex cursor-pointer items-center gap-1.5 rounded text-xs font-bold text-white/50 transition-colors duration-200 hover:text-white ${focusRing}`}>
              <FontAwesomeIcon icon={faXmark} className="text-[10px]" />
              Clear filters
            </button>
          )}
        </div>

        <div className="mt-3">
          {error ? (
            <ErrorState title="Themes are not available right now" text={error} onRetry={retry} retrying={loading} />
          ) : loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {Array.from({ length: 6 }).map((_, index) => (
                <ThemeCardSkeleton key={index} />
              ))}
            </div>
          ) : themes.length === 0 ? (
            <EmptyState
              icon={faPalette}
              title="No themes yet"
              text="The store is empty right now. Design your own theme and submit it for review."
              action={
                <Link href="/app/themes/editor" className={primaryButton}>
                  Open the theme editor
                </Link>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={faMagnifyingGlass}
              title="No themes match"
              text="Try a different search or remove a filter."
              action={
                <button type="button" onClick={clearFilters} className={secondaryButton}>
                  Clear filters
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((theme, index) => (
                <ThemeCard key={theme.id} theme={theme} inUse={inUse.get(theme.id) ?? 0} index={index} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
