import { notFound } from "next/navigation";

import { Cta, MarketingShell, Related } from "@/components/marketing/parts";
import Prose from "@/components/marketing/Prose";
import { POSTS, postBySlug } from "@/content/marketing/blog";
import { MARKETING_PAGE_LIST, marketingPage } from "@/content/marketing/pages";
import { blogPostingLd, marketingMetadata } from "@/lib/marketing-seo";

// Only the published guides exist; any other slug is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return POSTS.map((post) => ({ slug: post.slug }));
}

const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

function pageFor(slug) {
  const post = postBySlug(slug);
  return post ? { post, page: marketingPage(`blog/${post.slug}`) } : null;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const found = pageFor(slug);
  if (!found) return {};
  return marketingMetadata(found.page);
}

const labelFor = (path) => MARKETING_PAGE_LIST.find((page) => page.path === path)?.crumb ?? path;

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const found = pageFor(slug);
  if (!found) notFound();
  const { post, page } = found;

  return (
    <MarketingShell page={page} ld={[blogPostingLd(page)]}>
      <article className="mx-auto max-w-3xl px-5 pb-12 pt-8 sm:px-6 sm:pt-12">
        <header>
          <p className="qs-enter font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">
            <time dateTime={post.published}>{DATE.format(new Date(post.published))}</time> · {post.minutes} min read · by xKotelek
          </p>
          <h1 id="page-title" className="qs-enter mt-4 text-balance text-[2.1rem] font-semibold leading-[1.08] tracking-[-0.04em] text-white sm:text-5xl" style={{ "--d": "60ms" }}>
            {post.title}
          </h1>
          <p className="qs-enter mt-5 text-pretty text-lg font-medium leading-relaxed text-white/55" style={{ "--d": "140ms" }}>
            {post.summary}
          </p>
        </header>
        <div className="mt-10">
          <Prose blocks={post.blocks} />
        </div>
      </article>

      <Related items={post.related.map((href) => ({ href, label: labelFor(href) }))} />

      <Cta title="Put it into practice" accent="on your server." sub="Free to open. No card needed." primary={{ label: "Start for free" }} secondary={{ label: "More guides", href: "/blog" }} />
    </MarketingShell>
  );
}
