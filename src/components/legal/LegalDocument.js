import Link from "next/link";

import { DOCUMENTS, DOCUMENT_IDS, LANGUAGES, UI, documentTitle } from "@/content/legal-v2";
import CookieSettingsButton from "@/components/legal/CookieSettingsButton";
import Footer from "@/components/Footer";
import { homeCopy } from "@/content/home/copy";

const linkTo = (id, lang) => `/${DOCUMENTS[id].slug}?lang=${lang}`;

function Body({ items }) {
  return items.map((item, index) =>
    Array.isArray(item) ? (
      <ul key={index} className="ml-5 flex list-disc flex-col gap-2 pl-5 text-sm font-medium leading-relaxed text-white/60">
        {item.map((entry, row) => (
          <li key={row}>{entry}</li>
        ))}
      </ul>
    ) : (
      <p key={index} className="border-l border-white/10 pl-5 text-sm font-medium leading-relaxed text-white/60">
        {item}
      </p>
    )
  );
}

export default async function LegalDocument({ doc }) {
  const ui = UI[doc.lang];
  const copy = await homeCopy(doc.lang);

  return (
    <div lang={doc.lang} className="relative isolate min-h-screen">
      <div className="qs-hero-light h-[28rem]" aria-hidden="true" />
      <main className="relative mx-auto w-full max-w-3xl px-6 pb-24 pt-36">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-purple-300/90">{doc.status}</p>
          <nav aria-label={ui.language} className="flex items-center gap-2">
            {LANGUAGES.map((lang) => (
              <Link
                key={lang}
                href={linkTo(doc.id, lang)}
                aria-current={lang === doc.lang ? "page" : undefined}
                className={`rounded-xl border px-3 py-1.5 font-mono text-xs font-bold uppercase transition-colors duration-200 ${
                  lang === doc.lang
                    ? "border-purple-500/60 bg-purple-500/20 text-white"
                    : "border-white/10 bg-[#0d0d0f] text-white/60 hover:text-white"
                }`}
              >
                {lang}
              </Link>
            ))}
          </nav>
        </div>
        <h1 className="qs-enter mt-4 text-4xl font-semibold tracking-[-0.035em] text-white sm:text-5xl">{doc.title}</h1>
        <p className="mt-3 text-base font-medium text-white/50">{doc.summary}</p>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 font-mono text-xs text-white/50">
          <div className="flex gap-2">
            <dt>{ui.version}:</dt>
            <dd className="text-white/80">{doc.version}</dd>
          </div>
          <div className="flex gap-2">
            <dt>{ui.date}:</dt>
            <dd className="text-white/80">{doc.date}</dd>
          </div>
          <div className="flex gap-2">
            <dt>{ui.status}:</dt>
            <dd className="text-white/80">{doc.status}</dd>
          </div>
        </dl>

        <nav aria-label={ui.contents} className="mt-10 rounded-2xl border border-white/10 bg-[#0d0d0f] p-5">
          <p className="font-mono text-xs tracking-[0.2em] text-white/40">{ui.contents}</p>
          <ol className="mt-3 flex flex-col gap-1.5 text-sm font-medium">
            {doc.sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="text-white/60 transition-colors duration-200 hover:text-white">
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-12 flex flex-col gap-10">
          {doc.sections.map((section) => (
            <section key={section.id} id={section.id} className="flex scroll-mt-32 flex-col gap-4">
              <h2 className="text-xl font-bold text-white">{section.heading}</h2>
              <Body items={section.body} />
            </section>
          ))}
        </div>

        {doc.id === "cookies" && (
          <div className="mt-10">
            <CookieSettingsButton lang={doc.lang} />
          </div>
        )}

        <nav aria-label={ui.documents} className="mt-16 flex flex-wrap gap-3 border-t border-white/10 pt-8">
          <Link
            href="/"
            className="rounded-xl border border-white/10 bg-[#0d0d0f] px-5 py-2.5 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
          >
            quickshop
          </Link>
          {DOCUMENT_IDS.map((id) => (
            <Link
              key={id}
              href={linkTo(id, doc.lang)}
              aria-current={id === doc.id ? "page" : undefined}
              className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-colors duration-200 ${
                id === doc.id ? "bg-white/5 text-white" : "text-white/40 hover:text-white"
              }`}
            >
              {documentTitle(id, doc.lang)}
            </Link>
          ))}
        </nav>
      </main>
      {/* The footer speaks the document's language, like the cookie banner on this page. */}
      <Footer copy={copy.footer} lang={doc.lang} />
    </div>
  );
}
