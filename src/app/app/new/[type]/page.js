"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { useSession, signIn } from "next-auth/react";

import Loader from "@/components/Loader";

export default function WelcomePage({ params }) {
    useEffect(() => {
        const handleBeforeUnload = (event) => {
            event.preventDefault();
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, []);

    const { data: session, status } = useSession();
    const router = useRouter();
    const resolvedParams = use(params);
    const type = resolvedParams?.type || "basic";

    const [wordIndex, setWordIndex] = useState(0);
    const words = ["Creating", "your", "shop"];

    useEffect(() => {
        if (status === "loading") return;
        if (!session) {
            signIn("discord");
            return;
        }
        if (type !== "basic" && type !== "premium") {
            router.replace("/app/new");
        }
    }, [session, status, type, router]);

    useEffect(() => {
        if (status === "loading") return;

        const interval = setInterval(() => {
            setWordIndex((prevIndex) => (prevIndex + 1) % words.length);
        }, 1000); 

        return () => clearInterval(interval); 
    }, [status]);

    if (status === "loading") {
        return (
            <div className="text-white text-center min-h-screen flex items-center justify-center">
                <Loader />
            </div>
        );
    }

    return (
        <div className="bg-black flex flex-col items-center justify-center h-full min-h-screen text-center">
            <div className="flex items-center space-x-4">
                <div className="loader"></div>
                <div className="text-2xl font-black">
                    <a className={`${wordIndex === 0 ? "text-purple-500" : ""} duration-300`}>Creating </a>
                    <a className={`${wordIndex === 1 ? "text-purple-500" : ""} duration-300`}>your </a>
                    <a className={`${wordIndex === 2 ? "text-purple-500" : ""} duration-300`}>shop</a>
                </div>
            </div>
        </div>
    );
}
