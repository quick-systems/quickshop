import { Cta, MarketingShell, Related } from "@/components/marketing/parts";
import Prose from "@/components/marketing/Prose";
import { GUIDE_PL } from "@/content/marketing/guide-pl";
import { marketingPage } from "@/content/marketing/pages";
import { blogPostingLd, marketingMetadata } from "@/lib/marketing-seo";

const PAGE = marketingPage("pl-guide-itemshop");

export const metadata = marketingMetadata(PAGE);

const DATE = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeZone: "UTC" });

export default function GuidePl() {
  return (
    <MarketingShell page={PAGE} ld={[blogPostingLd(PAGE)]}>
      <article className="mx-auto max-w-3xl px-5 pb-12 pt-8 sm:px-6 sm:pt-12">
        <header>
          <p className="qs-enter font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">
            <time dateTime={PAGE.published}>{DATE.format(new Date(PAGE.published))}</time> · {GUIDE_PL.minutes} min czytania · xKotelek
          </p>
          <h1 id="page-title" className="qs-enter mt-4 text-balance text-[2.1rem] font-semibold leading-[1.08] tracking-[-0.04em] text-white sm:text-5xl" style={{ "--d": "60ms" }}>
            {GUIDE_PL.title}
          </h1>
          <p className="qs-enter mt-5 text-pretty text-lg font-medium leading-relaxed text-white/55" style={{ "--d": "140ms" }}>
            {GUIDE_PL.summary}
          </p>
        </header>
        <div className="mt-10">
          <Prose blocks={GUIDE_PL.blocks} />
        </div>
      </article>

      <Related
        lang="pl"
        items={[
          { href: "/pl/itemshop-minecraft", label: "Itemshop Minecraft", text: "Jak działa quickshop." },
          { href: "/pl/cennik", label: "Cennik", text: "Plany Free, Pro i Network." },
          { href: "/docs?lang=pl", label: "Dokumentacja", text: "Wszystko krok po kroku, po polsku." },
          { href: "/blog/how-to-create-a-minecraft-server-store", label: "English version", text: "The same guide in English." },
        ]}
      />

      <Cta title="Zrób swój itemshop" accent="jeszcze dziś." sub="Za darmo. Bez karty." primary={{ label: "Zacznij za darmo" }} secondary={{ label: "Cennik", href: "/pl/cennik" }} />
    </MarketingShell>
  );
}
