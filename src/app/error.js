"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";

import { focusRing, primaryButton, secondaryButton } from "@/components/dash/ui";

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4 py-16 text-center sm:px-6">
      <div className="qs-rise w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 sm:p-8">
        <Link href="/" className={`inline-flex rounded-xl ${focusRing}`}>
          <Image src="/logo.png" width={64} height={64} alt="quickshop logo" />
        </Link>
        <p className="mt-6 font-mono text-xs tracking-[0.3em] text-purple-500">SOMETHING BROKE</p>
        <h1 className="mt-3 text-2xl font-black text-white">This page hit an error</h1>
        <p className="mt-2 text-sm font-medium text-white/50">Try again, or head back and start over.</p>
        <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button type="button" onClick={() => reset()} className={`${primaryButton} qs-press py-2.5`}>
            Try again
          </button>
          <Link href="/" className={`${secondaryButton} py-2.5`}>
            Back to homepage
          </Link>
        </div>
      </div>
    </main>
  );
}
