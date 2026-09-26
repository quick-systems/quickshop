"use client";

import { useState, useEffect } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

export default function SignInClient() {
  const { data: session } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const error = params.get("error");

  useEffect(() => {
    if (error === "OAuthCallback") {
      const newParams = new URLSearchParams(params.toString());
      newParams.delete("error");
      router.replace("/auth" + (newParams.toString() ? "?" + newParams.toString() : ""));
    }

    if (session) {
      router.push('/app');
    }
  }, [error, session, params, router]);

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-black px-6 text-white">
      <div
        className={`w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d0d0f] p-8 text-center duration-500 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <Link href="/" className="inline-flex">
          <Image src="/logo.png" width={64} height={64} alt="quickshop logo" />
        </Link>

        <h1 className="mt-6 text-2xl font-black text-white">Sign in to quickshop</h1>
        <p className="mt-2 text-sm font-medium text-white/40">
          Your shops, orders and payouts live behind your Discord account.
        </p>

        {error && (
          <p className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
            Sign in failed: <span className="font-bold">{error}</span>
          </p>
        )}

        <button
          onClick={() => signIn("discord")}
          className="mt-8 w-full cursor-pointer rounded-xl bg-purple px-4 py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
        >
          <FontAwesomeIcon className="mr-2" icon={faDiscord} /> Continue with Discord
        </button>

        <Link
          href="/"
          className="mt-4 inline-flex text-sm font-bold text-white/40 transition-colors duration-200 hover:text-white"
        >
          Back to homepage
        </Link>
      </div>
    </div>
  );
}
