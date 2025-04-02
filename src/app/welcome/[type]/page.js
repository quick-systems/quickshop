"use client";

import { use, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession, signIn } from "next-auth/react";

import BasicOnboarding from "@/components/onboarding/BasicOnboarding";
import PremiumOnboarding from "@/components/onboarding/PremiumOnboarding";

import Loader from "@/components/Loader";

export default function WelcomePage({ params }) {
    const router = useRouter();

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
    const resolvedParams = use(params); 
    const type = resolvedParams?.type || "basic";

    useEffect(() => {
        if (status === "loading") return; 
        if (!session) {
            signIn("discord");
            return;
        }
        if (type !== "basic" && type !== "premium") {
            router.replace("/welcome/basic");
        }
    }, [session, status, type, router]);

    if (status === "loading") {
        return <div className="text-white text-center min-h-screen flex items-center justify-center"><Loader/></div>;
    }

    return (
        <div className="bg-black flex flex-col items-center justify-center h-full min-h-screen text-center">
            {type === "basic" && <BasicOnboarding />}
            {type === "premium" && <PremiumOnboarding />}
        </div>
    );
}
