"use client";

import { useEffect } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

import { focusRing, primaryButton, textLink } from "@/components/dash/ui";

export default function SignInClient() {
  const { data: session } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const error = params.get("error");

  useEffect(() => {
    if (session) {
      router.push('/app');
    }
  }, [session, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4 py-16 text-center sm:px-6">
      <div className="qs-rise w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 sm:p-8">
        <Link href="/" className={`inline-flex rounded-xl ${focusRing}`}>
          <Image src="/logo.png" width={64} height={64} alt="quickshop logo" />
        </Link>

        <p className="mt-6 font-mono text-xs tracking-[0.3em] text-purple-500">SIGN IN</p>
        <h1 className="mt-3 text-2xl font-black text-white">Sign in to quickshop</h1>
        <p className="mt-2 text-sm font-medium text-white/50">
          Your shops, orders and payouts live behind your Discord account.
        </p>

        {error && (
          <p role="alert" className="qs-error-in mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-left text-sm font-medium text-red-300">
            Sign in failed: <span className="font-bold">{error}</span>
          </p>
        )}

        <button type="button" onClick={() => signIn("discord")} className={`${primaryButton} qs-press mt-8 w-full py-3`}>
          <FontAwesomeIcon icon={faDiscord} aria-hidden="true" /> Continue with Discord
        </button>

        <div className="mt-4">
          <Link href="/" className={textLink}>
            Back to homepage
          </Link>
        </div>
      </div>
    </main>
  );
}
