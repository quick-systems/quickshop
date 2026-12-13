import Link from "next/link";

import { secondaryButton, textLink } from "@/components/dash/ui";

export default function LegalPage({ eyebrow, title, subtitle, blocks }) {
  return (
    <div className="min-h-screen bg-black">
      <main className="mx-auto w-full max-w-3xl px-6 pb-20 pt-32">
        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">{eyebrow}</p>
        <h1 className="mt-4 text-4xl font-black text-white">{title}</h1>
        {subtitle && <p className="mt-3 text-base font-medium text-white/50">{subtitle}</p>}

        <div className="mt-12 flex flex-col gap-6">
          {blocks.map((block, index) =>
            block.tag === "heading" ? (
              <h2 key={index} className="mt-6 text-xl font-bold text-white first:mt-0">
                {block.text}
              </h2>
            ) : (
              <p
                key={index}
                className="border-l border-white/10 pl-5 text-sm font-medium leading-relaxed text-white/50"
              >
                {block.text}
              </p>
            )
          )}
        </div>

        <div className="mt-16 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/10 pt-8">
          <Link href="/" className={`${secondaryButton} px-5 py-2.5`}>
            Back to homepage
          </Link>
          <Link href="/terms" className={textLink}>
            Terms
          </Link>
          <Link href="/privacy" className={textLink}>
            Privacy
          </Link>
        </div>
      </main>
    </div>
  );
}
