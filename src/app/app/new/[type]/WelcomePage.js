"use client";

import { useEffect, useState, useRef } from "react";
import { legalFetch } from "@/lib/legal-client";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import Loader from "@/components/Loader";

const words = ["Creating", "your", "shop"];

export default function WelcomePage({ type }) {
    const { data: session, status } = useSession();
    const router = useRouter();
    const searchParams = useSearchParams();

    const gameParam = searchParams.get("game");
    const nameParam = searchParams.get("name");
    const currencyParam = searchParams.get("currency");

    const [wordIndex, setWordIndex] = useState(0);

    const shopAdded = useRef(false);

    useEffect(() => {
        if (status === "loading") return;

        if (!session) {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }

        if (type !== "basic" && type !== "premium") {
            router.replace("/app/new");
            return;
        }

        if (gameParam && nameParam && currencyParam && !shopAdded.current) {
            shopAdded.current = true;

            const handleBeforeUnload = (event) => {
                event.preventDefault();
                event.returnValue = "";
            };
            window.addEventListener("beforeunload", handleBeforeUnload);

            legalFetch("/api/shops", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: nameParam, game: gameParam, currency: currencyParam }),
            })
                .then((res) => res.json())
                .then((data) => {
                    window.removeEventListener("beforeunload", handleBeforeUnload);
                    if (data?.shop_id) {
                        router.replace(`/app/shop/${data.shop_id}`);
                    } else {
                        router.replace("/app/new");
                    }
                })
                .catch(() => {
                    window.removeEventListener("beforeunload", handleBeforeUnload);
                    router.replace("/app/new");
                });
        } else if (!gameParam || !nameParam || !currencyParam) {
            router.replace("/app/new");
        }
    }, [status, session, type, gameParam, nameParam, currencyParam, router]);

    useEffect(() => {
        if (status === "loading") return;

        const interval = setInterval(() => {
            setWordIndex((prevIndex) => (prevIndex + 1) % words.length);
        }, 1000);

        return () => clearInterval(interval);
    }, [status]);

    if (status === "loading") {
        return (
            <div className="text-white text-center min-h-screen flex items-center justify-center md:pl-72">
                <Loader />
            </div>
        );
    }

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center md:pl-72" role="status" aria-live="polite">
            <div className="qs-pop w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d0d0f] px-8 py-10">
                <span className="relative mx-auto flex h-14 w-14 items-center justify-center" aria-hidden="true">
                    <span className="absolute inset-0 rounded-full border border-white/10" />
                    <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-purple-500 motion-reduce:animate-none" />
                    <span className="h-2 w-2 rounded-full bg-purple-500" />
                </span>
                <p className="mt-8 font-mono text-[10px] tracking-[0.3em] text-purple-400">SETTING UP</p>
                <p className="mt-3 text-2xl font-black">
                    {words.map((word, index) => (
                        <span key={index} className={`transition-colors duration-500 ${wordIndex === index ? "text-white" : "text-white/25"}`}>
                            {word}{" "}
                        </span>
                    ))}
                </p>
                <div className="mx-auto mt-7 h-1 w-32 overflow-hidden rounded-full bg-white/5">
                    <div className="qs-indeterminate h-full w-1/3 rounded-full bg-purple-500" />
                </div>
                <p className="mt-6 text-sm font-medium text-white/35">
                    This only takes a moment. Do not close this tab.
                </p>
            </div>
        </div>
    );
}
