"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";

import { focusRing } from "@/components/dash/ui";

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-16 text-center sm:px-6">
      <div className="qs-hero-light" aria-hidden="true" />
      <div className="qs-panel qs-enter relative w-full max-w-md p-7 sm:p-9">
        <Link href="/" className={`inline-flex rounded-xl ${focusRing}`}>
          <Image src="/logo.png" width={64} height={64} alt="quickshop logo" />
        </Link>
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.18em] text-purple-300/90">Something broke</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-white">This page hit an error</h1>
        <p className="mt-2 text-sm font-medium text-white/50">Try again, or head back and start over.</p>
        <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button type="button" onClick={() => reset()} className={`qs-cta qs-cta-primary inline-flex h-11 cursor-pointer items-center justify-center rounded-xl px-5 text-sm font-semibold ${focusRing}`}>
            Try again
          </button>
          <Link href="/" className={`qs-cta qs-cta-ghost inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold ${focusRing}`}>
            Back to homepage
          </Link>
        </div>
      </div>
    </main>
  );
}
