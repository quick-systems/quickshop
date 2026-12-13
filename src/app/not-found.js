import Image from "next/image";
import Link from "next/link";

import { focusRing, primaryButton, secondaryButton } from "@/components/dash/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4 py-16 text-center sm:px-6">
      <div className="qs-rise w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 sm:p-8">
        <Link href="/" className={`inline-flex rounded-xl ${focusRing}`}>
          <Image src="/logo.png" width={64} height={64} alt="quickshop logo" />
        </Link>
        <p className="mt-6 font-mono text-xs tracking-[0.3em] text-purple-500">ERROR 404</p>
        <h1 className="mt-3 text-2xl font-black text-white">This page does not exist</h1>
        <p className="mt-2 text-sm font-medium text-white/50">The link may be outdated, or the page moved somewhere else.</p>
        <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/" className={`${primaryButton} qs-press py-2.5`}>
            Back to homepage
          </Link>
          <Link href="/app" className={`${secondaryButton} py-2.5`}>
            Open dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
