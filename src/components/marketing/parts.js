// Building blocks of the marketing pages, in the homepage's look (home.css, motion.css).
// Server-safe: no hooks, no browser APIs.

import { Fragment } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faCheck, faChevronRight } from "@fortawesome/free-solid-svg-icons";

import Footer from "@/components/Footer";
import { focusRing } from "@/components/dash/ui";
import { Eyebrow, ghostCta, primaryCta } from "@/components/home/parts";
import JsonLd from "@/components/marketing/JsonLd";
import { homeCopy } from "@/content/home/copy";
import { breadcrumbsFor } from "@/content/marketing/pages";
import { breadcrumbLd, ldGraph, organizationLd, websiteLd } from "@/lib/marketing-seo";

import "@/components/home/home.css";

export const SIGN_UP = "/app/new";

const inlineLink = `rounded font-semibold text-purple-300 underline decoration-purple-300/30 underline-offset-[3px] transition-colors hover:text-white hover:decoration-white/50 ${focusRing}`;

/** Text with [label](href) links. Internal links stay in the app; others open in a new tab. */
export function Rich({ text }) {
  const parts = [];
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (const match of String(text).matchAll(pattern)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const [, label, href] = match;
    parts.push(
      href.startsWith("/") || href.startsWith("#") ? (
        <Link key={match.index} href={href} className={inlineLink}>
          {label}
        </Link>
      ) : (
        <a key={match.index} href={href} target="_blank" rel="noopener noreferrer" className={inlineLink}>
          {label}
        </a>
      ),
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.map((part, index) => <Fragment key={index}>{part}</Fragment>);
}

function Breadcrumbs({ items, label }) {
  return (
    <nav aria-label={label} className="mx-auto max-w-6xl px-5 pt-24 sm:px-6 sm:pt-28">
      <ol className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-white/40">
        {items.map((item, index) => (
          <li key={item.path} className="flex items-center gap-1.5">
            {index > 0 && <FontAwesomeIcon icon={faChevronRight} className="text-[8px] text-white/25" aria-hidden="true" />}
            {index === items.length - 1 ? (
              <span aria-current="page" className="text-white/60">{item.name}</span>
            ) : (
              <Link href={item.path} className={`rounded hover:text-white ${focusRing}`}>
                {item.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * A marketing page: breadcrumbs, the content, the site footer and the structured data
 * (Organization, WebSite, BreadcrumbList and whatever the page adds).
 */
export async function MarketingShell({ page, ld = [], children }) {
  const lang = page.lang;
  const crumbs = breadcrumbsFor(page);
  const footer = lang === "en" ? undefined : (await homeCopy(lang)).footer;
  return (
    <div lang={lang} className="qs-home relative overflow-x-clip">
      <JsonLd data={ldGraph(organizationLd(), websiteLd(), breadcrumbLd(crumbs), ...ld)} />
      <Breadcrumbs items={crumbs} label={lang === "pl" ? "Ścieżka" : "Breadcrumb"} />
      <main>{children}</main>
      <Footer {...(footer ? { copy: footer } : {})} lang={lang} />
    </div>
  );
}

/** The page's one h1, a short line and the two calls to action. */
export function Hero({ eyebrow, title, accent, sub, primary, secondary, children }) {
  return (
    <section aria-labelledby="page-title" className="relative px-5 pb-12 pt-8 text-center sm:pb-16 sm:pt-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-[420px] max-w-4xl bg-[radial-gradient(ellipse_at_top,rgba(168,85,247,0.16),transparent_65%)]" />
      {eyebrow && <Eyebrow className="qs-enter justify-center">{eyebrow}</Eyebrow>}
      <h1 id="page-title" className="qs-enter mx-auto mt-4 max-w-4xl text-balance text-[2.3rem] font-semibold leading-[1.04] tracking-[-0.045em] text-white sm:text-6xl" style={{ "--d": "60ms" }}>
        {title}
        {accent && (
          <>
            {" "}
            <span className="qs-sheen">{accent}</span>
          </>
        )}
      </h1>
      <p className="qs-enter mx-auto mt-5 max-w-2xl text-pretty text-base font-medium leading-relaxed text-white/55 sm:text-lg" style={{ "--d": "160ms" }}>
        {sub}
      </p>
      {(primary || secondary) && (
        <div className="qs-enter mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row" style={{ "--d": "240ms" }}>
          {primary && (
            <Link href={primary.href ?? SIGN_UP} className={`${primaryCta} w-full sm:w-auto`}>
              {primary.label}
              <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
            </Link>
          )}
          {secondary && (
            <Link href={secondary.href} className={`${ghostCta} w-full sm:w-auto`}>
              {secondary.label}
            </Link>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

/** A titled section. band: the raised background the homepage uses for every other section. */
export function Section({ id, eyebrow, title, sub, band = false, children, width = "max-w-6xl" }) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} className={`relative scroll-mt-20 py-14 sm:py-20 ${band ? "qs-band" : ""}`}>
      <div className={`mx-auto ${width} px-5 sm:px-6`}>
        {(eyebrow || title) && (
          <div className="max-w-3xl" data-reveal="fade">
            {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
            {title && (
              <h2 id={headingId} className="mt-4 text-balance text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.035em] text-white sm:text-[2.6rem]">
                {title}
              </h2>
            )}
            {sub && <p className="mt-4 text-pretty text-base font-medium leading-relaxed text-white/55 sm:text-lg">{sub}</p>}
          </div>
        )}
        <div className={eyebrow || title ? "mt-10" : ""}>{children}</div>
      </div>
    </section>
  );
}

/** Cards in a grid: [{ title, text, href?, linkLabel?, icon? }]. */
export function CardGrid({ items, columns = "sm:grid-cols-2 lg:grid-cols-3" }) {
  return (
    <ul className={`grid gap-4 ${columns}`} data-reveal-stagger>
      {items.map((item) => (
        <li key={item.title} className="qs-card qs-card-hover relative flex flex-col rounded-2xl p-5 sm:p-6">
          {item.icon && (
            <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/10 text-purple-200 ring-1 ring-purple-400/25">
              <FontAwesomeIcon icon={item.icon} className="text-[15px]" aria-hidden="true" />
            </span>
          )}
          <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-white">{item.title}</h3>
          <p className="mt-2 flex-1 text-[15px] font-medium leading-relaxed text-white/55">
            <Rich text={item.text} />
          </p>
          {item.href && (
            <Link href={item.href} className={`mt-4 inline-flex items-center gap-1.5 self-start rounded text-sm font-semibold text-purple-300 hover:text-white ${focusRing}`}>
              {item.linkLabel}
              <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" aria-hidden="true" />
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

export function CheckList({ items }) {
  return (
    <ul className="grid gap-3" data-reveal-stagger>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-[15px] font-medium leading-relaxed text-white/70">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-purple-500/15 ring-1 ring-purple-400/30">
            <FontAwesomeIcon icon={faCheck} className="text-[9px] text-purple-200" aria-hidden="true" />
          </span>
          <span>
            <Rich text={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Steps({ items }) {
  return (
    <ol className="grid gap-3" data-reveal-stagger>
      {items.map((item, index) => (
        <li key={item} className="qs-card flex items-start gap-4 rounded-2xl p-4 sm:p-5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] font-mono text-[12px] font-bold text-purple-200 ring-1 ring-white/10">{index + 1}</span>
          <span className="pt-0.5 text-[15px] font-medium leading-relaxed text-white/70">
            <Rich text={item} />
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Code({ text, label }) {
  return (
    <pre aria-label={label} className="overflow-x-auto rounded-xl bg-black/60 p-4 font-mono text-[13px] leading-relaxed text-emerald-300 ring-1 ring-white/[0.08]">
      <code>{text}</code>
    </pre>
  );
}

export function Table({ columns, rows, caption }) {
  return (
    <div className="qs-scroll-x overflow-x-auto rounded-2xl ring-1 ring-white/[0.08]">
      <table className="w-full min-w-[34rem] border-collapse text-left text-[14px]">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-white/[0.04]">
          <tr>
            {columns.map((column, index) => (
              <th key={index} scope="col" className="px-4 py-3 font-semibold text-white">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="border-t border-white/[0.06]">
              {row.map((cell, c) =>
                c === 0 ? (
                  <th key={c} scope="row" className="px-4 py-3 align-top font-semibold text-white/80">
                    <Rich text={String(cell)} />
                  </th>
                ) : (
                  <td key={c} className="px-4 py-3 align-top font-medium text-white/60">
                    <Rich text={String(cell)} />
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Note({ children }) {
  return <p className="rounded-xl border border-purple-400/20 bg-purple-500/[0.06] px-4 py-3 text-[14px] font-medium leading-relaxed text-purple-100/80">{children}</p>;
}

/** Questions and answers, open and closable without script. */
export function Faq({ items, title, id = "faq", eyebrow }) {
  return (
    <Section id={id} eyebrow={eyebrow} title={title} width="max-w-4xl">
      <div className="grid gap-3">
        {items.map((item) => (
          <details key={item.q} className="qs-card group rounded-2xl px-5 py-4 open:pb-5">
            <summary className={`flex cursor-pointer list-none items-center justify-between gap-4 rounded text-[16px] font-semibold text-white ${focusRing}`}>
              <h3 className="text-[16px] font-semibold">{item.q}</h3>
              <FontAwesomeIcon icon={faChevronRight} className="text-[11px] text-white/40 transition-transform group-open:rotate-90" aria-hidden="true" />
            </summary>
            <p className="mt-3 text-[15px] font-medium leading-relaxed text-white/60">
              <Rich text={item.a} />
            </p>
          </details>
        ))}
      </div>
    </Section>
  );
}

/** Links to the pages next to this one, so every page is reachable in a click or two. */
export function Related({ title, items, lang = "en" }) {
  return (
    <nav aria-labelledby="related-title" className="mx-auto max-w-6xl px-5 pb-12 sm:px-6">
      <h2 id="related-title" className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">
        {title ?? (lang === "pl" ? "Zobacz też" : "Keep reading")}
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className={`qs-card qs-card-hover flex h-full flex-col rounded-2xl p-4 ${focusRing}`}>
              <span className="text-[15px] font-semibold text-white">{item.label}</span>
              {item.text && <span className="mt-1 text-[13px] font-medium leading-relaxed text-white/45">{item.text}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The closing call to action. */
export function Cta({ title, accent, sub, primary, secondary }) {
  return (
    <section aria-labelledby="cta-title" className="relative px-3 pb-16 pt-4 sm:px-6 sm:pb-20">
      <div className="qs-cta-band relative mx-auto max-w-[69rem] overflow-hidden rounded-[28px] px-6 py-14 text-center sm:py-16" data-reveal="up">
        <h2 id="cta-title" className="relative text-balance text-[2rem] font-semibold leading-[1.05] tracking-[-0.04em] text-white sm:text-5xl">
          {title} {accent && <span className="qs-sheen">{accent}</span>}
        </h2>
        {sub && <p className="relative mt-4 text-base font-medium text-white/55 sm:text-lg">{sub}</p>}
        <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href={primary.href ?? SIGN_UP} className={`${primaryCta} w-full sm:w-auto`}>
            {primary.label}
            <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
          </Link>
          {secondary && (
            <Link href={secondary.href} className={`${ghostCta} w-full sm:w-auto`}>
              {secondary.label}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

/** The three plans in one row under a hero: name, monthly price and platform fee. plans: [{ name, price, fee }]. */
export function PlanStrip({ plans, label }) {
  return (
    <ul aria-label={label} className="qs-enter mx-auto mt-10 grid max-w-3xl gap-3 text-left sm:grid-cols-3" style={{ "--d": "320ms" }}>
      {plans.map((plan) => (
        <li key={plan.name} className="qs-card rounded-2xl px-5 py-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">{plan.name}</p>
          <p className="mt-2 text-xl font-semibold tracking-[-0.02em] text-white">{plan.price}</p>
          <p className="mt-1 text-[13px] font-medium text-purple-200/80">{plan.fee}</p>
        </li>
      ))}
    </ul>
  );
}
