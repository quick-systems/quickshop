"use client";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";

import '@/app/onboarding.css';

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faGem, faArrowRight } from "@fortawesome/free-solid-svg-icons";

import { usePopup } from "@/components/PopUpContext";

export default function PremiumOnboarding() {
    const { showPopup } = usePopup();
    const router = useRouter();
    const searchParams = useSearchParams();
    
    const gameParam = searchParams.get("g");
    const nameParam = searchParams.get("n");

    const [showHello, setShowHello] = useState(false);
    const [showSubCreateYour, setShowSubCreateYour] = useState(false);
    const [showSubPremium, setShowSubPremium] = useState(false);
    const [showSubAccount, setShowSubAccount] = useState(false);
    const [showSubdescTitle, setShowSubdescTitle] = useState(false);
    const [showGameSelector, setShowGameSelector] = useState(false);
    const [selectedGame, setSelectedGame] = useState(null);

    useEffect(() => {
        // Animation delays
        setTimeout(() => setShowHello(true), 100);
        setTimeout(() => setShowSubCreateYour(true), 300);
        setTimeout(() => setShowSubPremium(true), 500);
        setTimeout(() => setShowSubAccount(true), 700);
        setTimeout(() => setShowSubdescTitle(true), 900);
        setTimeout(() => setShowGameSelector(true), 1100);
    }, []);

    useEffect(() => {
        // Ensure valid game parameter
        if (gameParam && !["mc"].includes(gameParam)) {
            router.replace("/welcome/premium");
        }
    }, [gameParam, router]);

    useEffect(() => {
        if (gameParam) {
            const categoryName = document.querySelector('.category-name');
            if (categoryName) {
                setTimeout(() => {
                    categoryName.classList.remove('category-not-shown')
                }, 300);
            };
        }
        if (nameParam) {
            const categorySet = document.querySelector('.category-set');
            if (categorySet) {
                setTimeout(() => {
                    categorySet.classList.remove('category-not-shown')
                }, 300);
            };
        }
    }, [gameParam, nameParam]);

    const selectGame = (gameName) => {
        setSelectedGame(gameName);
    };

    const submitGame = () => {
        if (!selectedGame) {
            showPopup('Information', 'Please choose a game!');
            return;
        }
        if (selectedGame === "mc") {
            document.querySelector('.category-game').classList.toggle('category-hidden');
            setTimeout(() => {
                router.replace('?g=mc');
            }, 300);
        }
    };

    const continueServerName = () => {
        const serverName = document.querySelector('[name="srv_name"]').value;
        if (serverName.trim() === "") {
            showPopup('Information', 'Please enter a server name!');
            return;
        }
        document.querySelector('.category-name').classList.toggle('category-hidden');
        setTimeout(() => {
            router.replace('?g=mc&n=' + serverName);
        }, 300);
    };

    const goToDash = () => {
        if (!gameParam || !nameParam) return;
        router.replace(`/app/new/premium/?game=${gameParam}&name=${nameParam}`);
    };

    return (
        <div className="relative w-full min-h-[600px] flex flex-col items-center justify-center text-center overflow-hidden">
            <h1 className={`${showHello ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} duration-800 flex items-center font-black text-purple-500 text-6xl`}>
                Hello
                <Image src="/hello.gif" width={64} height={64} alt="Hello Emoji" />
            </h1>
            <p className={`text-3xl mt-4 font-semibold`}>
                <span className={`relative ${showSubCreateYour ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"} duration-800`}>Create your </span>
                <span className={`relative ${showSubPremium ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"} duration-800 text-purple-500 font-black`}>
                    <FontAwesomeIcon icon={faGem} /> Pro
                </span> 
                <span className={`relative ${showSubAccount ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"} duration-800`}> shop!</span>
            </p>

            {(gameParam && nameParam) ? (
                <div className={`category-set category-not-shown w-full flex flex-col items-center justify-center duration-800 mt-5 p-5 font-bold`}>
                    <p className={`${showSubdescTitle ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} duration-800 mt-5 text-2xl font-bold`}>
                        You are <span className="text-purple-500">all set</span>!
                    </p>
                    <button onClick={goToDash} className="cursor-pointer duration-300 bg-purple-500 hover:scale-110 px-4 py-2 rounded-xl font-semibold">Get me to the dashboard!</button>
                </div>
            ) : gameParam ? (
                <div className={`category-name category-not-shown w-full flex flex-col items-center justify-center duration-800 mt-10 font-bold`}>
                    <p className={`${showSubdescTitle ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} duration-800 mt-5 text-2xl font-bold`}>
                        What will your <span className="text-purple-500">Minecraft</span> server be named?
                    </p>
                    <div className="mt-2 relative inline-flex items-center">
                        <input className="px-4 py-2 pr-10 rounded-xl bg-purple-500/25 hover:bg-purple-500/50 duration-300 text-white font-semibold outline-none border border-purple-500" placeholder="Enter server's name" type="text" name="srv_name" />
                        <button onClick={continueServerName} className="absolute cursor-pointer right-1 px-2 py-1 bg-purple-500 text-white rounded-lg hover:scale-110 duration-300 w-8 h-8">
                            <FontAwesomeIcon icon={faArrowRight} />
                        </button>
                    </div>
                </div>
            ) : (
                <div className="category-game w-full flex flex-col items-center justify-center text-center">
                    <p className={`${showSubdescTitle ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} duration-800 mt-5 text-2xl font-bold`}>
                        What game will you use <span className="text-purple-500">quickshop</span> for?
                    </p>
                    <div className={`${showGameSelector ? "opacity-100 blur-none translate-y-0" : "opacity-0 blur-[8px] -translate-y-12"} w-full max-w-md mx-auto flex flex-col items-center gap-5 p-5 transition-all duration-700 ease-in-out`}>
                        <div
                            data-game-name="mc"
                            onClick={() => selectGame("mc")}
                            aria-selected={selectedGame === "mc"}
                            className={`h-32 w-32 flex flex-col justify-center items-center duration-300 cursor-pointer border border-purple-500 hover:bg-purple-500/50 ${selectedGame === "mc" ? "bg-purple-500/50" : "bg-purple-500/25"} p-5 rounded-4xl`}
                        >
                            <Image src="/icons/mc.png" width={32} height={32} alt="Minecraft Icon" />
                            <span className="mt-2 text-xl font-bold">Minecraft</span>
                        </div>
                        <button onClick={submitGame} className="cursor-pointer duration-300 bg-purple-500 hover:scale-110 px-4 py-2 rounded-xl font-semibold">Continue</button>
                    </div>
                </div>
            )}
        </div>
    );
}
