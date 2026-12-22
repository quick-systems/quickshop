"use client";

import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMagnifyingGlass, faPaintbrush, faPaperPlane, faPalette, faXmark } from "@fortawesome/free-solid-svg-icons";

import ThemeCard, { ThemeCardSkeleton } from "@/components/ThemeCard";
import { useT } from "@/components/i18n/I18nProvider";
import { EmptyState, ErrorState, PageHeader, RedirectingNotice, SearchField, chipClass, focusRing, pageClass, primaryButton, secondaryButton, segmentClass, segmentGroup } from "@/components/dash/ui";
import { msg } from "@/lib/msg";
import { MAX_QUERY, PLAN_FILTERS, THEME_SORTS, filterThemes, inUseCounts, sortThemes, tagCloud } from "@/lib/theme-catalog";

// The filter and sort names from theme-catalog, marked for translation here.
const PLAN_LABELS = { all: msg("All"), free: msg("filter::Free"), pro: msg("Premium") };
const SORT_LABELS = { featured: msg("Recommended"), name: msg("Name A to Z"), newest: msg("Newest version") };

export default function Themes() {
  const t = useT();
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
      .catch(() => active && setError(msg("The theme store could not be loaded. Check your connection and try again.")))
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
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        <PageHeader
          eyebrow={t("THEMES")}
          title={t("Theme store")}
          description={t("Pick a look for your storefront. Every theme is reviewed and published from the {repository}. Open a theme to see every preview and install it on a shop you own.", {
            repository: (
              <a
                href="https://github.com/quick-systems/quickshop-themes"
                target="_blank"
                rel="noopener noreferrer"
                className={`rounded font-bold text-purple-400 transition-colors duration-200 hover:text-white ${focusRing}`}
              >
                {t("themes repository")}
              </a>
            ),
          })}
          actions={
            <>
              <Link href="/app/themes/submissions" className={secondaryButton}>
                <FontAwesomeIcon icon={faPaperPlane} className="text-xs" />
                {t("My submissions")}
              </Link>
              <Link href="/app/themes/editor" className={`${primaryButton} qs-press`}>
                <FontAwesomeIcon icon={faPaintbrush} className="text-xs" />
                {t("Design your own")}
              </Link>
            </>
          }
        />

        <section aria-label={t("Search and filters")} className="qs-rise mt-4 rounded-2xl border border-white/[0.08] qs-surface p-4 sm:p-5" style={{ "--i": 1 }}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <SearchField
              label={t("Search themes")}
              className="flex-1"
              value={query}
              maxLength={MAX_QUERY}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Search by name, author, style or tag")}
            />
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label={t("Plan")} className={segmentGroup}>
                {PLAN_FILTERS.map((option) => (
                  <button key={option.value} type="button" aria-pressed={plan === option.value} onClick={() => setPlan(option.value)} className={segmentClass(plan === option.value)}>
                    {t(PLAN_LABELS[option.value] ?? option.label)}
                    {option.value === "pro" && proCount > 0 ? <span className={plan === option.value ? "text-white/60" : "text-white/40"}>{proCount}</span> : null}
                  </button>
                ))}
              </div>
              <button type="button" aria-pressed={inUseOnly} onClick={() => setInUseOnly((value) => !value)} disabled={!usedCount} className={chipClass(inUseOnly)}>
                {t("In use")}{usedCount ? <span className="text-white/40">{usedCount}</span> : null}
              </button>
              <label>
                <span className="sr-only">{t("Sort themes")}</span>
                <select value={sort} onChange={(event) => setSort(event.target.value)} className="cursor-pointer rounded-xl border border-white/[0.08] bg-white/5 py-2 pl-3 pr-9 text-xs font-bold text-white/70 outline-none transition-[color,background-color,border-color,box-shadow] duration-200 hover:border-white/25 focus:border-purple-500/60 focus-visible:ring-2 focus-visible:ring-purple-500/30">
                  {THEME_SORTS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(SORT_LABELS[option.value] ?? option.label)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          {tags.length > 0 && (
            <div role="group" aria-label={t("Tags")} className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
              {tags.map(({ tag: value, count }) => (
                <button key={value} type="button" aria-pressed={tag === value} onClick={() => setTag((current) => (current === value ? "" : value))} className={chipClass(tag === value)}>
                  #{value}
                  <span className="text-white/35">{count}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <div className="mt-2 flex min-h-[28px] flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-white/40" aria-live="polite">
            {loading ? t("Loading themes...") : error ? "" : t.n(themes.length, "{shown} of {count} theme", "{shown} of {count} themes", { shown: visible.length })}
          </p>
          {filtered && !loading && (
            <button type="button" onClick={clearFilters} className={`inline-flex cursor-pointer items-center gap-1.5 rounded text-xs font-bold text-white/50 transition-colors duration-200 hover:text-white ${focusRing}`}>
              <FontAwesomeIcon icon={faXmark} className="text-[10px]" />
              {t("Clear filters")}
            </button>
          )}
        </div>

        <div>
          {error ? (
            <ErrorState title={t("Themes are not available right now")} text={t(error)} onRetry={retry} retrying={loading} />
          ) : loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {Array.from({ length: 6 }).map((_, index) => (
                <ThemeCardSkeleton key={index} />
              ))}
            </div>
          ) : themes.length === 0 ? (
            <EmptyState
              icon={faPalette}
              title={t("No themes yet")}
              text={t("The store is empty right now. Design your own theme and submit it for review.")}
              action={
                <Link href="/app/themes/editor" className={`${primaryButton} qs-press`}>
                  {t("Open the theme editor")}
                </Link>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={faMagnifyingGlass}
              title={t("No themes match")}
              text={t("Try a different search or remove a filter.")}
              action={
                <button type="button" onClick={clearFilters} className={secondaryButton}>
                  {t("Clear filters")}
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
