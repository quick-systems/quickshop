"use client";

import { useEffect, useState, useRef } from "react";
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
    const currencyParam = searchParams.get("currency"); // <--- nowy parametr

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

            fetch("/api/shops", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: nameParam, game: gameParam, currency: currencyParam }),
            })
                .then((res) => res.json())
                .then((data) => {
                    window.removeEventListener("beforeunload", handleBeforeUnload);
                    if (data?.shop_id) {
                        // redirect po utworzeniu sklepu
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
        <div className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center md:pl-72">
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d0d0f] p-10">
                <div className="loader mx-auto"></div>
                <p className="mt-8 font-mono text-xs tracking-[0.3em] text-purple-500">SETTING UP</p>
                <div className="mt-4 text-xl font-black">
                    {words.map((word, index) => (
                        <span key={index} className={`${wordIndex === index ? "text-white" : "text-white/30"} duration-300`}>
                            {word}{" "}
                        </span>
                    ))}
                </div>
                <p className="mt-4 text-sm font-medium text-white/30">
                    This only takes a moment. Do not close this tab.
                </p>
            </div>
        </div>
    );
}
