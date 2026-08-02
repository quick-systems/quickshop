"use client";
import Link from "next/link";
import Image from "next/image";

import { useEffect, useState } from "react";

export default function NotFound() {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setMounted(true), 60);
        return () => clearTimeout(timer);
    }, []);

    return (
        <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
            <div
                className={`flex flex-col items-center duration-500 ${
                    mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
            >
                <Image src="/logo.png" width={96} height={96} alt="quickshop logo" />
                <p className="mt-8 font-mono text-xs tracking-[0.3em] text-purple-500">ERROR 404</p>
                <h1 className="mt-4 text-3xl font-black text-white">This page does not exist</h1>
                <p className="mt-3 max-w-sm text-base font-medium text-white/40">
                    The link may be outdated, or the page moved somewhere else.
                </p>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                    <Link
                        href="/"
                        className="rounded-xl bg-purple px-6 py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
                    >
                        Back to homepage
                    </Link>
                    <Link
                        href="/app"
                        className="rounded-xl border border-white/10 bg-[#0d0d0f] px-6 py-3 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                        Open dashboard
                    </Link>
                </div>
            </div>
        </div>
    );
}
