"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useState, useSyncExternalStore, useTransition } from "react";

import { SearchField, focusRing, labelClass, secondaryButton } from "@/components/dash/ui";
import { DOCS_LANGS, DOCS_LINK, DOCS_UI, plainDocsText } from "@/lib/docs-lang";
import { HOME_LANG_COOKIE, HOME_LANG_MAX_AGE } from "@/lib/home-lang";
import { LOCALES, htmlLang } from "@/lib/locales";

const HASH_EVENTS = ["hashchange", "popstate", "qs:docs-hash"];
function subscribeHash(onChange) {
  for (const name of HASH_EVENTS) window.addEventListener(name, onChange);
  return () => {
    for (const name of HASH_EVENTS) window.removeEventListener(name, onChange);
  };
}
const readHash = () => {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return "";
  }
};
const serverHash = () => "";

function blockText(block) {
  return plainDocsText([block.text, ...(block.items ?? []), ...(block.columns ?? []), ...(block.rows ?? []).flat()].filter(Boolean).join(" "));
}

// Text with [label](#slug) links to other articles; everything else stays plain text.
function Rich({ text: raw, accent }) {
  const text = String(raw ?? "");
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(DOCS_LINK)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      <a key={match.index} href={`#${match[2]}`} className={`rounded font-semibold underline decoration-1 underline-offset-2 transition-colors duration-200 hover:text-white ${focusRing}`} style={{ color: accent }}>
        {match[1]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.map((part, i) => <Fragment key={i}>{part}</Fragment>);
}

function Block({ block, accent }) {
  switch (block.type) {
    case "heading":
      return <h2 className="mt-10 text-xl font-black text-white">{block.text}</h2>;
    case "list":
      return (
        <ul className="mt-5 flex flex-col gap-2.5">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-3 text-sm font-medium leading-relaxed text-white/60">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: accent }} aria-hidden="true" />
              <span className="min-w-0">
                <Rich text={item} accent={accent} />
              </span>
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div className="mt-5 overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.03]">
                {block.columns.map((column) => (
                  <th key={column} scope="col" className="px-4 py-2.5 font-mono text-[10px] font-medium tracking-[0.2em] text-white/40">
                    {column.toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i} className="border-b border-white/5 align-top last:border-0">
                  {row.map((cell, j) => (
                    <td key={j} className={`px-4 py-2.5 leading-relaxed ${j === 0 ? "min-w-[8rem] font-semibold text-white/85" : "min-w-[10rem] font-medium text-white/60"} [overflow-wrap:anywhere]`}>
                      <Rich text={cell} accent={accent} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "steps":
      return (
        <ol className="mt-5 flex flex-col gap-3">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-3 text-sm font-medium leading-relaxed text-white/60">
              <span
                className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                style={{ background: `${accent}22`, color: accent }}
              >
                {i + 1}
              </span>
              <span className="min-w-0">
                <Rich text={item} accent={accent} />
              </span>
            </li>
          ))}
        </ol>
      );
    case "code":
      return (
        <pre className="mt-5 overflow-x-auto rounded-xl border border-white/10 bg-black/50 p-4">
          <code className="font-mono text-sm text-white/80">{block.text}</code>
        </pre>
      );
    case "note":
      return (
        <div
          className="mt-5 rounded-xl border px-4 py-3 text-sm font-medium text-white/60"
          style={{ borderColor: `${accent}55`, background: `${accent}0f` }}
        >
          <Rich text={block.text} accent={accent} />
        </div>
      );
    default:
      return (
        <p className="mt-5 text-sm font-medium leading-relaxed text-white/60">
          <Rich text={block.text} accent={accent} />
        </p>
      );
  }
}

function saveLang(lang) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${HOME_LANG_COOKIE}=${lang}; Path=/; Max-Age=${HOME_LANG_MAX_AGE}; SameSite=Lax${secure}`;
}

// Every docs language by its own name, in the order the store lists them.
const LANGUAGE_OPTIONS = LOCALES.filter((locale) => DOCS_LANGS.includes(locale.code));

/** The docs language list, like the homepage toggle: saves the choice, sets ?lang= and keeps the open article. */
function DocsLanguageSelect({ value, label }) {
  const router = useRouter();
  const [picked, setPicked] = useState(null);
  const [pending, startTransition] = useTransition();
  const current = picked ?? value;

  const choose = (lang) => {
    if (lang === current || !DOCS_LANGS.includes(lang)) return;
    saveLang(lang);
    setPicked(lang);
    const url = new URL(window.location.href);
    url.searchParams.set("lang", lang);
    startTransition(() => router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false }));
  };

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select
        value={current}
        onChange={(event) => choose(event.target.value)}
        aria-busy={pending || undefined}
        style={{ colorScheme: "dark" }}
        className={`h-9 max-w-[7rem] sm:max-w-[9.5rem] cursor-pointer appearance-none truncate rounded-lg bg-white/[0.04] py-0 pl-3 pr-8 text-[13px] font-semibold text-white ring-1 ring-white/[0.08] transition-colors duration-200 hover:bg-white/[0.07] ${focusRing}`}
      >
        {LANGUAGE_OPTIONS.map((locale) => (
          <option key={locale.code} value={locale.code} lang={locale.code} className="bg-[#0d0d0f] text-white">
            {locale.label}
          </option>
        ))}
      </select>
      <svg aria-hidden="true" viewBox="0 0 16 16" className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-white/50">
        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  );
}

export default function DocsShell({ docs, lang = "en", accent = "#a855f7", name = "docs", homeHref = "/", logo }) {
  const ui = DOCS_UI[lang] ?? DOCS_UI.en;
  const hash = useSyncExternalStore(subscribeHash, readHash, serverHash);
  const [query, setQuery] = useState("");
  const [navOpen, setNavOpen] = useState(false);

  const sections = useMemo(() => {
    const term = query.trim().toLowerCase();
    const match = (article) =>
      !term ||
      article.title.toLowerCase().includes(term) ||
      plainDocsText(article.summary).toLowerCase().includes(term) ||
      article.blocks.some((b) => blockText(b).toLowerCase().includes(term));

    const grouped = new Map();
    for (const article of docs) {
      if (!match(article)) continue;
      if (!grouped.has(article.section)) grouped.set(article.section, []);
      grouped.get(article.section).push(article);
    }
    return [...grouped.entries()];
  }, [docs, query]);

  const active = docs.find((a) => a.slug === hash) ?? docs[0];

  useEffect(() => {
    if (hash) window.scrollTo({ top: 0 });
  }, [hash]);

  // Back or forward across a language switch lands on an address that names the other language while this
  // page still shows this one, so load the language the address asks for.
  const router = useRouter();
  useEffect(() => {
    const onPop = () => {
      const wanted = new URL(window.location.href).searchParams.get("lang");
      if (!wanted || wanted === lang || !DOCS_LANGS.includes(wanted)) return;
      router.replace(`${window.location.pathname}${window.location.search}${window.location.hash}`, { scroll: false });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [lang, router]);

  const go = (slug) => {
    setNavOpen(false);
    if (slug === hash) return;
    window.history.pushState(null, "", `#${encodeURIComponent(slug)}`);
    window.dispatchEvent(new Event("qs:docs-hash"));
  };

  const NavContent = (
    <>
      <SearchField label={ui.search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={ui.search} />

      <nav aria-label={ui.nav} className="mt-6 flex flex-col gap-6">
        {sections.length === 0 && <p className="text-sm font-medium text-white/30">{ui.noMatch.replace("{query}", query)}</p>}
        {sections.map(([section, articles]) => (
          <div key={section}>
            <p className={`px-3 ${labelClass}`}>{section.toUpperCase()}</p>
            <div className="mt-2 flex flex-col gap-0.5">
              {articles.map((article) => {
                const on = article.slug === active?.slug;
                return (
                  <button
                    key={article.slug}
                    type="button"
                    onClick={() => go(article.slug)}
                    aria-current={on ? "page" : undefined}
                    className={`cursor-pointer rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors duration-200 ${focusRing} ${
                      on ? "text-white" : "text-white/50 hover:bg-white/5 hover:text-white"
                    }`}
                    style={on ? { background: `${accent}1f` } : undefined}
                  >
                    {article.title}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </>
  );

  return (
    <div lang={htmlLang(lang)} className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/70 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:gap-4 sm:px-6">
          <Link href={homeHref} className={`flex min-w-0 items-center gap-3 rounded-lg [@media(pointer:coarse)]:-my-1.5 [@media(pointer:coarse)]:py-1.5 ${focusRing}`}>
            {logo}
            <span className="truncate font-mono text-sm font-bold tracking-normal text-white sm:tracking-[0.2em]">
              {name}<span style={{ color: accent }}>/docs</span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <DocsLanguageSelect value={lang} label={ui.language} />

            <button type="button" onClick={() => setNavOpen((v) => !v)} aria-expanded={navOpen} className={`${secondaryButton} px-3 lg:hidden`}>
              {navOpen ? ui.close : ui.menu}
            </button>

            <div className="hidden lg:block">
              <Link href={homeHref} className={secondaryButton}>
                {ui.back}
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl gap-10 px-6">
        <aside
          className={`${
            navOpen ? "block" : "hidden"
          } fixed inset-x-0 top-[65px] z-20 max-h-[70vh] overflow-y-auto border-b border-white/10 bg-black px-6 py-6 lg:sticky lg:top-[65px] lg:block lg:max-h-[calc(100vh-65px)] lg:w-64 lg:shrink-0 lg:border-0 lg:px-0 lg:py-10`}
        >
          {NavContent}
        </aside>

        <main className="min-w-0 flex-1 py-10 lg:py-14">
          {active && (
            <article className="max-w-2xl">
              <p className="font-mono text-xs tracking-[0.3em]" style={{ color: accent }}>
                {active.section.toUpperCase()}
              </p>
              <h1 className="mt-3 break-words text-3xl font-black text-white sm:text-4xl">{active.title}</h1>
              <p className="mt-3 text-base font-medium text-white/50">
                <Rich text={active.summary} accent={accent} />
              </p>

              <div className="mt-8">
                {active.blocks.map((block, i) => (
                  <Block key={i} block={block} accent={accent} />
                ))}
              </div>

              <DocsPager docs={docs} active={active} onGo={go} ui={ui} />
            </article>
          )}

          <footer className="mt-16 border-t border-white/10 pt-8">
            <p className="text-sm font-medium text-white/40">
              {ui.copyright} 2024-{new Date().getFullYear()}{" "}
              <a href="https://kotelek.dev" target="_blank" rel="noreferrer" className={`rounded font-bold transition-colors duration-200 hover:text-white! ${focusRing}`} style={{ color: accent }}>
                xKotelek
              </a>
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
}

const pagerClass = `cursor-pointer rounded-xl border bg-white/5 p-4 transition-colors duration-200 hover:border-purple-500/60 ${focusRing}`;

function DocsPager({ docs, active, onGo, ui }) {
  const index = docs.findIndex((a) => a.slug === active.slug);
  const prev = docs[index - 1];
  const next = docs[index + 1];

  return (
    <div className="mt-14 grid grid-cols-1 gap-3 border-t border-white/10 pt-8 sm:grid-cols-2">
      {prev ? (
        <button type="button" onClick={() => onGo(prev.slug)} className={`${pagerClass} border-white/10 text-left`}>
          <span className="text-xs font-medium text-white/40">{ui.previous}</span>
          <span className="mt-1 block font-bold text-white">{prev.title}</span>
        </button>
      ) : (
        <span />
      )}
      {next && (
        <button type="button" onClick={() => onGo(next.slug)} className={`${pagerClass} border-purple-500/30 text-right sm:col-start-2`}>
          <span className="text-xs font-medium text-white/40">{ui.next}</span>
          <span className="mt-1 block font-bold text-white">{next.title}</span>
        </button>
      )}
    </div>
  );
}
