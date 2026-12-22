import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { Cta, Hero, MarketingShell, Related, Section } from "@/components/marketing/parts";
import { POSTS } from "@/content/marketing/blog";
import { marketingPage } from "@/content/marketing/pages";
import { absoluteUrl, marketingMetadata } from "@/lib/marketing-seo";

const PAGE = marketingPage("blog");

export const metadata = marketingMetadata(PAGE);

const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

export default function BlogIndexPage() {
  const blogLd = {
    "@type": "Blog",
    "@id": `${absoluteUrl("/blog")}#blog`,
    name: "quickshop blog",
    url: absoluteUrl("/blog"),
    inLanguage: "en",
    blogPost: POSTS.map((post) => ({ "@type": "BlogPosting", headline: post.title, url: absoluteUrl(`/blog/${post.slug}`), datePublished: post.published })),
  };
  return (
    <MarketingShell page={PAGE} ld={[blogLd]}>
      <Hero
        eyebrow="Blog"
        title="Guides for"
        accent="Minecraft server stores."
        sub="Practical, step-by-step guides for running a store on your server: setup, ranks, payments, domains, pricing and networks."
        primary={{ label: "Start for free" }}
        secondary={{ label: "Read the docs", href: "/docs" }}
      />

      <Section id="posts" width="max-w-5xl">
        <ul className="grid gap-4 sm:grid-cols-2" data-reveal-stagger>
          {POSTS.map((post) => (
            <li key={post.slug}>
              <article className="qs-card qs-card-hover relative flex h-full flex-col rounded-2xl p-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/35">
                  <time dateTime={post.published}>{DATE.format(new Date(post.published))}</time> · {post.minutes} min read
                </p>
                <h2 className="mt-3 text-[1.2rem] font-semibold leading-snug tracking-[-0.015em] text-white">
                  <Link href={`/blog/${post.slug}`} className={`rounded after:absolute after:inset-0 after:rounded-2xl ${focusRing}`}>
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-3 flex-1 text-[15px] font-medium leading-relaxed text-white/55">{post.summary}</p>
                <span aria-hidden="true" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-purple-300">
                  Read the guide
                  <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" />
                </span>
              </article>
            </li>
          ))}
        </ul>
      </Section>

      <Related
        title="Product pages"
        items={[
          { href: "/minecraft-server-store", label: "Minecraft server store", text: "What quickshop is." },
          { href: "/features", label: "Features", text: "Everything a store includes." },
          { href: "/pricing", label: "Pricing", text: "Free, Pro and Network." },
          { href: "/migrate", label: "Move from Tebex or CraftingStore", text: "Import your packages." },
        ]}
      />

      <Cta title="Ready to open" accent="your store?" sub="Free to open. No card needed." primary={{ label: "Start for free" }} secondary={{ label: "See features", href: "/features" }} />
    </MarketingShell>
  );
}
