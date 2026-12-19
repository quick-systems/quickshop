import Image from "next/image";
import Link from "next/link";

import { focusRing } from "@/components/dash/ui";

export default function NotFound() {
  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-16 text-center sm:px-6">
      <div className="qs-hero-light" aria-hidden="true" />
      <div className="relative w-full max-w-xl">
        <p aria-hidden="true" className="qs-enter select-none bg-gradient-to-b from-white/[0.14] to-transparent bg-clip-text text-[9rem] font-semibold leading-none tracking-[-0.06em] text-transparent sm:text-[12rem]">
          404
        </p>
        <div className="qs-enter -mt-10 sm:-mt-14" style={{ "--d": "120ms" }}>
          <Link href="/" className={`inline-flex rounded-2xl ${focusRing}`}>
            <span className="qs-slot qs-slot-accent h-16 w-16">
              <Image src="/logo.png" width={44} height={44} alt="quickshop logo" />
            </span>
          </Link>
          <h1 className="mt-6 text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">This page does not exist</h1>
          <p className="mx-auto mt-3 max-w-sm text-[15px] font-medium leading-relaxed text-white/50">The link may be outdated, or the page moved somewhere else.</p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/" className={`qs-cta qs-cta-primary inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold ${focusRing}`}>
              Back to homepage
            </Link>
            <Link href="/app" className={`qs-cta qs-cta-ghost inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold ${focusRing}`}>
              Open dashboard
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
