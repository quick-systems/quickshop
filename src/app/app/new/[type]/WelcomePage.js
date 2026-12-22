"use client";

import { useEffect, useState, useRef } from "react";
import { legalFetch } from "@/lib/legal-client";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { RedirectingNotice } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";

export default function WelcomePage({ type }) {
    const { data: session, status } = useSession();
    const router = useRouter();
    const searchParams = useSearchParams();
    const t = useT();
    const words = t("Creating your shop").split(" ");

    const gameParam = searchParams.get("game");
    const nameParam = searchParams.get("name");
    const currencyParam = searchParams.get("currency");

    const [wordIndex, setWordIndex] = useState(0);

    const shopAdded = useRef(false);
    // A link to this page could otherwise create a shop in a signed-in seller's account without them asking,
    // so the shop is only created after the seller confirms it here.
    const [confirmed, setConfirmed] = useState(false);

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

        if (gameParam && nameParam && currencyParam && !confirmed) return;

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
    }, [status, session, type, gameParam, nameParam, currencyParam, router, confirmed]);

    useEffect(() => {
        if (status === "loading" || !confirmed) return;

        const interval = setInterval(() => {
            setWordIndex((prevIndex) => prevIndex + 1);
        }, 1000);

        return () => clearInterval(interval);
    }, [status, confirmed]);

    if (status === "loading" || !session) return <RedirectingNotice status={status} />;

    if (!confirmed && gameParam && nameParam && currencyParam && (type === "basic" || type === "premium")) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center bg-black px-4 text-center sm:px-6 qs-dash-pad-wide">
                <div className="qs-pop w-full max-w-sm rounded-2xl border border-white/[0.08] qs-surface px-6 py-10 sm:px-8">
                    <p className="font-mono text-[10px] tracking-[0.14em] text-purple-400">{t("NEW SHOP")}</p>
                    <h1 className="mt-3 text-xl font-semibold tracking-[-0.02em] break-words">{t("Create a shop named {name}?", { name: nameParam })}</h1>
                    <p className="mt-3 text-sm text-white/45">{t("Currency: {currency}", { currency: currencyParam })}</p>
                    <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-center">
                        <button type="button" onClick={() => setConfirmed(true)} className="min-h-10 rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-purple-500">
                            {t("Create shop")}
                        </button>
                        <button type="button" onClick={() => router.replace("/app/new")} className="min-h-10 rounded-xl border border-white/10 px-5 py-2.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/5">
                            {t("Cancel")}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-black px-4 text-center sm:px-6 qs-dash-pad-wide" role="status" aria-live="polite">
            <div className="qs-pop w-full max-w-sm rounded-2xl border border-white/[0.08] qs-surface px-6 py-10 sm:px-8">
                <span className="relative mx-auto flex h-14 w-14 items-center justify-center" aria-hidden="true">
                    <span className="absolute inset-0 rounded-full border border-white/[0.08]" />
                    <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-purple-500 motion-reduce:animate-none" />
                    <span className="h-2 w-2 rounded-full bg-purple-500" />
                </span>
                <p className="mt-8 font-mono text-[10px] tracking-[0.14em] text-purple-400">{t("SETTING UP")}</p>
                <p className="mt-3 text-2xl font-semibold tracking-[-0.02em]">
                    {words.map((word, index) => (
                        <span key={index} className={`transition-colors duration-500 ${wordIndex % words.length === index ? "text-white" : "text-white/25"}`}>
                            {word}{" "}
                        </span>
                    ))}
                </p>
                <div className="mx-auto mt-7 h-1 w-32 overflow-hidden rounded-full bg-white/5">
                    <div className="qs-indeterminate h-full w-1/3 rounded-full bg-purple-500" />
                </div>
                <p className="mt-6 text-sm font-medium text-white/45">
                    {t("This only takes a moment. Do not close this tab.")}
                </p>
            </div>
        </div>
    );
}
