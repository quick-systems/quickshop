"use client";

import { signIn, useSession } from "next-auth/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { usePopup } from "@/components/PopUpContext";
import Link from "next/link";
import { CURRENCY_CODES } from "@/lib/currencies";

export default function NewShop() {
    const { data: session, status } = useSession();
    const { showPopup } = usePopup();
    const router = useRouter();

    const [shopName, setShopName] = useState("");
    // Minecraft-only for now, so the game is fixed rather than picked.
    const [game] = useState("mc");
    const [currency, setCurrency] = useState("PLN");
    const [userShops, setUserShops] = useState(0);
    const [maxShops, setMaxShops] = useState(0);
    const [mounted, setMounted] = useState(false);


    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
        }
        if (status === "authenticated" && session?.user?.email) {
            fetch("/api/account/stats")
                .then(res => res.json())
                .then(data => {
                    if (!data.error && data.stats) {
                        setUserShops(data.stats.shops);
                        if (data.account_type === "basic") setMaxShops(10);
                        else setMaxShops(null);

                        if (data.account_type === "basic" && data.stats.shops >= 10) {
                            showPopup('Shop limit reached', `You've reached your shop limit (10). Upgrade to Pro for unlimited shops.`, null, null, () => {
                                window.location.href = "/app";
                            });
                        }
                    } else {
                        window.location.href = "/app";
                    }
                })
                .catch(() => window.location.href = "/app");
        }
    }, [status, session, showPopup]);

    useEffect(() => {
        const handleBeforeUnload = (event) => {
            if (shopName || game) {
                event.preventDefault();
                event.returnValue = "";
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [shopName, game]);

    useEffect(() => {
        const timer = setTimeout(() => setMounted(true), 60);
        return () => clearTimeout(timer);
    }, []);

    const submitCreate = () => {
        if (!shopName) return showPopup('Almost there', 'Please provide the shop name.');

        const query = `?game=${game}&name=${shopName}&currency=${currency}`;
        if (!maxShops) {
            router.replace(`/app/new/premium/${query}`);
        } else {
            router.replace(`/app/new/basic/${query}`);
        }
    };

    const optionClass = (active) =>
        `flex cursor-pointer items-center justify-center rounded-xl border text-sm font-bold transition-colors duration-200 ${
            active
                ? "border-purple-500/50 bg-purple/15 text-white"
                : "border-white/10 bg-white/5 text-white/60 hover:border-purple-500/30 hover:text-white"
        }`;

    return (
        <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
            <div
                className={`mx-auto w-full max-w-2xl transition-[opacity,transform] duration-500 ${
                    mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
            >
                <p className="font-mono text-xs tracking-[0.3em] text-purple-500">NEW SHOP</p>
                <h1 className="mt-3 text-3xl font-black text-white">Create a new shop</h1>
                <p className="mt-2 text-sm font-medium text-white/40">
                    {maxShops ? `You are using ${userShops} of ${maxShops} shops.` : "You can create unlimited shops."}
                </p>

                <div className="mt-8 flex flex-col gap-4">
                    <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                        <label htmlFor="shopName" className="font-mono text-[10px] tracking-[0.3em] text-white/30">
                            SHOP NAME
                        </label>
                        <input
                            id="shopName"
                            className="mt-4 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/40"
                            placeholder="My Minecraft shop"
                            value={shopName}
                            onChange={(e) => setShopName(e.target.value)}
                        />
                    </div>

                    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                            <Image src="/icons/mc.png" width={32} height={32} alt="" />
                        </span>
                        <div>
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">GAME</p>
                            <p className="mt-1 font-bold text-white">Minecraft</p>
                            <p className="mt-1 text-xs font-medium text-white/30">More games coming later.</p>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                        <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">CURRENCY</p>
                        <div className="mt-4 flex flex-wrap gap-3">
                            {CURRENCY_CODES.map((c) => (
                                <button
                                    key={c}
                                    onClick={() => setCurrency(c)}
                                    className={`${optionClass(currency === c)} h-11 w-24`}
                                >
                                    {c}
                                </button>
                            ))}
                        </div>
                    </div>

                    <button
                        onClick={submitCreate}
                        className="w-full cursor-pointer rounded-xl bg-purple px-4 py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 sm:w-auto sm:self-start sm:px-8"
                    >
                        Create shop
                    </button>
                </div>
            </div>
        </div>
    );
}
