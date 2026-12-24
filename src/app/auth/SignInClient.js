"use client";

import { useEffect } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

import { focusRing, textLink } from "@/components/dash/ui";

export default function SignInClient({ copy, problem }) {
  const { data: session } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session) {
      router.push('/app');
    }
  }, [session, router]);

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-16 text-center sm:px-6">
      <div className="qs-hero-light" aria-hidden="true" />
      <div className="qs-panel qs-ring qs-enter relative w-full max-w-md border-transparent p-7 sm:p-9" style={{ "--d": "60ms" }}>
        <Link href="/" className={`inline-flex rounded-2xl ${focusRing}`}>
          <span className="qs-slot qs-slot-accent h-20 w-20 shadow-[0_0_50px_-8px_rgba(168,85,247,0.8)]">
            <Image src="/logo.png" width={56} height={56} alt={copy.home} />
          </span>
        </Link>

        <p className="mt-7 font-mono text-[11px] uppercase tracking-[0.18em] text-purple-300/90">{copy.eyebrow}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-white">{copy.title}</h1>
        <p className="mt-3 text-[15px] font-medium leading-relaxed text-white/50">
          {copy.text}
        </p>

        {problem && (
          <p role="alert" className="qs-error-in mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-left text-sm font-medium text-red-300">
            {problem}
          </p>
        )}

        <button
          type="button"
          onClick={() => signIn("discord")}
          className={`qs-cta mt-8 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-[#5865f2] text-[15px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_12px_30px_-10px_rgba(88,101,242,0.9)] hover:bg-[#4f5ce0] ${focusRing}`}
        >
          <FontAwesomeIcon icon={faDiscord} aria-hidden="true" /> {copy.button}
        </button>

        <p className="mt-5 text-xs font-medium text-white/35">{copy.note}</p>

        <div className="mt-6 border-t border-white/[0.06] pt-5">
          <Link href="/" className={textLink}>
            {copy.back}
          </Link>
        </div>
      </div>
    </main>
  );
}
